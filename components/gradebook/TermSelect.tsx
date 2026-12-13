'use client';

// Switches which term's report card is shown, by navigating with ?term=…
import { useTranslations } from 'next-intl';
import { useRouter, usePathname } from 'next/navigation';

export default function TermSelect({
  terms, current,
}: { terms: { id: string; name: string }[]; current: string }) {
  const t = useTranslations('dashboard.termSelect');
  const router = useRouter();
  const pathname = usePathname();

  return (
    <select
      className="input !py-2 !text-[13px]"
      value={current}
      aria-label={t('chooseTerm')}
      onChange={e => router.push(`${pathname}?term=${e.target.value}`)}
    >
      {terms.map(term => <option key={term.id} value={term.id}>{term.name}</option>)}
    </select>
  );
}
