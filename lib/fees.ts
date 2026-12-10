// Fee statements and the one path by which a payment becomes real.
//
// Both the Paystack webhook and the browser return URL end up in
// confirmPayment(). It is written so that calling it ten times for the same
// transaction has exactly the same effect as calling it once: that is what
// stops a retried callback crediting an invoice twice or minting a second
// receipt.
import { createAdminClient } from '@/lib/supabase/admin';
import {
  verifyTransaction, isPaystackCurrency, type PaystackCurrency,
} from '@/lib/paystack';

export interface InvoiceLine {
  id: string;
  number: string;
  status: string;
  issued_on: string;
  due_on: string;
  total: number;
  currency: string;
  paid: number;
  outstanding: number;
}

/** What a guardian owes for one child, built only from confirmed money. */
export function summarise(invoices: InvoiceLine[]) {
  const outstanding = invoices.reduce((n, i) => n + i.outstanding, 0);
  const overdue = invoices.filter(
    i => i.outstanding > 0 && new Date(i.due_on) < new Date(new Date().toDateString()),
  );
  const next = invoices
    .filter(i => i.outstanding > 0)
    .sort((a, b) => a.due_on.localeCompare(b.due_on))[0] ?? null;
  return {
    outstanding,
    overdueCount: overdue.length,
    overdueAmount: overdue.reduce((n, i) => n + i.outstanding, 0),
    next,
    currency: invoices[0]?.currency ?? null,
  };
}

export type ConfirmOutcome =
  | { ok: true; state: 'confirmed' | 'already_confirmed' | 'failed' | 'pending'; paymentId: string; receiptNumber?: string | null }
  | { ok: false; error: string };

/**
 * Settles one transaction against its pending payment row.
 *
 * Safe to call repeatedly and from two places at once. Ordering matters:
 *   1. find our own pending row by reference — never trust an amount or an
 *      invoice id supplied by the caller;
 *   2. if it is already confirmed, stop and report that, so a retried
 *      webhook is a no-op rather than a second credit;
 *   3. ask Paystack directly what happened;
 *   4. check the money that actually arrived matches what we asked for, in
 *      the currency we asked for — a tampered return URL fails here;
 *   5. only then flip the row to confirmed and allocate a receipt number.
 *
 * The invoice balance is maintained by the apply_payment trigger, which
 * counts confirmed rows only.
 */
export async function confirmPayment(reference: string): Promise<ConfirmOutcome> {
  const admin = createAdminClient();

  const { data: payment, error } = await admin
    .from('payments')
    .select('id, school_id, invoice_id, amount, currency, status, provider, provider_reference, receipt_number')
    .eq('provider', 'paystack')
    .eq('provider_reference', reference)
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  if (!payment) return { ok: false, error: 'No payment was started for that reference.' };

  if (payment.status === 'confirmed') {
    return {
      ok: true, state: 'already_confirmed',
      paymentId: payment.id, receiptNumber: payment.receipt_number,
    };
  }
  if (payment.status === 'refunded') {
    return { ok: false, error: 'That payment has already been refunded.' };
  }

  const currency: PaystackCurrency = isPaystackCurrency(payment.currency)
    ? payment.currency : 'NGN';

  const verified = await verifyTransaction(reference, currency);
  if (!verified.ok) return { ok: false, error: verified.error };

  if (verified.status !== 'success') {
    // Abandoned and failed attempts leave the balance exactly as it was.
    if (verified.status === 'pending') {
      return { ok: true, state: 'pending', paymentId: payment.id };
    }
    await admin.from('payments').update({
      status: 'failed',
      failure_reason: verified.gatewayResponse ?? verified.status,
    }).eq('id', payment.id).eq('status', 'pending');
    return { ok: true, state: 'failed', paymentId: payment.id };
  }

  // The money that arrived must be the money we asked for. A payer who edits
  // the hosted page or replays someone else's reference stops here.
  const expected = Number(payment.amount);
  if (Math.abs(verified.amount - expected) > 0.009) {
    await admin.from('payments').update({
      status: 'failed',
      failure_reason:
        `Amount mismatch: expected ${expected} ${payment.currency}, Paystack reported ${verified.amount} ${verified.currency}.`,
    }).eq('id', payment.id).eq('status', 'pending');
    return { ok: false, error: 'The amount paid did not match the amount due. Finance has been notified.' };
  }
  if (verified.currency !== payment.currency) {
    await admin.from('payments').update({
      status: 'failed',
      failure_reason: `Currency mismatch: expected ${payment.currency}, got ${verified.currency}.`,
    }).eq('id', payment.id).eq('status', 'pending');
    return { ok: false, error: 'The payment currency did not match the invoice.' };
  }

  // Allocate the receipt number BEFORE the update, but only once: the
  // conditional update below is what makes the whole thing idempotent. If two
  // callers race, one of them updates zero rows and discards its number.
  const { data: receiptNumber } = await admin
    .rpc('next_receipt_number', { sid: payment.school_id });

  const { data: updated, error: updateError } = await admin
    .from('payments')
    .update({
      status: 'confirmed',
      confirmed_at: verified.paidAt ?? new Date().toISOString(),
      provider_fee: verified.fees,
      receipt_number: receiptNumber,
    })
    .eq('id', payment.id)
    .eq('status', 'pending')     // <- only a still-pending row is confirmed
    .select('id, receipt_number')
    .maybeSingle();

  if (updateError) return { ok: false, error: updateError.message };

  if (!updated) {
    // Someone else confirmed it between our read and our write. Report theirs.
    const { data: now } = await admin
      .from('payments').select('id, receipt_number').eq('id', payment.id).maybeSingle();
    return {
      ok: true, state: 'already_confirmed',
      paymentId: payment.id, receiptNumber: now?.receipt_number ?? null,
    };
  }

  return {
    ok: true, state: 'confirmed',
    paymentId: updated.id, receiptNumber: updated.receipt_number,
  };
}
