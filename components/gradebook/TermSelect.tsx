'use client';

// Switches which term's report card is shown, by navigating with ?term=…
import { useRouter, usePathname } from 'next/navigation';

export default function TermSelect({
  terms, current,
}: { terms: { id: string; name: string }[]; current: string }) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <select
      className="input !py-2 !text-[13px]"
      value={current}
      aria-label="Choose term"
      onChange={e => router.push(`${pathname}?term=${e.target.value}`)}
    >
      {terms.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
    </select>
  );
}
