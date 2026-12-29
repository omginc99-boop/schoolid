// School fees: an itemised statement per child, online payment and receipts.
//
// Guardians see their own children, students see themselves, finance sees the
// school. All three read the SAME invoice and payment rows — there is no
// separate parent-facing copy of the ledger to drift out of step. RLS decides
// who sees what; this page only decides what to ask for.
import { Link } from '@/i18n/navigation';
import { getTranslations } from 'next-intl/server';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { PanelCard, EmptyState } from '@/components/ui/primitives';
import PayButton from '@/components/fees/PayButton';
import { isConfigured, isPaystackCurrency, secretFor } from '@/lib/paystack';
import { Wallet, Receipt, AlertCircle, Clock, Check, FilePlus2 } from 'lucide-react';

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
  const t = await getTranslations('dashboard.feesPage');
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
      <Wrap t={t}>
        <PanelCard title={t('title')}>
          <EmptyState icon={Wallet} message={t('noFeeAccount')}
            hint={t('noFeeAccountHint')} />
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
    .select('currency, allow_partial_payments, min_partial_payment, pass_payment_fee_to_payer, payments_enabled')
    .eq('id', ctx.profile.school_id!).maybeSingle();

  const confirmedFor = (invoiceId: string) => payments
    .filter(p => p.invoice_id === invoiceId && p.status === 'confirmed')
    .reduce((n, p) => n + Number(p.amount), 0);

  // Three separate things have to be true, and they fail for different reasons
  // worth telling apart:
  //   1. the deployment has Paystack keys at all;
  //   2. there is an account that can charge THIS currency — a Nigerian
  //      account cannot settle ZAR, so a South African school must not be
  //      shown a Pay button that only fails once the parent clicks it;
  //   3. this particular school is allowed to take money. The demo tenant is not.
  const schoolMayCharge = school?.payments_enabled !== false;
  const anyPaystack = isConfigured();
  const canCharge = (c: string) => isPaystackCurrency(c) && secretFor(c) !== null;
  const schoolCurrency = school?.currency ?? 'NGN';
  const currencyChargeable = canCharge(schoolCurrency);
  const paymentsOnline = anyPaystack && currencyChargeable && schoolMayCharge;

  const mayIssue = ['finance', 'school_admin'].includes(role);

  return (
    <Wrap t={t}>
      {mayIssue ? (
        <div className="flex justify-end">
          <Link href="/dashboard/fees/new" className="btn btn-primary">
            <FilePlus2 size={15} /> {t('issueInvoices')}
          </Link>
        </div>
      ) : null}

      {mayIssue && invoices.length === 0 ? (
        <PanelCard title={t('title')}>
          <EmptyState icon={FilePlus2} message={t('noInvoicesYet')}
            hint={t('noInvoicesYetHint')} />
        </PanelCard>
      ) : null}

      {!paymentsOnline ? (
        <p className="text-[13px] rounded-xl p-3.5 flex gap-2.5"
          style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          {!schoolMayCharge ? (
            <span>{t('demoSchoolNotice')}</span>
          ) : !anyPaystack ? (
            <span>{t('offlineNotice')}</span>
          ) : (
            <span>{t('currencyOfflineNotice', { currency: schoolCurrency })}</span>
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
                  <h2 className="text-lg font-bold tracking-tight">{names.get(sid) ?? t('defaultStudentName')}</h2>
                  <p className="text-sm mt-0.5" style={{ color: 'var(--muted)' }}>
                    {t('invoiceCount', { count: mine.length })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="stat-label">{t('outstanding')}</p>
                  <p className="stat-value" style={{ color: outstanding > 0 ? 'var(--warning)' : 'var(--success)' }}>
                    {money(outstanding, currency)}
                  </p>
                  {overdue.length ? (
                    <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--danger)' }}>
                      {t('overdueCount', { count: overdue.length })}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <PanelCard title={t('statement')}>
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
                              {due <= 0 ? t('paid') : isOverdue ? t('overdue') : t(`statusLabels.${inv.status}`)}
                            </span>
                          </p>
                          <p className="text-[13px] mt-1" style={{ color: 'var(--muted)' }}>
                            {t('issuedDue', { issued: inv.issued_on, due: inv.due_on })}
                          </p>
                          {paid > 0 && due > 0 ? (
                            <p className="text-[13px] mt-0.5" style={{ color: 'var(--muted)' }}>
                              {t('paidSoFar', { amount: money(paid, inv.currency) })}
                            </p>
                          ) : null}
                          {pendingHere ? (
                            <p className="text-[12.5px] mt-1.5 flex items-center gap-1.5"
                              style={{ color: 'var(--warning)' }}>
                              <Clock size={13} /> {t('pendingConfirmation')}
                            </p>
                          ) : null}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-bold">{money(due, inv.currency)}</p>
                          <p className="text-[12px]" style={{ color: 'var(--muted)' }}>
                            {t('ofTotal', { total: money(Number(inv.total), inv.currency) })}
                          </p>
                        </div>
                      </div>

                      {/* Checked per invoice, not per school: an invoice in a
                          currency no account can settle must not offer a
                          button that dies at the checkout call. */}
                      {due > 0 && schoolMayCharge && canCharge(inv.currency) && !financeView ? (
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

      <PanelCard title={t('paymentHistory')}>
        {payments.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('colDate')}</th><th>{t('colStudent')}</th><th>{t('colAmount')}</th>
                  <th>{t('colMethod')}</th><th>{t('colStatus')}</th><th>{t('colReceipt')}</th>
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
                      <td>{t(`paymentMethods.${p.method}`)}</td>
                      <td>
                        <span className={`badge ${
                          p.status === 'confirmed' ? 'badge-ok'
                            : p.status === 'pending' ? 'badge-warn'
                            : p.status === 'refunded' ? 'badge-brand' : 'badge-bad'
                        }`}>
                          {p.status === 'confirmed' ? <Check size={12} /> : null}
                          {t(`paymentStatusLabels.${p.status}`)}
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
          <EmptyState icon={Receipt} message={t('noPayments')}
            hint={t('noPaymentsHint')} />
        )}
      </PanelCard>
    </Wrap>
  );
}

function Wrap({ children, t }: { children: React.ReactNode; t: Awaited<ReturnType<typeof getTranslations>> }) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {t('subtitle')}{' '}
          <Link href="/dashboard" className="underline">{t('backToDashboard')}</Link>
        </p>
      </div>
      {children}
    </div>
  );
}
