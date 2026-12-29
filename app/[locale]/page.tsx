import type { Metadata } from 'next';
import Image from 'next/image';
import { headers } from 'next/headers';
import { getTranslations, getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { LogoMark } from '@/components/ui/Logo';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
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
import AdaFrontDesk from '@/components/ada/AdaFrontDesk';
import { isVoiceConfigured } from '@/lib/voice';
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

export async function generateMetadata(): Promise<Metadata> {
  return {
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
}

const MODULE_ICONS = [
  ClipboardCheck, BookOpen, Wallet, CalendarDays, QrCode, MessageSquare,
  Library, Bus, ShieldCheck, Award, BarChart3, Sparkles,
];

/**
 * Builds the pricing table with every offered currency pre-computed on the
 * server, so the switcher is instant and the browser makes no FX call.
 */
async function buildTiers(t: Awaited<ReturnType<typeof getTranslations>>): Promise<{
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
      name: t('starter.name'),
      priceByCurrency: everywhere(t('starter.price')),
      period: t('starter.period'),
      features: t.raw('starter.features') as string[],
      cta: t('starter.cta'), ctaHref: '/register', highlight: false, convertible: false,
    },
    {
      name: t('growth.name'),
      priceByCurrency: Object.fromEntries(
        currencies.map(c => [c, growthPrice(c, rates).text]),
      ),
      period: t('growth.period'),
      features: t.raw('growth.features') as string[],
      cta: t('growth.cta'), ctaHref: '/register', highlight: true, convertible: true,
    },
    {
      name: t('enterprise.name'),
      priceByCurrency: everywhere(t('enterprise.price')),
      period: t('enterprise.period'),
      features: t.raw('enterprise.features') as string[],
      cta: t('enterprise.cta'), ctaHref: '#demo', highlight: false, convertible: false,
    },
  ];

  const updated = rates?.updated
    ? new Date(rates.updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  return { tiers, currencies, initial, updated };
}

const AUDIENCE_META = [
  { id: 'students', slot: 'student' as const, icon: GraduationCap, preview: <AiTutorPreview /> },
  { id: 'teachers', slot: 'teacher' as const, icon: BookOpen, preview: <AttendancePreview /> },
  { id: 'parents', slot: 'parent' as const, icon: Users, preview: <ParentPreview /> },
  { id: 'principals', slot: 'principal' as const, icon: Landmark, preview: <PrincipalPreview /> },
];

const IDENTITY_FEATURE_ICONS = [QrCode, ShieldCheck, Award];
const MODULE_BADGE_ICONS = [Globe2, ShieldCheck, Building2, Settings2];

export default async function LandingPage() {
  const t = await getTranslations('landing');
  const ada = await getTranslations('ada');
  const locale = await getLocale();
  const pricingTiersT = await getTranslations({ locale, namespace: 'landing.pricing.tiers' });
  const pricing = await buildTiers(pricingTiersT);

  const STAGES = t.raw('stages') as string[];
  const MODULES = (t.raw('modules.items') as { name: string; desc: string }[]).map((m, i) => ({
    ...m, icon: MODULE_ICONS[i],
  }));
  const MODULE_BADGES = (t.raw('modules.badges') as string[]).map((text, i) => ({
    text, icon: MODULE_BADGE_ICONS[i],
  }));
  const AI_FEATURES = t.raw('ai.features') as [string, string][];
  const PROBLEM_POINTS = t.raw('problem.points') as string[];
  const DEMO_POINTS = t.raw('demo.points') as string[];
  const IDENTITY_FEATURES = (t.raw('identity.features') as { t: string; d: string }[]).map((f, i) => ({
    ...f, icon: IDENTITY_FEATURE_ICONS[i],
  }));
  const INITIATIVE_STATS = t.raw('initiative.stats') as { s: string; l: string }[];
  const AUDIENCES = AUDIENCE_META.map(meta => ({
    ...meta,
    kicker: t(`who.audiences.${meta.id}.kicker`),
    title: t(`who.audiences.${meta.id}.title`),
    body: t(`who.audiences.${meta.id}.body`),
    points: t.raw(`who.audiences.${meta.id}.points`) as string[],
  }));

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
            <a href="#who" className="hover:text-white transition-colors">{t('nav.who')}</a>
            <a href="#ai" className="hover:text-white transition-colors">{t('nav.ai')}</a>
            <a href="#identity" className="hover:text-white transition-colors">{t('nav.identity')}</a>
            <a href="#initiative" className="hover:text-white transition-colors">{t('nav.initiative')}</a>
            <a href="#pricing" className="hover:text-white transition-colors">{t('nav.pricing')}</a>
          </nav>
          <div className="flex items-center gap-2">
            <div className="max-md:!hidden">
              <LanguageSwitcher />
            </div>
            <Link href="/login" className="lp-btn lp-btn-ghost !py-2.5 !px-4 !text-[14px] max-md:!hidden">
              {t('nav.signIn')}
            </Link>
            <a href="#demo" className="lp-btn lp-btn-ghost !py-2.5 !px-4 !text-[14px] max-lg:!hidden">
              {t('nav.bookDemo')}
            </a>
            <Link href="/register" className="lp-btn lp-btn-primary !py-2.5 !px-4 !text-[14px] whitespace-nowrap">
              <span className="sm:hidden">{t('nav.registerShort')}</span>
              <span className="hidden sm:inline">{t('nav.registerLong')}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ───────── Hero ───────── */}
      <section className="lp-dark relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 pt-14 pb-20 md:pt-20 md:pb-28 grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
          <Reveal>
            <p className="lp-pill" style={{ background: 'rgba(249,115,22,.16)', color: 'var(--lp-orange-400)' }}>
              <Sparkles size={13} /> {t('hero.pill')}
            </p>
            <h1 className="lp-display mt-6 text-white">
              {t('hero.titleLine1')}<br />
              {t('hero.titleLine2')}<br />
              <span className="lp-accent">{t('hero.titleLine3')}</span>
            </h1>
            <p className="lp-lead mt-6 max-w-xl text-white/75">
              {t('hero.lede')}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/register" className="lp-btn lp-btn-primary">
                {t('hero.registerCta')} <ArrowRight size={17} />
              </Link>
              <a href="#demo" className="lp-btn lp-btn-ghost">
                <CalendarCheck size={17} /> {t('hero.demoCta')}
              </a>
            </div>
            <p className="mt-5 text-[13.5px] text-white/55 flex items-center gap-2">
              <Check size={15} className="lp-accent" />
              {t('hero.freeNote')}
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
              {t('hero.stagesLabel')}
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

      {/* ───────── Campaign poster ─────────
          The artwork carries the SchoolID lockup and the tagline already, so
          the copy beside it says something else rather than repeating them. */}
      <section className="py-16 md:py-24" style={{ background: 'var(--lp-purple-900)' }}>
        <div className="max-w-6xl mx-auto px-5 grid lg:grid-cols-[1.05fr_1fr] gap-10 lg:gap-16 items-center">
          <Reveal>
            <div className="relative">
              <div
                aria-hidden
                className="absolute -inset-5 rounded-[32px] blur-2xl opacity-60"
                style={{ background: 'radial-gradient(60% 60% at 50% 45%, var(--lp-orange-700), transparent 70%)' }}
              />
              <Image
                src="/images/brand-journey.webp"
                alt="SchoolID campaign poster: pupils and their teacher gathered around a tablet outside a school, above three panels showing primary pupils, a secondary classroom and graduates"
                width={1086}
                height={1257}
                sizes="(max-width: 1024px) 92vw, 540px"
                className="relative w-full h-auto rounded-2xl lp-frame"
              />
            </div>
          </Reveal>

          <Reveal delay={100}>
            <p className="lp-pill" style={{ background: 'rgba(255,255,255,.1)', color: '#fff', border: '1px solid rgba(255,255,255,.16)' }}>
              <GraduationCap size={13} /> {t('journey.pill')}
            </p>
            <h2 className="lp-h2 mt-5 text-white">{t('journey.title')}</h2>
            <p className="lp-lead mt-5 text-white/70">{t('journey.body')}</p>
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
              <FileWarning size={13} /> {t('problem.pill')}
            </p>
            <h2 className="lp-h2 mt-5" style={{ color: 'var(--lp-ink)' }} dangerouslySetInnerHTML={{ __html: t.raw('problem.title') }} />
            <p className="lp-lead mt-5" style={{ color: 'var(--lp-muted)' }}>
              {t('problem.body')}
            </p>
            <ul className="mt-7 space-y-3">
              {PROBLEM_POINTS.map(pt => (
                <li key={pt} className="flex gap-3 items-start text-[15px]" style={{ color: 'var(--lp-ink)' }}>
                  <span
                    className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ background: 'var(--lp-orange-500)' }}
                  />
                  {pt}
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
              <Users size={13} /> {t('who.pill')}
            </p>
            <h2 className="lp-h2 mt-5">{t('who.title')}</h2>
            <p className="lp-lead mt-4 text-white/70">
              {t('who.body')}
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
              {t('who.otherRolesLabel')}
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {ROLE_LIST.map(({ role, icon: Icon }) => (
                <div
                  key={role}
                  className="lp-glass p-4 text-center transition-transform hover:-translate-y-1"
                >
                  <Icon size={19} className="mx-auto lp-accent" />
                  <p className="text-[12.5px] font-semibold mt-2 text-white/90">{t(`who.roles.${role}`)}</p>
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
              <Sparkles size={13} /> {t('ai.pill')}
            </p>
            <h2 className="lp-h2 mt-5" style={{ color: 'var(--lp-ink)' }}>
              {t('ai.title')}
            </h2>
            <p className="lp-lead mt-5" style={{ color: 'var(--lp-muted)' }}>
              {t('ai.body')}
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
              {t('ai.privacyNote')}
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
                <Fingerprint size={13} /> {t('identity.pill')}
              </p>
              <h2 className="lp-h2 mt-5">{t('identity.title')}</h2>
              <p className="lp-lead mt-5 text-white/70">
                {t('identity.body1')}
              </p>
              <p className="lp-lead mt-4 text-white/70">
                {t('identity.body2')}
              </p>
              <div className="mt-7 grid sm:grid-cols-3 gap-3">
                {IDENTITY_FEATURES.map(({ icon: Icon, t: title, d }) => (
                  <div key={title} className="lp-glass p-4">
                    <Icon size={18} className="lp-accent" />
                    <p className="text-[13.5px] font-bold mt-2 text-white">{title}</p>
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
              <Zap size={13} /> {t('initiative.pill')}
            </p>
            <h2 className="lp-h2 mt-5 text-white">
              {t('initiative.title')}
            </h2>
            <p className="lp-lead mt-5 text-white/80">
              {t('initiative.body1Prefix')} <strong className="text-white">{t('initiative.body1Bold')}</strong> {t('initiative.body1Suffix')}
            </p>
            <p className="lp-lead mt-4 text-white/70">
              {t('initiative.body2')}
            </p>

            <div className="mt-9 grid grid-cols-3 gap-4 max-w-lg">
              {[100, 12, 1].map((n, i) => (
                <div key={INITIATIVE_STATS[i].l} className="lp-glass p-4">
                  <p className="text-[28px] font-extrabold leading-none text-white">
                    <CountUp to={n} suffix={INITIATIVE_STATS[i].s} />
                  </p>
                  <p className="text-[12px] mt-1.5 text-white/65 leading-snug">{INITIATIVE_STATS[i].l}</p>
                </div>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#demo" className="lp-btn lp-btn-primary">
                {t('initiative.applyCta')} <ArrowRight size={17} />
              </a>
              <Link href="/register" className="lp-btn lp-btn-ghost">{t('initiative.registerCta')}</Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── Modules ───────── */}
      <section className="py-20 md:py-28" style={{ background: 'var(--lp-cream)' }}>
        <div className="max-w-7xl mx-auto px-5">
          <Reveal className="text-center max-w-2xl mx-auto">
            <h2 className="lp-h2" style={{ color: 'var(--lp-ink)' }}>{t('modules.title')}</h2>
            <p className="lp-lead mt-4" style={{ color: 'var(--lp-muted)' }}>
              {t('modules.body')}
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
              {MODULE_BADGES.map(({ icon: Icon, text }) => (
                <span key={text} className="inline-flex items-center gap-2.5 text-[14px] font-semibold" style={{ color: 'var(--lp-ink)' }}>
                  <Icon size={17} style={{ color: 'var(--lp-orange-500)' }} /> {text}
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
              <CalendarCheck size={13} /> {t('demo.pill')}
            </p>
            <h2 className="lp-h2 mt-5" style={{ color: 'var(--lp-ink)' }}>
              {t('demo.title')}
            </h2>
            <p className="lp-lead mt-5" style={{ color: 'var(--lp-muted)' }}>
              {t('demo.body')}
            </p>
            <ul className="mt-7 space-y-3">
              {DEMO_POINTS.map(pt => (
                <li key={pt} className="flex gap-3 items-start text-[15px]" style={{ color: 'var(--lp-ink)' }}>
                  <Check size={17} className="mt-0.5 shrink-0" style={{ color: 'var(--lp-orange-500)' }} /> {pt}
                </li>
              ))}
            </ul>
            <p className="mt-7 text-[14px]" style={{ color: 'var(--lp-muted)' }}>
              {t('demo.preferEmail')}{' '}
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
              {t('finalCta.title')}
            </h2>
            <p className="lp-lead mt-4 text-white/70">
              {t('finalCta.body')}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="lp-btn lp-btn-primary">
                {t('hero.registerCta')} <ArrowRight size={17} />
              </Link>
              <a href="#demo" className="lp-btn lp-btn-ghost">
                <CalendarCheck size={17} /> {t('hero.demoCta')}
              </a>
            </div>
            <div className="mt-10 pt-9" style={{ borderTop: '1px solid rgba(255,255,255,.12)' }}>
              <h3 className="text-[15px] font-bold tracking-tight">{t('finalCta.deviceTitle')}</h3>
              <p className="text-[13.5px] text-white/55 mt-1.5">
                {t('finalCta.deviceBody')}
              </p>

              <div className="mt-6 grid sm:grid-cols-3 gap-3 text-left">
                <div className="lp-glass p-4">
                  <p className="text-[13px] font-bold">{t('finalCta.ios.title')}</p>
                  <p className="text-[12.5px] text-white/55 mt-1 leading-snug">
                    {t('finalCta.ios.body')}
                  </p>
                  <div className="mt-3"><AppStoreBadge tone="dark" /></div>
                </div>

                <div className="lp-glass p-4">
                  <p className="text-[13px] font-bold">{t('finalCta.other.title')}</p>
                  <p className="text-[12.5px] text-white/55 mt-1 leading-snug">
                    {t('finalCta.other.body')}
                  </p>
                  <div className="mt-3"><InstallApp /></div>
                </div>

                <div className="lp-glass p-4">
                  <p className="text-[13px] font-bold">{t('finalCta.browser.title')}</p>
                  <p className="text-[12.5px] text-white/55 mt-1 leading-snug">
                    {t('finalCta.browser.body')}
                  </p>
                  <div className="mt-3">
                    <Link href="/login" className="lp-btn lp-btn-ghost">
                      {t('finalCta.browser.cta')} <ArrowRight size={16} />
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
            <span>SchoolID — {t('footer.tagline')}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-white/60">
            <LanguageSwitcher />
            <Link href="/login" className="hover:text-white transition-colors">{t('footer.signIn')}</Link>
            <Link href="/register" className="hover:text-white transition-colors">{t('footer.register')}</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">{t('footer.privacy')}</Link>
            <a
              href={APP_STORE_URL} target="_blank" rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              {t('footer.iosApp')}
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

      {/* ───────── Ada — the AI front desk ───────── */}
      <AdaFrontDesk
        voiceEnabled={isVoiceConfigured()}
        copy={{
          open: ada('open'),
          name: ada('name'),
          role: ada('role'),
          intro: ada('intro'),
          disclosure: ada('disclosure'),
          placeholder: ada('placeholder'),
          send: ada('send'),
          close: ada('close'),
          soundOn: ada('soundOn'),
          soundOff: ada('soundOff'),
          prompts: ada.raw('prompts') as string[],
          error: ada('error'),
        }}
      />
    </div>
  );
}
