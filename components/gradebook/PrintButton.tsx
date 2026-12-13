'use client';

import { useTranslations } from 'next-intl';
import { Printer } from 'lucide-react';

export default function PrintButton() {
  const t = useTranslations('dashboard.printButton');
  return (
    <button onClick={() => window.print()} className="btn btn-outline !py-2 !text-[13px]">
      <Printer size={14} /> {t('print')}
    </button>
  );
}
