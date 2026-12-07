'use client';

import { Printer } from 'lucide-react';

export default function PrintButton() {
  return (
    <button onClick={() => window.print()} className="btn btn-outline !py-2 !text-[13px]">
      <Printer size={14} /> Print
    </button>
  );
}
