// Emails an emergency alert to the people it was addressed to.
//
// Only emergency alerts are emailed. Routine announcements stay in-app on
// purpose: a school that emails every PTA notice trains its parents to ignore
// SchoolID mail, and then the one that matters gets ignored too.
//
// The recipient list is derived server-side from the announcement's own
// audience_roles and class_id. The caller cannot supply addresses.
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { isEmailConfigured, sendEmergencyAlertEmail } from '@/lib/email';
import type { UserRole } from '@/lib/types';

const STAFF_ROLES: UserRole[] = [
  'teacher', 'principal', 'school_admin', 'finance', 'librarian',
  'transport', 'security', 'counselor', 'registrar',
];

/** Resend allows a generous but finite rate; send in modest waves. */
const BATCH = 20;

export async function POST(req: Request) {
  let announcementId: string;
  try {
    ({ announcementId } = await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: 'Malformed request.' }, { status: 400 });
  }
  if (!announcementId) {
    return NextResponse.json({ ok: false, error: 'announcementId is required.' }, { status: 400 });
  }

  // 1. Who is asking. RLS still applies to this client, so a caller can only
  //    read an announcement they are entitled to see.
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: 'Not signed in.' }, { status: 401 });
  }

  const { data: announcement } = await supabase
    .from('announcements')
    .select('id, school_id, title, body, is_emergency, audience_roles, class_id, author_profile_id')
    .eq('id', announcementId)
    .maybeSingle();

  if (!announcement) {
    return NextResponse.json({ ok: false, error: 'Announcement not found.' }, { status: 404 });
  }
  if (!announcement.is_emergency) {
    return NextResponse.json(
      { ok: false, error: 'Only emergency alerts are emailed.' },
      { status: 400 },
    );
  }

  // 2. The caller must be staff at that school. Checked against their own
  //    profile row, not anything they sent us.
  const { data: mine } = await supabase
    .from('profiles')
    .select('id, role, school_id, people(full_name)')
    .eq('user_id', user.id)
    .eq('school_id', announcement.school_id)
    .eq('status', 'active');

  const staffProfile = (mine ?? []).find(p => STAFF_ROLES.includes(p.role as UserRole));
  if (!staffProfile) {
    return NextResponse.json({ ok: false, error: 'Staff only.' }, { status: 403 });
  }

  if (!isEmailConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Email is not configured for this deployment.' },
      { status: 503 },
    );
  }
  if (!isAdminConfigured()) {
    // Without the service key we cannot read other people's addresses, and we
    // must not fall back to the caller's client — RLS would silently return a
    // short list and the alert would reach only some of the school.
    return NextResponse.json(
      { ok: false, error: 'Server is missing SUPABASE_SERVICE_ROLE_KEY.' },
      { status: 503 },
    );
  }

  // 3. Build the recipient list. Service role, because a teacher cannot read
  //    every parent's address and this has to reach everyone addressed.
  const admin = createAdminClient();

  const { data: school } = await admin
    .from('schools').select('name, email').eq('id', announcement.school_id).maybeSingle();

  let className: string | null = null;
  let allowedProfileIds: Set<string> | null = null;

  if (announcement.class_id) {
    const [{ data: cls }, { data: enrolled }] = await Promise.all([
      admin.from('classes').select('name').eq('id', announcement.class_id).maybeSingle(),
      admin.from('enrollments')
        .select('student_profile_id').eq('class_id', announcement.class_id),
    ]);
    className = cls?.name ?? null;

    const studentIds = (enrolled ?? []).map(e => e.student_profile_id);
    allowedProfileIds = new Set(studentIds);

    // Parents of those pupils, and the staff who teach the class.
    const [{ data: guardians }, { data: subjectStaff }, { data: homeroom }] = await Promise.all([
      studentIds.length
        ? admin.from('guardians').select('parent_profile_id').in('student_profile_id', studentIds)
        : Promise.resolve({ data: [] as { parent_profile_id: string }[] }),
      admin.from('class_subjects')
        .select('teacher_profile_id').eq('class_id', announcement.class_id),
      admin.from('classes')
        .select('homeroom_teacher_id').eq('id', announcement.class_id).maybeSingle(),
    ]);
    for (const g of guardians ?? []) allowedProfileIds.add(g.parent_profile_id);
    for (const t of subjectStaff ?? []) {
      if (t.teacher_profile_id) allowedProfileIds.add(t.teacher_profile_id);
    }
    if (homeroom?.homeroom_teacher_id) allowedProfileIds.add(homeroom.homeroom_teacher_id);
  }

  const { data: candidates, error: listError } = await admin
    .from('profiles')
    .select('id, email, role')
    .eq('school_id', announcement.school_id)
    .eq('status', 'active')
    .in('role', announcement.audience_roles ?? [])
    .not('email', 'is', null);

  if (listError) {
    return NextResponse.json({ ok: false, error: listError.message }, { status: 502 });
  }

  // De-duplicate: one person can hold two profiles at a school.
  const seen = new Set<string>();
  const recipients: string[] = [];
  for (const p of candidates ?? []) {
    if (allowedProfileIds && !allowedProfileIds.has(p.id)) continue;
    const email = (p.email ?? '').trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    recipients.push(email);
  }

  if (!recipients.length) {
    return NextResponse.json({ ok: true, sent: 0, failed: 0, note: 'Nobody addressed has an email address on file.' });
  }

  // 4. Send. One failure must not stop the rest — this is an emergency.
  const appUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://schools-id.com';
  const authorName =
    (staffProfile.people as { full_name?: string } | null)?.full_name ?? null;

  let sent = 0;
  const failures: string[] = [];

  for (let i = 0; i < recipients.length; i += BATCH) {
    const wave = recipients.slice(i, i + BATCH);
    const results = await Promise.all(wave.map(to =>
      sendEmergencyAlertEmail({
        to,
        schoolName: school?.name ?? 'Your school',
        schoolEmail: school?.email ?? null,
        title: announcement.title,
        body: announcement.body,
        authorName,
        className,
        appUrl,
      }).catch(e => ({ ok: false, error: String(e) })),
    ));
    results.forEach((r, n) => {
      if (r.ok) sent += 1;
      else if (failures.length < 5) failures.push(`${wave[n]}: ${r.error ?? 'unknown'}`);
    });
  }

  return NextResponse.json({
    ok: true,
    sent,
    failed: recipients.length - sent,
    ...(failures.length ? { sampleErrors: failures } : {}),
  });
}
