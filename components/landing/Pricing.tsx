'use client';

// Pricing with a live currency switcher. The price is set in USD and
// converted on the server using today's rate; switching currency just picks
// a different pre-computed figure, so there's no spinner and no FX call
// from the browser.
import { useState } from 'react';
import Link from 'next/link';
import { Check, Globe2 } from 'lucide-react';
import { CURRENCY_MAP } from '@/lib/currencies';
import { Reveal } from './Motion';

export interface PricedTier {
  name: string;
  /** Pre-formatted for every offered currency, keyed by ISO code. */
  priceByCurrency: Record<string, string>;
  period: string;
  features: string[];
  cta: string;
  ctaHref: string;
  highlight: boolean;
  /** True when the figure is an FX conversion rather than the base price. */
  convertible: boolean;
}

export default function Pricing({
  tiers, currencies, initialCurrency, ratesUpdated,
}: {
  tiers: PricedTier[];
  /** ISO codes offered in the switcher, in display order. */
  currencies: string[];
  initialCurrency: string;
  ratesUpdated: string | null;
}) {
  const [currency, setCurrency] = useState(initialCurrency);
  const anyConverted = currency !== 'USD' && tiers.some(t => t.convertible);

  return (
    <div className="max-w-7xl mx-auto px-5">
      <Reveal className="text-center max-w-xl mx-auto">
        <h2 className="lp-h2">Simple, per-student pricing</h2>
        <p className="lp-lead mt-4 text-white/70">
          Start free. Pay as you grow. Cancel any term.
        </p>

        {/* Currency switcher */}
        <div className="mt-7 inline-flex items-center gap-2.5 rounded-full px-2 py-2"
          style={{ background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.16)' }}>
          <Globe2 size={16} className="ml-2 lp-accent shrink-0" aria-hidden />
          <label htmlFor="lp-currency" className="sr-only">Show prices in</label>
          <select
            id="lp-currency"
            value={currency}
            onChange={e => setCurrency(e.target.value)}
            className="bg-transparent text-white text-[14px] font-semibold pr-2 outline-none cursor-pointer"
            style={{ colorScheme: 'dark' }}
          >
            {currencies.map(code => (
              <option key={code} value={code} style={{ color: '#1A0B2E' }}>
                {code} — {CURRENCY_MAP[code]?.name ?? code}
              </option>
            ))}
          </select>
        </div>
      </Reveal>

      <div className="mt-12 grid md:grid-cols-3 gap-5 items-stretch">
        {tiers.map((tier, i) => (
          <Reveal key={tier.name} delay={i * 90}>
            <div
              className="h-full flex flex-col rounded-[20px] p-7"
              style={tier.highlight
                ? { background: '#fff', boxShadow: '0 0 0 2px var(--lp-orange-500), 0 30px 60px -30px rgba(0,0,0,.6)' }
                : { background: 'rgba(255,255,255,.07)', border: '1px solid rgba(255,255,255,.14)' }}
            >
              {tier.highlight ? (
                <span className="lp-pill w-fit mb-4" style={{ background: '#FFE9D9', color: 'var(--lp-orange-700)' }}>
                  Most popular
                </span>
              ) : null}
              <h3 className="font-extrabold text-lg" style={{ color: tier.highlight ? 'var(--lp-ink)' : '#fff' }}>
                {tier.name}
              </h3>
              <p className="mt-3">
                <span
                  className="text-[38px] font-extrabold tracking-tight"
                  style={{ color: tier.highlight ? 'var(--lp-ink)' : '#fff' }}
                >
                  {tier.priceByCurrency[currency] ?? tier.priceByCurrency.USD}
                </span>
                <span
                  className="text-[13.5px] ml-2"
                  style={{ color: tier.highlight ? 'var(--lp-muted)' : 'rgba(255,255,255,.6)' }}
                >
                  {tier.period}
                </span>
              </p>
              <ul className="mt-6 space-y-3 flex-1">
                {tier.features.map(f => (
                  <li
                    key={f}
                    className="flex gap-2.5 text-[14px] items-start"
                    style={{ color: tier.highlight ? 'var(--lp-ink)' : 'rgba(255,255,255,.85)' }}
                  >
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--lp-orange-500)' }} /> {f}
                  </li>
                ))}
              </ul>
              <Link
                href={tier.ctaHref}
                className={`lp-btn mt-7 ${tier.highlight ? 'lp-btn-primary' : 'lp-btn-ghost'}`}
              >
                {tier.cta}
              </Link>
            </div>
          </Reveal>
        ))}
      </div>

      {anyConverted ? (
        <p className="mt-7 text-center text-[12.5px] text-white/50 max-w-xl mx-auto">
          Prices are set in US dollars and shown here converted at today&apos;s exchange
          rate{ratesUpdated ? `, updated ${ratesUpdated}` : ''} — a guide, not a quote.
          We confirm the exact amount and currency with you before anything is charged.
        </p>
      ) : null}
    </div>
  );
}
