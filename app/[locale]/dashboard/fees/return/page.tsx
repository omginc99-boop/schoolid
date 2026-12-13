// Where Paystack sends the payer back to.
//
// This page confirms through the same idempotent path the webhook uses, so
// whichever arrives first wins and the other is a no-op. It never trusts the
// query string for anything but the reference to look up.
import Link from 'next/link';
import { requireSession } from '@/lib/auth';
import { confirmPayment } from '@/lib/fees';
import { createClient } from '@/lib/supabase/server';
import { CheckCircle2, XCircle, Clock, Receipt, ArrowLeft } from 'lucide-react';

export const metadata = { title: 'Payment' };
export const dynamic = 'force-dynamic';

export default async function PaymentReturnPage({
  searchParams,
}: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  await requireSession();
  const params = await searchParams;
  const reference = params.reference ?? params.trxref ?? null;

  if (!reference) {
    return <Outcome tone="bad" title="No payment reference"
      message="We could not tell which payment you were making. Nothing has been charged twice — check Payment history before trying again." />;
  }

  const result = await confirmPayment(reference);

  if (!result.ok) {
    return <Outcome tone="bad" title="We could not confirm that payment"
      message={result.error} />;
  }

  if (result.state === 'pending') {
    return <Outcome tone="warn" title="Payment still processing"
      message="Your bank has not finished confirming this payment. It will appear in Payment history as soon as it clears — you do not need to pay again." />;
  }

  if (result.state === 'failed') {
    return <Outcome tone="bad" title="Payment did not go through"
      message="Nothing was charged and the balance is unchanged. You can try again from the fees page." />;
  }

  // Confirmed, now or by the webhook a moment ago. Show what it settled.
  const supabase = await createClient();
  const { data: payment } = await supabase
    .from('payments')
    .select('amount, currency, receipt_number, confirmed_at, invoices(number, student_profile_id, profiles(people(full_name)))')
    .eq('id', result.paymentId)
    .maybeSingle();

  const invoice = payment?.invoices as unknown as
    { number?: string; profiles?: { people?: { full_name?: string } } } | null;

  return (
    <div className="max-w-xl mx-auto">
      <div className="card p-7 text-center">
        <CheckCircle2 size={44} className="mx-auto" style={{ color: 'var(--success)' }} />
        <h1 className="text-2xl font-bold tracking-tight mt-4">Payment received</h1>
        <p className="text-sm mt-2" style={{ color: 'var(--muted)' }}>
          {result.state === 'already_confirmed'
            ? 'This payment was already confirmed — you have not been charged twice.'
            : 'Thank you. The balance has been updated.'}
        </p>

        <dl className="mt-6 text-left text-sm rounded-xl overflow-hidden"
          style={{ border: '1px solid var(--border)' }}>
          <Row label="Amount" value={payment ? `${payment.currency} ${Number(payment.amount).toLocaleString()}` : '—'} />
          <Row label="Invoice" value={invoice?.number ?? '—'} />
          <Row label="Student" value={invoice?.profiles?.people?.full_name ?? '—'} />
          <Row label="Receipt number" value={payment?.receipt_number ?? 'being issued'} mono />
        </dl>

        <div className="flex flex-wrap gap-2.5 justify-center mt-6">
          {payment?.receipt_number ? (
            <a href={`/api/receipts/${result.paymentId}`} className="btn btn-primary">
              <Receipt size={16} /> Download receipt
            </a>
          ) : null}
          <Link href="/dashboard/fees" className="btn btn-outline">
            <ArrowLeft size={16} /> Back to fees
          </Link>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3"
      style={{ borderBottom: '1px solid var(--border)' }}>
      <dt style={{ color: 'var(--muted)' }}>{label}</dt>
      <dd className={`font-semibold ${mono ? 'font-mono text-[13px]' : ''}`}>{value}</dd>
    </div>
  );
}

function Outcome({ tone, title, message }: {
  tone: 'bad' | 'warn'; title: string; message: string;
}) {
  const Icon = tone === 'bad' ? XCircle : Clock;
  const colour = tone === 'bad' ? 'var(--danger)' : 'var(--warning)';
  return (
    <div className="max-w-xl mx-auto">
      <div className="card p-7 text-center">
        <Icon size={44} className="mx-auto" style={{ color: colour }} />
        <h1 className="text-2xl font-bold tracking-tight mt-4">{title}</h1>
        <p className="text-sm mt-2 leading-relaxed" style={{ color: 'var(--muted)' }}>{message}</p>
        <Link href="/dashboard/fees" className="btn btn-outline mt-6">
          <ArrowLeft size={16} /> Back to fees
        </Link>
      </div>
    </div>
  );
}
