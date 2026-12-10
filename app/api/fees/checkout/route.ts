// Starts an online fee payment.
//
// Everything that decides how much money moves is read from the database
// here, server-side. The browser supplies only an invoice id and, where the
// school allows part payment, an amount — and the amount is still bounded by
// what is actually outstanding.
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import {
  initializeTransaction, isPaystackCurrency, isConfigured, secretFor,
} from '@/lib/paystack';

export async function POST(req: Request) {
  let invoiceId: string; let requestedAmount: number | undefined;
  try {
    const body = await req.json();
    invoiceId = body.invoiceId;
    requestedAmount = typeof body.amount === 'number' ? body.amount : undefined;
  } catch {
    return NextResponse.json({ ok: false, error: 'Malformed request.' }, { status: 400 });
  }
  if (!invoiceId) {
    return NextResponse.json({ ok: false, error: 'invoiceId is required.' }, { status: 400 });
  }

  if (!isConfigured()) {
    return NextResponse.json({
      ok: false,
      error: 'Online payment is not switched on for this school yet. Please pay at the bursary.',
    }, { status: 503 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Server is missing SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 },
    );
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, error: 'Not signed in.' }, { status: 401 });

  // Read the invoice through the CALLER's client, so RLS decides whether this
  // person is allowed anywhere near it. A guardian who guesses another
  // family's invoice id gets nothing back.
  const { data: invoice } = await supabase
    .from('invoices')
    .select('id, school_id, student_profile_id, number, status, total, currency, due_on')
    .eq('id', invoiceId)
    .maybeSingle();

  if (!invoice) {
    return NextResponse.json({ ok: false, error: 'Invoice not found.' }, { status: 404 });
  }
  if (invoice.status === 'void' || invoice.status === 'draft') {
    return NextResponse.json({ ok: false, error: 'That invoice is not payable.' }, { status: 400 });
  }

  if (!isPaystackCurrency(invoice.currency) || !secretFor(invoice.currency)) {
    return NextResponse.json({
      ok: false,
      error: `This school bills in ${invoice.currency}, which online payment is not set up for yet. Please pay at the bursary.`,
    }, { status: 503 });
  }
  const currency = invoice.currency;

  // What is still owed, from confirmed money only. Pending attempts by this
  // or any other guardian do not reduce it.
  const admin = createAdminClient();
  const { data: confirmed } = await admin
    .from('payments').select('amount')
    .eq('invoice_id', invoice.id).eq('status', 'confirmed');

  const paid = (confirmed ?? []).reduce((n, p) => n + Number(p.amount), 0);
  const outstanding = Number(invoice.total) - paid;
  if (outstanding <= 0) {
    return NextResponse.json({ ok: false, error: 'That invoice is already settled.' }, { status: 400 });
  }

  const { data: school } = await admin
    .from('schools')
    .select('name, allow_partial_payments, min_partial_payment, payments_enabled')
    .eq('id', invoice.school_id).maybeSingle();

  // Demo and training tenants must never reach a real card form. Checked here
  // rather than only in the UI, because the UI is not what stops someone
  // POSTing an invoice id straight at this route.
  if (school && school.payments_enabled === false) {
    return NextResponse.json({
      ok: false,
      error: 'This is a demonstration school, so online payment is switched off. No card will be charged.',
    }, { status: 403 });
  }

  let amount = outstanding;
  if (requestedAmount !== undefined && Math.abs(requestedAmount - outstanding) > 0.009) {
    if (!school?.allow_partial_payments) {
      return NextResponse.json({
        ok: false, error: 'This school requires each invoice to be paid in full.',
      }, { status: 400 });
    }
    if (requestedAmount <= 0 || requestedAmount > outstanding) {
      return NextResponse.json({
        ok: false, error: 'Enter an amount between the minimum and the balance outstanding.',
      }, { status: 400 });
    }
    const floor = Number(school.min_partial_payment ?? 0);
    if (floor > 0 && requestedAmount < floor) {
      return NextResponse.json({
        ok: false, error: `The smallest part payment this school accepts is ${floor} ${currency}.`,
      }, { status: 400 });
    }
    amount = requestedAmount;
  }

  // Our reference, not Paystack's, so the pending row can always be found
  // again from a webhook that arrives before the browser comes back.
  const reference = `SID-${invoice.school_id.slice(0, 8)}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`.toUpperCase();

  const { data: payerProfile } = await supabase
    .from('profiles').select('id, email').eq('user_id', user.id)
    .eq('school_id', invoice.school_id).eq('status', 'active').maybeSingle();

  const email = payerProfile?.email ?? user.email;
  if (!email) {
    return NextResponse.json({
      ok: false, error: 'Your account has no email address, which Paystack requires.',
    }, { status: 400 });
  }

  // The pending row goes in FIRST. If Paystack succeeds and the user closes
  // the tab, the webhook still has something to settle against.
  const { data: pending, error: insertError } = await admin
    .from('payments')
    .insert({
      school_id: invoice.school_id,
      invoice_id: invoice.id,
      amount,
      currency,
      method: 'paystack',
      provider: 'paystack',
      provider_reference: reference,
      reference,
      status: 'pending',
      initiated_by: payerProfile?.id ?? null,
    })
    .select('id')
    .single();

  if (insertError) {
    return NextResponse.json({ ok: false, error: insertError.message }, { status: 502 });
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://schools-id.com';
  const init = await initializeTransaction({
    email,
    amount,
    currency,
    reference,
    callbackUrl: `${site}/dashboard/fees/return`,
    metadata: {
      invoice_number: invoice.number,
      school: school?.name ?? '',
      student_profile_id: invoice.student_profile_id,
    },
  });

  if (!init.ok) {
    await admin.from('payments')
      .update({ status: 'failed', failure_reason: init.error })
      .eq('id', pending.id);
    return NextResponse.json({ ok: false, error: init.error }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    authorizationUrl: init.authorizationUrl,
    reference,
    amount,
    currency,
  });
}
