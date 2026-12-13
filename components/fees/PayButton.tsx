'use client';

// "Pay now". Opens Paystack's hosted page — SchoolID never touches a card.
//
// The amount sent is only a request: the server recomputes what is actually
// outstanding and refuses anything outside it, so nothing here is trusted.
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, CreditCard, AlertCircle } from 'lucide-react';

export default function PayButton({
  invoiceId, outstanding, currency, allowPartial, minPartial,
}: {
  invoiceId: string;
  outstanding: number;
  currency: string;
  allowPartial: boolean;
  minPartial: number;
}) {
  const t = useTranslations('dashboard.payButton');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(outstanding));

  async function pay(value?: number) {
    setBusy(true); setError(null);
    try {
      const res = await fetch('/api/fees/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId, ...(value !== undefined ? { amount: value } : {}) }),
      });
      const out = await res.json();
      if (!res.ok || !out.ok) {
        setError(out.error ?? t('checkoutFailed', { status: res.status }));
        setBusy(false);
        return;
      }
      // Leaves SchoolID for Paystack's hosted page.
      window.location.href = out.authorizationUrl;
    } catch {
      setError(t('unreachable'));
      setBusy(false);
    }
  }

  const parsed = Number(amount);
  const partialValid = parsed > 0 && parsed <= outstanding
    && (minPartial <= 0 || parsed >= minPartial);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary !py-2 !px-3.5 !text-[13px]"
          disabled={busy} onClick={() => pay()}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />}
          {t('payAmount', { currency, amount: outstanding.toLocaleString() })}
        </button>
        {allowPartial && outstanding > 0 ? (
          <button className="btn btn-outline !py-2 !px-3.5 !text-[13px]"
            disabled={busy} onClick={() => setOpen(o => !o)}>
            {t('payPart')}
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input !py-2 !w-36 !text-[13px]"
            inputMode="decimal"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            aria-label={t('amountInputLabel', { currency })}
          />
          <button className="btn btn-primary !py-2 !px-3.5 !text-[13px]"
            disabled={busy || !partialValid} onClick={() => pay(parsed)}>
            {t('payThisAmount')}
          </button>
          <span className="text-[12px]" style={{ color: 'var(--muted)' }}>
            {minPartial > 0
              ? t('minimumAndBalance', { currency, min: minPartial.toLocaleString(), balance: outstanding.toLocaleString() })
              : t('balance', { currency, amount: outstanding.toLocaleString() })}
          </span>
        </div>
      ) : null}

      {error ? (
        <p className="text-[12.5px] rounded-lg p-2.5 flex gap-2"
          style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
          <AlertCircle size={14} className="shrink-0 mt-0.5" />{error}
        </p>
      ) : null}
    </div>
  );
}
