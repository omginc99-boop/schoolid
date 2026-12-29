// Create invoices. Until now every invoice in SchoolID came from the demo
// seed — a school had no way to bill anyone, which made the whole fees module
// unusable in production.
//
// Billing is a bulk operation by nature: a school with 400 pupils issues one
// term's fees to a whole class at once, not 400 times by hand. So the unit of
// work here is "these line items, to this set of students, due on this date".
//
// This runs on the CALLER'S session, not the service role, so RLS is the
// backstop: invoices_finance_write already restricts writes to finance and
// school_admin within their own school.
import { NextResponse } from 'next/server';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';

export const maxDuration = 30;

const MAX_ITEMS = 20;
const MAX_STUDENTS = 2000;
const MAX_AMOUNT = 1_000_000_000;

interface Item {
  description: string;
  amount: number;
}

interface Body {
  scope?: 'all' | 'class' | 'students';
  classId?: string;
  studentProfileIds?: string[];
  items?: Item[];
  dueOn?: string;
  termId?: string | null;
}

/** INV-2027-0001, continuing from the highest number this school has used this year. */
function nextNumbers(existing: string[], prefix: string, count: number): string[] {
  let max = 0;
  for (const n of existing) {
    if (!n.startsWith(prefix)) continue;
    const seq = Number.parseInt(n.slice(prefix.length), 10);
    if (Number.isFinite(seq) && seq > max) max = seq;
  }
  return Array.from({ length: count }, (_, i) => `${prefix}${String(max + 1 + i).padStart(4, '0')}`);
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, school_id')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (!profile?.school_id) {
    return NextResponse.json({ error: 'No active profile found.' }, { status: 403 });
  }
  if (!['finance', 'school_admin'].includes(profile.role)) {
    return NextResponse.json(
      { error: 'Only finance and school administrators can issue invoices.' },
      { status: 403 },
    );
  }

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  // ---- Line items -------------------------------------------------------
  const items: Item[] = (body.items ?? [])
    .filter(i => i && typeof i.description === 'string')
    .map(i => ({ description: i.description.trim().slice(0, 120), amount: Number(i.amount) }))
    .filter(i => i.description.length > 0);

  if (!items.length) {
    return NextResponse.json({ error: 'Add at least one line item.' }, { status: 400 });
  }
  if (items.length > MAX_ITEMS) {
    return NextResponse.json({ error: `At most ${MAX_ITEMS} line items.` }, { status: 400 });
  }
  if (items.some(i => !Number.isFinite(i.amount) || i.amount <= 0 || i.amount > MAX_AMOUNT)) {
    return NextResponse.json(
      { error: 'Every line item needs an amount greater than zero.' },
      { status: 400 },
    );
  }

  const total = Math.round(items.reduce((n, i) => n + i.amount, 0) * 100) / 100;
  if (total <= 0) {
    return NextResponse.json({ error: 'The invoice total must be more than zero.' }, { status: 400 });
  }

  // ---- Due date ---------------------------------------------------------
  const dueOn = (body.dueOn ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || Number.isNaN(Date.parse(dueOn))) {
    return NextResponse.json({ error: 'Give a valid due date.' }, { status: 400 });
  }

  // ---- Who gets billed --------------------------------------------------
  // Resolved here rather than trusted from the client, so "the whole school"
  // can never quietly mean "a student at another school".
  const scope = body.scope ?? 'students';
  let candidates: string[] | null = null;   // null = "every student at this school"

  if (scope === 'class') {
    if (!body.classId) {
      return NextResponse.json({ error: 'Choose a class.' }, { status: 400 });
    }
    const { data } = await supabase
      .from('enrollments')
      .select('student_profile_id')
      .eq('class_id', body.classId)
      .eq('status', 'active');
    candidates = (data ?? []).map(r => r.student_profile_id);
  } else if (scope === 'students') {
    candidates = (body.studentProfileIds ?? []).filter(id => typeof id === 'string');
    if (!candidates.length) {
      return NextResponse.json({ error: 'Choose at least one student.' }, { status: 400 });
    }
  }

  // Whatever route got us here, the final list is confirmed against profiles:
  // active students, at THIS school. A class id or profile id belonging to
  // another tenant cannot survive this, so "bill this class" can never reach
  // across schools even if the id is tampered with.
  let confirmQuery = supabase
    .from('profiles')
    .select('id')
    .eq('school_id', profile.school_id)
    .eq('role', 'student')
    .eq('status', 'active');
  if (candidates !== null) {
    confirmQuery = confirmQuery.in('id', [...new Set(candidates)].slice(0, MAX_STUDENTS));
  }

  const { data: confirmed } = await confirmQuery;
  const studentIds = [...new Set((confirmed ?? []).map(r => r.id))];
  if (!studentIds.length) {
    return NextResponse.json({ error: 'No active students matched that selection.' }, { status: 400 });
  }
  if (studentIds.length > MAX_STUDENTS) {
    return NextResponse.json(
      { error: `That selection covers ${studentIds.length} students; the limit is ${MAX_STUDENTS}.` },
      { status: 400 },
    );
  }

  // ---- Currency and term ------------------------------------------------
  const { data: school } = await supabase
    .from('schools')
    .select('currency')
    .eq('id', profile.school_id)
    .maybeSingle();
  const currency = school?.currency ?? 'NGN';

  let termId: string | null = body.termId ?? null;
  if (termId) {
    const { data: term } = await supabase
      .from('terms').select('id')
      .eq('id', termId).eq('school_id', profile.school_id).maybeSingle();
    if (!term) termId = null;
  }

  // ---- Numbering --------------------------------------------------------
  // Keyed to the ISSUE year, not the due date: invoices.issued_on defaults to
  // today, so a January invoice due in April must not be numbered INV-2028-.
  const prefix = `INV-${new Date().getUTCFullYear()}-`;
  const { data: existing } = await supabase
    .from('invoices')
    .select('number')
    .eq('school_id', profile.school_id)
    .like('number', `${prefix}%`);

  const numbers = nextNumbers((existing ?? []).map(r => r.number), prefix, studentIds.length);

  const rows = studentIds.map((sid, i) => ({
    school_id: profile.school_id,
    student_profile_id: sid,
    term_id: termId,
    number: numbers[i],
    status: 'sent' as const,
    due_on: dueOn,
    total,
    currency,
  }));

  const { data: created, error: invoiceError } = await supabase
    .from('invoices')
    .insert(rows)
    .select('id, number');

  if (invoiceError || !created?.length) {
    const clash = invoiceError?.code === '23505';
    console.error('Invoice creation failed:', invoiceError);
    return NextResponse.json(
      {
        error: clash
          ? 'Another invoice run finished at the same moment. Nothing was created — please try again.'
          : 'Could not create the invoices. Nothing was charged.',
      },
      { status: clash ? 409 : 500 },
    );
  }

  // Line items. Supabase has no multi-statement transaction here, so if this
  // fails we roll the invoices back ourselves rather than leave a set of
  // invoices with no breakdown behind.
  const itemRows = created.flatMap(inv =>
    items.map(it => ({
      school_id: profile.school_id,
      invoice_id: inv.id,
      description: it.description,
      amount: it.amount,
    })),
  );

  const { error: itemError } = await supabase.from('invoice_items').insert(itemRows);
  if (itemError) {
    console.error('Invoice items failed, rolling back:', itemError);
    await supabase.from('invoices').delete().in('id', created.map(c => c.id));
    return NextResponse.json(
      { error: 'Could not save the invoice breakdown. Nothing was created.' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    created: created.length,
    total,
    currency,
    firstNumber: created[0]?.number ?? null,
  });
}
