// School fees: an itemised statement per child, online payment and receipts.
//
// Guardians see their own children, students see themselves, finance sees the
// school. All three read the SAME invoice and payment rows — there is no
// separate parent-facing copy of the ledger to drift out of step. RLS decides
// who sees what; this page only decides what to ask for.
import Link from 'next/link';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { PanelCard, EmptyState } from '@/components/ui/primitives';
import PayButton from '@/components/fees/PayButton';
import { isConfigured } from '@/lib/paystack';
import { Wallet, Receipt, AlertCircle, Clock, Check } from 'lucide-react';

export const metadata = { title: 'School fees' };
export const dynamic = 'force-dynamic';

interface InvoiceRow {
  id: string; number: string; status: string; issued_on: string; due_on: string;
  total: number; currency: string; student_profile_id: string;
}
interface PaymentRow {
  id: string; invoice_id: string; amount: number; currency: string | null;
  status: string; method: string; paid_at: string; confirmed_at: string | null;
  receipt_number: string | null; reference: string | null;
}

function money(n: number, currency: string) {
  return `${currency} ${Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

export default async function FeesPage() {
  const ctx = await requireSession();
  const supabase = await createClient();
  const role = ctx.profile.role;

  // Which students this person may see fees for.
  let studentIds: string[] = [];
  let names = new Map<string, string>();

  if (role === 'parent') {
    const { data: links } = await supabase
      .from('guardians')
      .select('student_profile_id, profiles!guardians_student_profile_id_fkey(id, schoolid_number, people(full_name))');
    for (const l of links ?? []) {
      const p = l.profiles as unknown as { id: string; people?: { full_name?: string } } | null;
      if (!p) continue;
      studentIds.push(l.student_profile_id);
      names.set(l.student_profile_id, p.people?.full_name ?? 'Student');
    }
  } else if (role === 'student') {
    studentIds = [ctx.profile.id];
    names.set(ctx.profile.id, ctx.profile.people?.full_name ?? 'You');
  }

  const financeView = ['finance', 'school_admin', 'principal'].includes(role);

  if (!financeView && !studentIds.length) {
    return (
      <Wrap>
        <PanelCard title="School fees">
          <EmptyState icon={Wallet} message="No fee account to show"
            hint="Fees appear here once your child is linked to your account. Ask the school office to link you." />
        </PanelCard>
      </Wrap>
    );
  }

  let invoiceQuery = supabase
    .from('invoices')
    .select('id, number, status, issued_on, due_on, total, currency, student_profile_id')
    .order('due_on', { ascending: true });
  if (!financeView) invoiceQuery = invoiceQuery.in('student_profile_id', studentIds);

  const { data: invoiceData } = await invoiceQuery;
  const invoices = (invoiceData ?? []) as InvoiceRow[];

  const { data: paymentData } = invoices.length
    ? await supabase
        .from('payments')
        .select('id, invoice_id, amount, currency, status, method, paid_at, confirmed_at, receipt_number, reference')
        .in('invoice_id', invoices.map(i => i.id))
        .order('paid_at', { ascending: false })
    : { data: [] as PaymentRow[] };
  const payments = (paymentData ?? []) as PaymentRow[];

  // Finance sees names for everyone; fill in any we do not already have.
  if (financeView && invoices.length) {
    const ids = [...new Set(invoices.map(i => i.student_profile_id))];
    const { data: people } = await supabase
      .from('profiles').select('id, people(full_name)').in('id', ids);
    for (const p of people ?? []) {
      names.set(p.id, (p.people as unknown as { full_name?: string })?.full_name ?? 'Student');
    }
    studentIds = ids;
  }

  const { data: school } = await supabase
    .from('schools')
    .select('allow_partial_payments, min_partial_payment, pass_payment_fee_to_payer, payments_enabled')
    .eq('id', ctx.profile.school_id!).maybeSingle();

  const confirmedFor = (invoiceId: string) => payments
    .filter(p => p.invoice_id === invoiceId && p.status === 'confirmed')
    .reduce((n, p) => n + Number(p.amount), 0);

  // Both have to be true: the server must have provider keys, AND this
  // particular school must be allowed to take money. The demo tenant is not.
  const schoolMayCharge = school?.payments_enabled !== false;
  const paymentsOnline = isConfigured() && schoolMayCharge;

  return (
    <Wrap>
      {!paymentsOnline ? (
        <p className="text-[13px] rounded-xl p-3.5 flex gap-2.5"
          style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          {!schoolMayCharge ? (
            <span>
              This is a demonstration school, so online payment is switched off and no
              card can be charged here. Everything else on this page works exactly as it
              does for a real school.
            </span>
          ) : (
            <span>
              Online payment is not switched on for this school yet, so statements are
              read-only. Fees can still be paid at the bursary and recorded by the finance office.
            </span>
          )}
        </p>
      ) : null}

      {studentIds.map(sid => {
        const mine = invoices.filter(i => i.student_profile_id === sid);
        if (!mine.length) return null;

        const currency = mine[0].currency;
        const outstanding = mine.reduce(
          (n, i) => n + Math.max(0, Number(i.total) - confirmedFor(i.id)), 0,
        );
        const today = new Date(new Date().toDateString());
        const overdue = mine.filter(
          i => Number(i.total) - confirmedFor(i.id) > 0 && new Date(i.due_on) < today,
        );

        return (
          <section key={sid} className="space-y-4">
            <div className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold tracking-tight">{names.get(sid) ?? 'Student'}</h2>
                  <p className="text-sm mt-0.5" style={{ color: 'var(--muted)' }}>
                    {mine.length} invoice{mine.length === 1 ? '' : 's'} on this account
                  </p>
                </div>
                <div className="text-right">
                  <p className="stat-label">Outstanding</p>
                  <p className="stat-value" style={{ color: outstanding > 0 ? 'var(--warning)' : 'var(--success)' }}>
                    {money(outstanding, currency)}
                  </p>
                  {overdue.length ? (
                    <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--danger)' }}>
                      {overdue.length} overdue
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <PanelCard title="Statement">
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {mine.map(inv => {
                  const paid = confirmedFor(inv.id);
                  const due = Math.max(0, Number(inv.total) - paid);
                  const isOverdue = due > 0 && new Date(inv.due_on) < today;
                  const pendingHere = payments.some(
                    p => p.invoice_id === inv.id && p.status === 'pending',
                  );
                  return (
                    <div key={inv.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[13px]">{inv.number}</span>
                            <span className={`badge ${
                              due <= 0 ? 'badge-ok' : isOverdue ? 'badge-bad' : 'badge-muted'
                            }`}>
                              {due <= 0 ? 'Paid' : isOverdue ? 'Overdue' : inv.status}
                            </span>
                          </p>
                          <p className="text-[13px] mt-1" style={{ color: 'var(--muted)' }}>
                            Issued {inv.issued_on} · due {inv.due_on}
                          </p>
                          {paid > 0 && due > 0 ? (
                            <p className="text-[13px] mt-0.5" style={{ color: 'var(--muted)' }}>
                              {money(paid, inv.currency)} paid so far
                            </p>
                          ) : null}
                          {pendingHere ? (
                            <p className="text-[12.5px] mt-1.5 flex items-center gap-1.5"
                              style={{ color: 'var(--warning)' }}>
                              <Clock size={13} /> A payment on this invoice is awaiting
                              confirmation — the balance updates once it clears.
                            </p>
                          ) : null}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-bold">{money(due, inv.currency)}</p>
                          <p className="text-[12px]" style={{ color: 'var(--muted)' }}>
                            of {money(Number(inv.total), inv.currency)}
                          </p>
                        </div>
                      </div>

                      {due > 0 && paymentsOnline && !financeView ? (
                        <div className="mt-3">
                          <PayButton
                            invoiceId={inv.id}
                            outstanding={due}
                            currency={inv.currency}
                            allowPartial={school?.allow_partial_payments ?? true}
                            minPartial={Number(school?.min_partial_payment ?? 0)}
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </PanelCard>
          </section>
        );
      })}

      <PanelCard title="Payment history">
        {payments.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th><th>Student</th><th>Amount</th>
                  <th>Method</th><th>Status</th><th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(p => {
                  const inv = invoices.find(i => i.id === p.invoice_id);
                  return (
                    <tr key={p.id}>
                      <td>{(p.confirmed_at ?? p.paid_at).slice(0, 10)}</td>
                      <td>{inv ? names.get(inv.student_profile_id) ?? '—' : '—'}</td>
                      <td>{money(Number(p.amount), p.currency ?? inv?.currency ?? '')}</td>
                      <td className="capitalize">{p.method.replace('_', ' ')}</td>
                      <td>
                        <span className={`badge ${
                          p.status === 'confirmed' ? 'badge-ok'
                            : p.status === 'pending' ? 'badge-warn'
                            : p.status === 'refunded' ? 'badge-brand' : 'badge-bad'
                        }`}>
                          {p.status === 'confirmed' ? <Check size={12} /> : null}
                          {p.status}
                        </span>
                      </td>
                      <td>
                        {p.status === 'confirmed' && p.receipt_number ? (
                          <a href={`/api/receipts/${p.id}`}
                            className="inline-flex items-center gap-1.5 font-mono text-[12.5px]"
                            style={{ color: 'var(--brand)' }}>
                            <Receipt size={13} /> {p.receipt_number}
                          </a>
                        ) : (
                          <span style={{ color: 'var(--muted)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={Receipt} message="No payments yet"
            hint="Payments and their receipts appear here as soon as they clear." />
        )}
      </PanelCard>
    </Wrap>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">School fees</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          Statements, online payment and receipts.{' '}
          <Link href="/dashboard" className="underline">Back to dashboard</Link>
        </p>
      </div>
      {children}
    </div>
  );
}
