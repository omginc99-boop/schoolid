'use client';

// "Download on the App Store" link for the live iOS app.
//
// Apple publishes official badge artwork with its own brand guidelines. If you
// download it and save it as public/images/app-store-badge.svg this component
// will not change — swap the <span> block below for next/image at that point.
// Until then this is a plain styled link, which is what Apple's guidelines
// permit when the official lockup isn't used.
import { useTranslations } from 'next-intl';

export const APP_STORE_URL = 'https://apps.apple.com/za/app/schoolid/id6833261151';

function AppleGlyph({ size = 19 }: { size?: number }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="currentColor"
      aria-hidden="true" focusable="false"
    >
      <path d="M17.05 12.54c.01-2.1 1.72-3.11 1.8-3.16-0.98-1.44-2.51-1.64-3.05-1.66-1.3-.13-2.54.76-3.2.76-.67 0-1.69-.74-2.78-.72-1.43.02-2.75.83-3.49 2.11-1.49 2.58-.38 6.41 1.07 8.51.71 1.03 1.56 2.18 2.68 2.14 1.07-.04 1.48-.69 2.78-.69 1.29 0 1.66.69 2.79.67 1.15-.02 1.89-1.05 2.6-2.08.82-1.19 1.16-2.34 1.18-2.4-.03-.01-2.26-.87-2.28-3.45zM14.93 6.3c.59-.72.99-1.71.88-2.7-.85.03-1.88.57-2.49 1.28-.55.63-1.03 1.64-.9 2.61.95.07 1.92-.48 2.51-1.19z" />
    </svg>
  );
}

/** Dark pill for light backgrounds, light pill for dark sections. */
export default function AppStoreBadge({
  tone = 'dark', className = '',
}: { tone?: 'dark' | 'light'; className?: string }) {
  const t = useTranslations('landing.appStoreBadge');
  const dark = tone === 'dark';
  return (
    <a
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('downloadOnThe') + ' ' + t('appStore')}
      className={`inline-flex items-center gap-3 rounded-xl px-4 py-2.5 transition-transform hover:-translate-y-0.5 ${className}`}
      style={
        dark
          ? { background: '#000', color: '#fff', border: '1px solid rgba(255,255,255,.18)' }
          : { background: 'rgba(255,255,255,.08)', color: '#fff', border: '1px solid rgba(255,255,255,.28)', backdropFilter: 'blur(8px)' }
      }
    >
      <AppleGlyph size={21} />
      <span className="text-left leading-tight">
        <span className="block text-[10px] uppercase tracking-[.09em] opacity-70">
          {t('downloadOnThe')}
        </span>
        <span className="block text-[15px] font-semibold -mt-px">{t('appStore')}</span>
      </span>
    </a>
  );
}
