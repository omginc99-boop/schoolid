// Issue invoices. Finance and school admins only — the same two roles the
// invoices_finance_write RLS policy allows, checked here so the page refuses
// before the form is ever drawn rather than failing at submit.
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import InvoiceBuilder, { type BuilderData } from '@/components/fees/InvoiceBuilder';

export const metadata = { title: 'Issue invoices' };
export const dynamic = 'force-dynamic';

export default async function NewInvoicePage() {
  const t = await getTranslations('dashboard.invoiceBuilder');
  const ctx = await requireSession();

  if (!['finance', 'school_admin'].includes(ctx.profile.role)) notFound();

  const supabase = await createClient();

  const [classRes, studentRes, enrolRes, termRes, feeRes, schoolRes] = await Promise.all([
    supabase.from('classes').select('id, name, level').order('name'),
    supabase.from('profiles')
      .select('id, schoolid_number, people(full_name)')
      .eq('role', 'student').eq('status', 'active'),
    supabase.from('enrollments').select('student_profile_id, class_id').eq('status', 'active'),
    supabase.from('terms').select('id, name, is_current').order('starts_on', { ascending: false }),
    supabase.from('fee_structures').select('id, name, amount').order('name'),
    supabase.from('schools').select('currency').eq('id', ctx.profile.school_id!).maybeSingle(),
  ]);

  const classOf = new Map<string, string>();
  for (const e of enrolRes.data ?? []) classOf.set(e.student_profile_id, e.class_id);

  const data: BuilderData = {
    currency: schoolRes.data?.currency ?? 'NGN',
    classes: (classRes.data ?? []).map(c => ({
      id: c.id,
      name: c.name,
      level: c.level ?? null,
    })),
    students: (studentRes.data ?? []).map(s => ({
      id: s.id,
      name: (s.people as unknown as { full_name?: string } | null)?.full_name ?? 'Student',
      number: s.schoolid_number ?? null,
      classId: classOf.get(s.id) ?? null,
    })).sort((a, b) => a.name.localeCompare(b.name)),
    terms: (termRes.data ?? []).map(t2 => ({
      id: t2.id,
      name: t2.name,
      isCurrent: Boolean(t2.is_current),
    })),
    feeStructures: (feeRes.data ?? []).map(f => ({
      id: f.id,
      name: f.name,
      amount: Number(f.amount),
    })),
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {t('subtitle')}{' '}
          <Link href="/dashboard/fees" className="underline">{t('backToFees')}</Link>
        </p>
      </div>

      <InvoiceBuilder
        data={data}
        copy={{
          who: t('who'),
          scopeAll: t('scopeAll'),
          scopeClass: t('scopeClass'),
          scopeStudents: t('scopeStudents'),
          chooseClass: t('chooseClass'),
          searchStudents: t('searchStudents'),
          selectedCount: t.raw('selectedCount') as string,
          noStudents: t('noStudents'),
          what: t('what'),
          description: t('description'),
          amount: t('amount'),
          addLine: t('addLine'),
          removeLine: t('removeLine'),
          prefill: t('prefill'),
          when: t('when'),
          dueDate: t('dueDate'),
          term: t('term'),
          noTerm: t('noTerm'),
          perStudent: t('perStudent'),
          grandTotal: t('grandTotal'),
          submit: t('submit'),
          working: t('working'),
          successTitle: t('successTitle'),
          issueMore: t('issueMore'),
          viewFees: t('viewFees'),
          genericError: t('genericError'),
        }}
      />
    </div>
  );
}
