// Lead capture for "Book a free demonstration".
// Stores the enquiry in Postgres (RLS allows anonymous insert, nobody
// anonymous can read) and emails the team so nothing sits unnoticed.
// Degrades honestly: if email isn't configured the enquiry is still saved,
// and the caller is told whether it landed.
import { NextResponse } from 'next/server';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { isEmailConfigured, sendDemoRequestEmail } from '@/lib/email';

export const maxDuration = 30;

interface Payload {
  schoolName?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  role?: string;
  country?: string;
  studentCount?: string;
  message?: string;
  /** Honeypot — real people never fill this in. */
  website?: string;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const clean = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

export async function POST(request: Request) {
  let body: Payload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  // Silently accept bot submissions so they don't learn anything, but store nothing.
  if (clean(body.website, 100)) {
    return NextResponse.json({ ok: true });
  }

  const schoolName = clean(body.schoolName, 200);
  const contactName = clean(body.contactName, 120);
  const email = clean(body.email, 200).toLowerCase();
  const phone = clean(body.phone, 60);
  const role = clean(body.role, 80);
  const country = clean(body.country, 80);
  const studentCount = clean(body.studentCount, 40);
  const message = clean(body.message, 2000);

  if (schoolName.length < 2) {
    return NextResponse.json({ error: 'Please enter your school name.' }, { status: 400 });
  }
  if (contactName.length < 2) {
    return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'We cannot take enquiries right now. Please email info@agoditechnologies.com.' },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.from('demo_requests').insert({
    school_name: schoolName,
    contact_name: contactName,
    email,
    phone: phone || null,
    role: role || null,
    country: country || null,
    student_count: studentCount || null,
    message: message || null,
    source: 'landing',
  });

  if (error) {
    console.error('demo_requests insert failed:', error.message);
    return NextResponse.json(
      { error: 'Something went wrong saving your request. Please email info@agoditechnologies.com.' },
      { status: 502 },
    );
  }

  // Notify the team. A failure here must not lose the enquiry — it's already stored.
  let notified = false;
  if (isEmailConfigured()) {
    const result = await sendDemoRequestEmail({
      schoolName, contactName, email, phone, role, country, studentCount, message,
    });
    notified = result.ok;
    if (!result.ok) console.error('demo request notification failed:', result.error);
  }

  return NextResponse.json({ ok: true, notified });
}
