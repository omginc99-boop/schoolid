import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import Logo, { LogoMark } from '@/components/ui/Logo';
import ThemeToggle from '@/components/ui/ThemeToggle';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How SchoolID collects, uses and protects personal information for schools, staff, parents and students.',
};

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="text-xl font-bold tracking-tight mt-10 mb-3">{children}</h2>;
}

function H3({ children }: { children: React.ReactNode }) {
  return <h3 className="text-base font-semibold mt-6 mb-2">{children}</h3>;
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="leading-relaxed mb-3" style={{ color: 'var(--muted)' }}>{children}</p>;
}

const bold = (chunks: React.ReactNode) => <strong>{chunks}</strong>;
const emailLink = (chunks: React.ReactNode) => (
  <a href="mailto:info@agoditechnologies.com" style={{ color: 'var(--brand)' }}>{chunks}</a>
);

export default async function PrivacyPolicyPage() {
  const t = await getTranslations('privacy');
  const shortVersion = t.raw('shortVersion') as string[];
  const providers = t.raw('sections.s6.providers') as { name: string; desc: string }[];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-xl" style={{ background: 'color-mix(in srgb, var(--bg) 80%, transparent)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="btn btn-outline">{t('backToSchoolId')}</Link>
          </div>
        </div>
      </header>

      <article className="max-w-3xl mx-auto px-5 py-14">
        <p className="badge badge-brand w-fit mb-4">{t('eyebrow')}</p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">{t('title')}</h1>
        <p className="text-sm mb-8" style={{ color: 'var(--muted)' }}>
          {t('effectiveDate')}
        </p>

        <div className="rounded-xl p-5 mb-8" style={{ border: '1px solid var(--border)', background: 'var(--brand-soft)' }}>
          <p className="font-semibold mb-2 flex items-center gap-2">
            <LogoMark size={18} /> {t('shortVersionTitle')}
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm" style={{ color: 'var(--text)' }}>
            {shortVersion.map((item, i) => <li key={i}>{item}</li>)}
          </ul>
        </div>

        <P>{t('intro')}</P>

        <H2>{t('sections.s1.title')}</H2>
        <P>{t.rich('sections.s1.p1', { b: bold })}</P>
        <P>{t('sections.s1.p2')}</P>

        <H2>{t('sections.s2.title')}</H2>
        <P>{t('sections.s2.p1')}</P>

        <H2>{t('sections.s3.title')}</H2>

        <H3>{t('sections.s3.identity.h')}</H3>
        <P>{t('sections.s3.identity.p')}</P>

        <H3>{t('sections.s3.govId.h')}</H3>
        <P>{t.rich('sections.s3.govId.p', { b: bold })}</P>

        <H3>{t('sections.s3.schoolId.h')}</H3>
        <P>{t('sections.s3.schoolId.p')}</P>

        <H3>{t('sections.s3.academic.h')}</H3>
        <P>{t('sections.s3.academic.p')}</P>

        <H3>{t('sections.s3.financial.h')}</H3>
        <P>{t('sections.s3.financial.p')}</P>

        <H3>{t('sections.s3.library.h')}</H3>
        <P>{t('sections.s3.library.p')}</P>

        <H3>{t('sections.s3.security.h')}</H3>
        <P>{t('sections.s3.security.p')}</P>

        <H3>{t('sections.s3.incident.h')}</H3>
        <P>{t('sections.s3.incident.p')}</P>

        <H3>{t('sections.s3.comms.h')}</H3>
        <P>{t('sections.s3.comms.p')}</P>

        <H3>{t('sections.s3.technical.h')}</H3>
        <P>{t('sections.s3.technical.p')}</P>

        <H2>{t('sections.s4.title')}</H2>
        <P>{t('sections.s4.p1')}</P>

        <H2>{t('sections.s5.title')}</H2>
        <P>{t('sections.s5.p1')}</P>
        <P>{t('sections.s5.p2')}</P>

        <H2>{t('sections.s6.title')}</H2>
        <P>{t('sections.s6.intro')}</P>
        <ul className="list-disc pl-5 space-y-1.5 mb-3 text-sm" style={{ color: 'var(--muted)' }}>
          {providers.map(p => (
            <li key={p.name}><strong>{p.name}</strong> — {p.desc}</li>
          ))}
        </ul>
        <P>{t('sections.s6.outro')}</P>

        <H2>{t('sections.s7.title')}</H2>
        <P>{t('sections.s7.p1')}</P>

        <H2>{t('sections.s8.title')}</H2>
        <P>{t('sections.s8.p1')}</P>

        <H2>{t('sections.s9.title')}</H2>
        <P>{t('sections.s9.p1')}</P>

        <H2>{t('sections.s10.title')}</H2>
        <P>{t('sections.s10.p1')}</P>

        <H2>{t('sections.s11.title')}</H2>
        <P>{t('sections.s11.p1')}</P>

        <H2>{t('sections.s12.title')}</H2>
        <P>{t('sections.s12.p1')}</P>

        <H2>{t('sections.s13.title')}</H2>
        <P>{t.rich('sections.s13.p1', { email: emailLink })}</P>
      </article>

      <footer style={{ borderTop: '1px solid var(--border)' }}>
        <div className="max-w-6xl mx-auto px-5 py-10 flex flex-col md:flex-row items-center justify-between gap-4 text-sm" style={{ color: 'var(--muted)' }}>
          <div className="flex items-center gap-2.5">
            <LogoMark size={24} />
            <span>SchoolID — {t('footerTagline')}</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:opacity-70">{t('title')}</Link>
            <a href="mailto:info@agoditechnologies.com" className="hover:opacity-70">info@agoditechnologies.com</a>
            <a href="https://agoditechnologies.com" target="_blank" rel="noopener noreferrer" className="hover:opacity-70">agoditechnologies.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
