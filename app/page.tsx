import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { LogoMark } from '@/components/ui/Logo';
import Pricing, { type PricedTier } from '@/components/landing/Pricing';
import { getUsdRates } from '@/lib/fx';
import {
  FEATURED_CURRENCIES, growthPrice, resolveDisplayCurrency,
} from '@/lib/pricing';
import SceneImage from '@/components/landing/SceneImage';
import { Reveal, Parallax, CountUp } from '@/components/landing/Motion';
import DemoRequestForm from '@/components/landing/DemoRequestForm';
import AppStoreBadge, { APP_STORE_URL } from '@/components/landing/AppStoreBadge';
import InstallApp from '@/components/landing/InstallApp';
import {
  AttendancePreview, AiTutorPreview, PrincipalPreview,
  IdentityPreview, ParentPreview,
} from '@/components/landing/DashboardPreview';
import { ROLE_LIST } from '@/lib/roles';
import {
  ArrowRight, Sparkles, QrCode, ShieldCheck, Wallet, MessageSquare,
  CalendarDays, ClipboardCheck, BookOpen, Bus, Library, Award,
  BarChart3, Fingerprint, Check, GraduationCap, Building2, Users,
  Landmark, Settings2, CalendarCheck, Zap, Globe2, FileWarning,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'SchoolID — The Digital Operating System for Education',
  description:
    'One platform for every school: attendance, academics, fees, verified digital identity, AI tutoring and parent communication. From nursery to university. Free for your first term.',
  alternates: { canonical: 'https://schools-id.com/' },
  openGraph: {
    type: 'website',
    url: 'https://schools-id.com/',
    siteName: 'SchoolID',
    title: 'SchoolID — The Digital Operating System for Education',
    description:
      'Attendance, academics, fees, verified digital identity and AI — one platform for every school, from nursery to university.',
    images: [{ url: '/images/hero-classroom.webp', width: 1920, height: 1080, alt: 'Pupils learning with a teacher in a modern classroom' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SchoolID — The Digital Operating System for Education',
    description: 'One platform. Every school. Every stage.',
    images: ['/images/hero-classroom.webp'],
  },
};

const STAGES = [
  'Nursery', 'Primary', 'Secondary', 'Colleges', 'Universities',
  'Nursing Schools', 'Law Schools', 'Technical Colleges', 'Vocational', 'Corporate Academies',
];

const MODULES = [
  { icon: ClipboardCheck, name: 'Attendance', desc: 'One-tap registers, instant parent visibility' },
  { icon: BookOpen, name: 'Academics & Exams', desc: 'Gradebook, assignments, results, report cards' },
  { icon: Wallet, name: 'Fees & Payments', desc: 'Invoices, installments, receipts, arrears' },
  { icon: CalendarDays, name: 'Timetable & Calendar', desc: 'Scheduling, events, terms' },
  { icon: QrCode, name: 'Digital Identity', desc: 'Verified QR ID cards for every person' },
  { icon: MessageSquare, name: 'Communication', desc: 'Announcements, messages, emergency alerts' },
  { icon: Library, name: 'Library', desc: 'Catalogue, lending, returns, fines' },
  { icon: Bus, name: 'Transport', desc: 'Routes, stops, pickup manifests' },
  { icon: ShieldCheck, name: 'Security', desc: 'Visitor log, QR gate verification' },
  { icon: Award, name: 'Certificates & Alumni', desc: 'Verifiable awards and lifelong records' },
  { icon: BarChart3, name: 'Analytics', desc: 'Enrollment, performance, collection' },
  { icon: Sparkles, name: 'AI Everywhere', desc: 'Tutoring, lesson plans, reports, early warnings' },
];

/**
 * Builds the pricing table with every offered currency pre-computed on the
 * server, so the switcher is instant and the browser makes no FX call.
 */
async function buildTiers(): Promise<{
  tiers: PricedTier[]; currencies: string[]; initial: string; updated: string | null;
}> {
  const h = await headers();
  const country = h.get('x-vercel-ip-country');
  const rates = await getUsdRates();

  // Only offer currencies we can actually price today.
  const currencies = FEATURED_CURRENCIES.filter(
    c => c === 'USD' || rates?.rates?.[c] !== undefined,
  ) as unknown as string[];

  const initial = (() => {
    const detected = resolveDisplayCurrency(null, country);
    return currencies.includes(detected) ? detected : 'USD';
  })();

  const everywhere = (text: string) =>
    Object.fromEntries(currencies.map(c => [c, text]));

  const tiers: PricedTier[] = [
    {
      name: 'Starter',
      priceByCurrency: everywhere('Free'),
      period: 'first term',
      features: ['Up to 200 students', 'Attendance & academics', 'Digital ID cards', 'Parent portal', 'Community support'],
      cta: 'Start free', ctaHref: '/register', highlight: false, convertible: false,
    },
    {
      name: 'Growth',
      priceByCurrency: Object.fromEntries(
        currencies.map(c => [c, growthPrice(c, rates).text]),
      ),
      period: 'per student / term',
      features: ['Unlimited students', 'All modules incl. fees & payments', 'AI features included', 'WhatsApp & SMS add-ons', 'Priority support'],
      cta: 'Choose Growth', ctaHref: '/register', highlight: true, convertible: true,
    },
    {
      name: 'Enterprise',
      priceByCurrency: everywhere('Custom'),
      period: 'universities & groups',
      features: ['Custom domain & branding', 'Database isolation options', 'SSO & advanced compliance', 'Onboarding & SLA', 'Dedicated manager'],
      cta: 'Talk to us', ctaHref: '#demo', highlight: false, convertible: false,
    },
  ];

  const updated = rates?.updated
    ? new Date(rates.updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  return { tiers, currencies, initial, updated };
}

/** Each audience: who they are, what changes for them, and the screen that proves it. */
const AUDIENCES = [
  {
    id: 'students',
    slot: 'student' as const,
    icon: GraduationCap,
    kicker: 'For students',
    title: 'A tutor that never loses patience',
    body: 'Their timetable, homework, results and digital ID live in one app — and when they get stuck at 9pm, the AI tutor teaches them through it instead of handing over the answer.',
    points: ['Timetable, homework and results', 'AI tutor that explains, never just answers', 'Digital ID card with QR verification'],
    preview: <AiTutorPreview />,
  },
  {
    id: 'teachers',
    slot: 'teacher' as const,
    icon: BookOpen,
    kicker: 'For teachers',
    title: 'The register in thirty seconds',
    body: 'Everyone starts marked present — tap only the exceptions and save. Then let AI draft the lesson plan, the exam paper and the report-card comments you would otherwise write after dinner.',
    points: ['One-tap attendance register', 'Gradebook and report cards', 'AI lesson planner, exam generator, report writer'],
    preview: <AttendancePreview />,
  },
  {
    id: 'parents',
    slot: 'parent' as const,
    icon: Users,
    kicker: 'For parents',
    title: 'Every child, in one place',
    body: 'Attendance the moment it is marked. Results when they are published. Fees, balances and school news — and a direct line to the teacher, without a WhatsApp group.',
    points: ['All your children in one account', 'Attendance, results and fee balance', 'Message teachers directly'],
    preview: <ParentPreview />,
  },
  {
    id: 'principals',
    slot: 'principal' as const,
    icon: Landmark,
    kicker: 'For principals',
    title: 'The whole school, at a glance',
    body: 'Enrollment, attendance trends and fee collection on one screen — plus the pupils whose attendance has slipped, surfaced before the term is lost.',
    points: ['Attendance and collection trends', 'Pupils flagged before they fall behind', 'Ask AI questions about your own school'],
    preview: <PrincipalPreview />,
  },
];

const AI_FEATURES = [
  ['AI Tutor', 'Teaches step by step — never just hands over answers'],
  ['AI Lesson Planner', 'A full, level-appropriate lesson plan from one sentence'],
  ['AI Exam Generator', 'Question papers with sections, marks and marking schemes'],
  ['AI Report Writer', 'Rough notes and grades become polished report comments'],
  ['AI Risk Detection', 'Attendance and grade dips flagged early'],
  ['AI School Analytics', 'Ask your school a question in plain language'],
];

export default async function LandingPage() {
  const pricing = await buildTiers();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'Agodi Technologies',
        url: 'https://agoditechnologies.com',
        email: 'info@agoditechnologies.com',
      },
      {
        '@type': 'SoftwareApplication',
        name: 'SchoolID',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web, iOS, Android',
        url: 'https://schools-id.com/',
        downloadUrl: APP_STORE_URL,
        installUrl: APP_STORE_URL,
        description:
          'The digital operating system for education: attendance, academics, fees, verified digital identity, AI and communication for schools from nursery to university.',
        offers: {
          '@type': 'Offer',
          price: '1.50',
          priceCurrency: 'USD',
          description: 'Per student, per term. First term free.',
        },
      },
    ],
  };

  return (
    <div className="lp min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ───────── Nav ───────── */}
      <header
        className="sticky top-0 z-50"
        style={{
          background: 'rgba(20,8,38,.72)',
          backdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(255,255,255,.1)',
        }}
      >
        <div className="max-w-7xl mx-auto px-5 h-[68px] flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5" aria-label="SchoolID home">
            <LogoMark size={32} />
            <span className="text-[19px] font-extrabold tracking-tight text-white">
              School<span className="lp-accent">ID</span>
            </span>
          </Link>
          <nav className="hidden lg:flex items-center gap-7 text-[14px] font-semibold text-white/70">
            <a href="#who" className="hover:text-white transition-colors">Who it&apos;s for</a>
            <a href="#ai" className="hover:text-white transition-colors">AI</a>
            <a href="#identity" className="hover:text-white transition-colors">Identity</a>
            <a href="#initiative" className="hover:text-white transition-colors">100 Schools</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="lp-btn lp-btn-ghost !py-2.5 !px-4 !text-[14px] max-md:!hidden">
              Sign in
            </Link>
            <a href="#demo" className="lp-btn lp-btn-ghost !py-2.5 !px-4 !text-[14px] max-lg:!hidden">
              Book a demo
            </a>
            <Link href="/register" className="lp-btn lp-btn-primary !py-2.5 !px-4 !text-[14px] whitespace-nowrap">
              <span className="sm:hidden">Register</span>
              <span className="hidden sm:inline">Register your school</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ───────── Hero ───────── */}
      <section className="lp-dark relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 pt-14 pb-20 md:pt-20 md:pb-28 grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
          <Reveal>
            <p className="lp-pill" style={{ background: 'rgba(249,115,22,.16)', color: 'var(--lp-orange-400)' }}>
              <Sparkles size={13} /> The Digital Operating System for Education
            </p>
            <h1 className="lp-display mt-6 text-white">
              One Platform.<br />
              Every School.<br />
              <span className="lp-accent">Every Stage.</span>
            </h1>
            <p className="lp-lead mt-6 max-w-xl text-white/75">
              Attendance, academics, fees, verified identity, AI and parent communication —
              unified in a single app for everyone in your school. From nursery to university.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/register" className="lp-btn lp-btn-primary">
                Register your school <ArrowRight size={17} />
              </Link>
              <a href="#demo" className="lp-btn lp-btn-ghost">
                <CalendarCheck size={17} /> Book a free demonstration
              </a>
            </div>
            <p className="mt-5 text-[13.5px] text-white/55 flex items-center gap-2">
              <Check size={15} className="lp-accent" />
              Free for your first term · no card required
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <AppStoreBadge tone="light" />
              <InstallApp />
            </div>
          </Reveal>

          {/* Photo with the real product floating over it */}
          <Reveal delay={120} className="relative">
            <Parallax speed={0.07}>
              <SceneImage
                slot="hero"
                priority
                sizes="(max-width: 1024px) 100vw, 52vw"
                className="shadow-2xl"
              />
            </Parallax>
            {/* Overlaps the photo on tablet and up; stacks beneath it on phones
                so mobile visitors still see the real product. */}
            <div className="lp-float mt-5 sm:mt-0 sm:absolute sm:-bottom-8 sm:-left-10 w-full sm:w-[62%] sm:max-w-[18rem]">
              <AttendancePreview />
            </div>
            <div
              aria-hidden
              className="absolute -top-6 -right-4 w-28 h-28 rounded-full blur-2xl"
              style={{ background: 'rgba(249,115,22,.45)' }}
            />
          </Reveal>
        </div>

        {/* Stages */}
        <div className="max-w-7xl mx-auto px-5 pb-14">
          <Reveal>
            <p className="text-[11.5px] font-bold tracking-[0.18em] text-white/40 uppercase mb-4">
              Built for every stage of education
            </p>
            <div className="flex flex-wrap gap-2">
              {STAGES.map(s => (
                <span
                  key={s}
                  className="lp-pill"
                  style={{ background: 'rgba(255,255,255,.07)', color: 'rgba(255,255,255,.8)', border: '1px solid rgba(255,255,255,.12)' }}
                >
                  {s}
                </span>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── The problem ───────── */}
      <section className="py-20 md:py-28" style={{ background: 'var(--lp-cream)' }}>
        <div className="max-w-7xl mx-auto px-5 grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <Reveal>
            <video
              className="rounded-2xl w-full lp-frame"
              src="/video/paperwork.mp4"
              poster="/images/paperwork-poster.webp"
              autoPlay muted loop playsInline
              aria-label="A school administrator buried under stacks of paper files"
            />
          </Reveal>
          <Reveal delay={100}>
            <p className="lp-pill" style={{ background: '#FFE9D9', color: 'var(--lp-orange-700)' }}>
              <FileWarning size={13} /> The way most schools still run
            </p>
            <h2 className="lp-h2 mt-5" style={{ color: 'var(--lp-ink)' }}>
              Registers in one book. Fees in another.<br />Parents in the dark.
            </h2>
            <p className="lp-lead mt-5" style={{ color: 'var(--lp-muted)' }}>
              Most schools run on five to ten disconnected tools — a student register here, fee
              spreadsheets there, a WhatsApp group for parents, paper files for everything else.
              Nothing reconciles. Teachers lose evenings to admin. And behind all of it, no record
              can actually be verified.
            </p>
            <ul className="mt-7 space-y-3">
              {[
                'Attendance that parents only hear about weeks later',
                'Fees chased by hand, receipts written in books',
                'Certificates and records nobody can verify',
                'A child’s history lost the day they change school',
              ].map(t => (
                <li key={t} className="flex gap-3 items-start text-[15px]" style={{ color: 'var(--lp-ink)' }}>
                  <span
                    className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ background: 'var(--lp-orange-500)' }}
                  />
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ───────── Who it's for ───────── */}
      <section id="who" className="lp-dark py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-5">
          <Reveal className="max-w-2xl">
            <p className="lp-pill" style={{ background: 'rgba(249,115,22,.16)', color: 'var(--lp-orange-400)' }}>
              <Users size={13} /> One app, twelve roles
            </p>
            <h2 className="lp-h2 mt-5">Everyone opens the same app — and sees a different school.</h2>
            <p className="lp-lead mt-4 text-white/70">
              SchoolID recognises who you are at sign-in and opens the dashboard built for your job.
              No separate apps, no separate logins, no training day.
            </p>
          </Reveal>

          <div className="mt-16 space-y-20 md:space-y-28">
            {AUDIENCES.map((a, i) => {
              const Icon = a.icon;
              const flip = i % 2 === 1;
              return (
                <Reveal key={a.id}>
                  <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
                    {/* Visual */}
                    <div className={`relative ${flip ? 'lg:order-2' : ''}`}>
                      <Parallax speed={0.05}>
                        <SceneImage slot={a.slot} sizes="(max-width: 1024px) 100vw, 50vw" />
                      </Parallax>
                      <div
                        className={`mt-5 sm:mt-0 sm:absolute sm:-bottom-10 w-full sm:w-[66%] sm:max-w-[17rem] ${
                          flip ? 'sm:-right-6' : 'sm:-left-6'
                        }`}
                      >
                        {a.preview}
                      </div>
                    </div>
                    {/* Copy */}
                    <div className={flip ? 'lg:order-1' : ''}>
                      <p className="lp-pill" style={{ background: 'rgba(255,255,255,.08)', color: 'var(--lp-orange-400)' }}>
                        <Icon size={13} /> {a.kicker}
                      </p>
                      <h3 className="lp-h2 mt-4 !text-[clamp(1.5rem,2.6vw,2.2rem)]">{a.title}</h3>
                      <p className="lp-lead mt-4 text-white/70">{a.body}</p>
                      <ul className="mt-6 space-y-2.5">
                        {a.points.map(p => (
                          <li key={p} className="flex gap-2.5 items-start text-[15px] text-white/85">
                            <Check size={17} className="mt-0.5 shrink-0 lp-accent" /> {p}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>

          {/* All twelve roles */}
          <Reveal className="mt-24">
            <p className="text-[11.5px] font-bold tracking-[0.18em] text-white/40 uppercase mb-5">
              And every other role in the school
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {ROLE_LIST.map(({ role, label, icon: Icon }) => (
                <div
                  key={role}
                  className="lp-glass p-4 text-center transition-transform hover:-translate-y-1"
                >
                  <Icon size={19} className="mx-auto lp-accent" />
                  <p className="text-[12.5px] font-semibold mt-2 text-white/90">{label}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── AI ───────── */}
      <section id="ai" className="py-20 md:py-28" style={{ background: 'var(--lp-cream)' }}>
        <div className="max-w-7xl mx-auto px-5 grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <Reveal>
            <p className="lp-pill" style={{ background: '#F3E8FF', color: 'var(--lp-purple-700)' }}>
              <Sparkles size={13} /> Powered by Claude
            </p>
            <h2 className="lp-h2 mt-5" style={{ color: 'var(--lp-ink)' }}>
              AI woven into the school day — not bolted on the side.
            </h2>
            <p className="lp-lead mt-5" style={{ color: 'var(--lp-muted)' }}>
              Every role gets AI built for its actual job. Tutoring that teaches instead of
              answering. Lesson plans in seconds. Report comments that sound like the teacher wrote
              them. And early warnings before a pupil slips through the cracks.
            </p>
            <ul className="mt-7 grid sm:grid-cols-2 gap-x-6 gap-y-4">
              {AI_FEATURES.map(([name, desc]) => (
                <li key={name}>
                  <p className="text-[14.5px] font-bold" style={{ color: 'var(--lp-ink)' }}>{name}</p>
                  <p className="text-[13.5px] mt-0.5 leading-relaxed" style={{ color: 'var(--lp-muted)' }}>{desc}</p>
                </li>
              ))}
            </ul>
            <p className="mt-7 text-[13px] flex items-start gap-2" style={{ color: 'var(--lp-muted)' }}>
              <ShieldCheck size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--lp-purple-600)' }} />
              AI only ever sees data the person asking is already allowed to see, and every
              AI-written draft is labelled as such.
            </p>
          </Reveal>
          <Reveal delay={120} className="max-w-md w-full mx-auto">
            <AiTutorPreview />
          </Reveal>
        </div>
      </section>

      {/* ───────── Identity ───────── */}
      <section id="identity" className="lp-dark py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-5">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <Reveal className="order-2 lg:order-1">
              <p className="lp-pill" style={{ background: 'rgba(249,115,22,.16)', color: 'var(--lp-orange-400)' }}>
                <Fingerprint size={13} /> The identity layer
              </p>
              <h2 className="lp-h2 mt-5">A verified SchoolID for every single person.</h2>
              <p className="lp-lead mt-5 text-white/70">
                Students, parents, teachers, drivers, security officers — everyone receives a unique,
                QR-verifiable digital identity. Gates scan it. Certificates carry it. Records follow it.
              </p>
              <p className="lp-lead mt-4 text-white/70">
                And it is built to last a lifetime: on graduation a SchoolID can carry forward into a
                Citizen ID, with the person&apos;s own consent deciding exactly what travels with them.
                Nobody starts from zero again.
              </p>
              <div className="mt-7 grid sm:grid-cols-3 gap-3">
                {[
                  { icon: QrCode, t: 'Scan to verify', d: 'Any phone camera, no login needed' },
                  { icon: ShieldCheck, t: 'Gate security', d: 'Entry and exit logged in real time' },
                  { icon: Award, t: 'Verifiable records', d: 'Certificates tied to a real identity' },
                ].map(({ icon: Icon, t, d }) => (
                  <div key={t} className="lp-glass p-4">
                    <Icon size={18} className="lp-accent" />
                    <p className="text-[13.5px] font-bold mt-2 text-white">{t}</p>
                    <p className="text-[12px] mt-1 text-white/60 leading-relaxed">{d}</p>
                  </div>
                ))}
              </div>
            </Reveal>
            <Reveal delay={120} className="order-1 lg:order-2 max-w-sm w-full mx-auto">
              <Parallax speed={0.06}>
                <IdentityPreview />
              </Parallax>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────── 100 Digital Schools Initiative ───────── */}
      <section id="initiative" className="relative overflow-hidden">
        <div className="absolute inset-0">
          <SceneImage slot="initiative" overlay fill sizes="100vw" className="!rounded-none" />
        </div>
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: 'linear-gradient(90deg, rgba(20,8,38,.94) 0%, rgba(31,11,61,.82) 45%, rgba(31,11,61,.45) 100%)' }}
        />
        <div className="relative max-w-7xl mx-auto px-5 py-20 md:py-28">
          <Reveal className="max-w-2xl">
            <p className="lp-pill" style={{ background: 'var(--lp-orange-500)', color: '#fff' }}>
              <Zap size={13} /> Our 2027 commitment
            </p>
            <h2 className="lp-h2 mt-5 text-white">
              The 100 Digital Schools Initiative
            </h2>
            <p className="lp-lead mt-5 text-white/80">
              We are opening <strong className="text-white">100 places</strong> for schools to come
              onto SchoolID through 2027 — each one starting with a free first term, hands-on
              onboarding, and every pupil, teacher and parent issued a verified digital identity.
            </p>
            <p className="lp-lead mt-4 text-white/70">
              The goal is simple: prove that a school anywhere — not only a well-funded one — can run
              on the same standard of technology as the best-resourced institutions in the world.
            </p>

            <div className="mt-9 grid grid-cols-3 gap-4 max-w-lg">
              {[
                { n: 100, s: '', l: 'Places open' },
                { n: 12, s: '', l: 'Roles supported' },
                { n: 1, s: 'st term free', l: 'For every school' },
              ].map(stat => (
                <div key={stat.l} className="lp-glass p-4">
                  <p className="text-[28px] font-extrabold leading-none text-white">
                    <CountUp to={stat.n} suffix={stat.s} />
                  </p>
                  <p className="text-[12px] mt-1.5 text-white/65 leading-snug">{stat.l}</p>
                </div>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#demo" className="lp-btn lp-btn-primary">
                Apply for a place <ArrowRight size={17} />
              </a>
              <Link href="/register" className="lp-btn lp-btn-ghost">Register your school now</Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── Modules ───────── */}
      <section className="py-20 md:py-28" style={{ background: 'var(--lp-cream)' }}>
        <div className="max-w-7xl mx-auto px-5">
          <Reveal className="text-center max-w-2xl mx-auto">
            <h2 className="lp-h2" style={{ color: 'var(--lp-ink)' }}>Everything a school runs on</h2>
            <p className="lp-lead mt-4" style={{ color: 'var(--lp-muted)' }}>
              Student records, learning, finance, identity and communication in one system.
              Every module switches on or off per school — start with attendance, grow into the whole
              operating system.
            </p>
          </Reveal>
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {MODULES.map(({ icon: Icon, name, desc }, i) => (
              <Reveal key={name} delay={(i % 3) * 70}>
                <div className="lp-card p-5 h-full flex gap-4 transition-transform hover:-translate-y-1">
                  <span
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: '#F3E8FF', color: 'var(--lp-purple-700)' }}
                  >
                    <Icon size={19} />
                  </span>
                  <div>
                    <h3 className="font-bold text-[15px]" style={{ color: 'var(--lp-ink)' }}>{name}</h3>
                    <p className="text-[13.5px] mt-1 leading-relaxed" style={{ color: 'var(--lp-muted)' }}>{desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal className="mt-10">
            <div
              className="lp-card p-6 md:p-7 flex flex-wrap items-center justify-center gap-x-10 gap-y-4 text-center"
              style={{ background: '#fff' }}
            >
              {[
                { icon: Globe2, t: 'Bills in 154 currencies' },
                { icon: ShieldCheck, t: 'Security enforced in the database' },
                { icon: Building2, t: 'Unlimited schools, fully isolated' },
                { icon: Settings2, t: 'Works on any phone' },
              ].map(({ icon: Icon, t }) => (
                <span key={t} className="inline-flex items-center gap-2.5 text-[14px] font-semibold" style={{ color: 'var(--lp-ink)' }}>
                  <Icon size={17} style={{ color: 'var(--lp-orange-500)' }} /> {t}
                </span>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── Pricing ───────── */}
      <section id="pricing" className="py-20 md:py-28 lp-dark">
        <Pricing
          tiers={pricing.tiers}
          currencies={pricing.currencies}
          initialCurrency={pricing.initial}
          ratesUpdated={pricing.updated}
        />
      </section>

      {/* ───────── Demo request ───────── */}
      <section id="demo" className="py-20 md:py-28" style={{ background: 'var(--lp-cream)' }}>
        <div className="max-w-7xl mx-auto px-5 grid lg:grid-cols-[1fr_1.05fr] gap-12 lg:gap-16 items-center">
          <Reveal>
            <p className="lp-pill" style={{ background: '#F3E8FF', color: 'var(--lp-purple-700)' }}>
              <CalendarCheck size={13} /> See it on your own school
            </p>
            <h2 className="lp-h2 mt-5" style={{ color: 'var(--lp-ink)' }}>
              Book a free demonstration
            </h2>
            <p className="lp-lead mt-5" style={{ color: 'var(--lp-muted)' }}>
              We will walk you through SchoolID with your school in mind — your classes, your fee
              structure, your reporting. Then you decide, with a free first term either way.
            </p>
            <ul className="mt-7 space-y-3">
              {[
                'A live walkthrough, not a slide deck',
                'Straight answers on what is built and what is coming',
                'Help bringing your existing student list across',
                'No cost and no obligation',
              ].map(t => (
                <li key={t} className="flex gap-3 items-start text-[15px]" style={{ color: 'var(--lp-ink)' }}>
                  <Check size={17} className="mt-0.5 shrink-0" style={{ color: 'var(--lp-orange-500)' }} /> {t}
                </li>
              ))}
            </ul>
            <p className="mt-7 text-[14px]" style={{ color: 'var(--lp-muted)' }}>
              Prefer email?{' '}
              <a href="mailto:info@agoditechnologies.com" className="font-semibold underline" style={{ color: 'var(--lp-purple-700)' }}>
                info@agoditechnologies.com
              </a>
            </p>
          </Reveal>
          <Reveal delay={120}>
            <DemoRequestForm />
          </Reveal>
        </div>
      </section>

      {/* ───────── Final CTA ───────── */}
      <section className="lp-dark py-20 md:py-24">
        <div className="max-w-3xl mx-auto px-5 text-center">
          <Reveal>
            <LogoMark size={44} />
            <h2 className="lp-h2 mt-6">
              Bring your school onto SchoolID
            </h2>
            <p className="lp-lead mt-4 text-white/70">
              Register in minutes. Enrol your first class this week. Issue every pupil a verified
              identity the same day.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="lp-btn lp-btn-primary">
                Register your school <ArrowRight size={17} />
              </Link>
              <a href="#demo" className="lp-btn lp-btn-ghost">
                <CalendarCheck size={17} /> Book a free demonstration
              </a>
            </div>
            <div className="mt-10 pt-9" style={{ borderTop: '1px solid rgba(255,255,255,.12)' }}>
              <h3 className="text-[15px] font-bold tracking-tight">Get SchoolID on your device</h3>
              <p className="text-[13.5px] text-white/55 mt-1.5">
                One app for everyone in the school. Free to download, free for your first term.
              </p>

              <div className="mt-6 grid sm:grid-cols-3 gap-3 text-left">
                <div className="lp-glass p-4">
                  <p className="text-[13px] font-bold">iPhone &amp; iPad</p>
                  <p className="text-[12.5px] text-white/55 mt-1 leading-snug">
                    From the App Store.
                  </p>
                  <div className="mt-3"><AppStoreBadge tone="dark" /></div>
                </div>

                <div className="lp-glass p-4">
                  <p className="text-[13px] font-bold">Android, Windows &amp; Mac</p>
                  <p className="text-[12.5px] text-white/55 mt-1 leading-snug">
                    Install straight from this page — no store, no download queue.
                  </p>
                  <div className="mt-3"><InstallApp /></div>
                </div>

                <div className="lp-glass p-4">
                  <p className="text-[13px] font-bold">Any browser</p>
                  <p className="text-[12.5px] text-white/55 mt-1 leading-snug">
                    Nothing to install. Sign in and it works.
                  </p>
                  <div className="mt-3">
                    <Link href="/login" className="lp-btn lp-btn-ghost">
                      Open SchoolID <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── Footer ───────── */}
      <footer style={{ background: 'var(--lp-purple-950)' }}>
        <div className="max-w-7xl mx-auto px-5 py-10 flex flex-col md:flex-row items-center justify-between gap-5 text-[13.5px]">
          <div className="flex items-center gap-2.5 text-white/70">
            <LogoMark size={24} />
            <span>SchoolID — an <span className="font-semibold text-white">Agodi Technologies</span> product</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-white/60">
            <Link href="/login" className="hover:text-white transition-colors">Sign in</Link>
            <Link href="/register" className="hover:text-white transition-colors">Register</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <a
              href={APP_STORE_URL} target="_blank" rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              iOS app
            </a>
            <a href="mailto:info@agoditechnologies.com" className="hover:text-white transition-colors">
              info@agoditechnologies.com
            </a>
            <a
              href="https://agoditechnologies.com" target="_blank" rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              agoditechnologies.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
