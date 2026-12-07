// Live exchange rates for the public price list.
//
// Source: open.er-api.com (no key, ~160 currencies, refreshed daily).
// Cached by Next's fetch cache for 12 hours — a published price should not
// change on every page view, and we never hammer the upstream.
//
// If the lookup fails we return null and the caller falls back to USD. We do
// not keep stale hard-coded rates around: quoting a school a wrong number is
// worse than quoting them dollars.

import { currencyDecimals } from './currencies';

const ENDPOINT = 'https://open.er-api.com/v6/latest/USD';

export interface FxRates {
  base: 'USD';
  rates: Record<string, number>;
  updated: string | null;
}

export async function getUsdRates(): Promise<FxRates | null> {
  try {
    const res = await fetch(ENDPOINT, {
      next: { revalidate: 60 * 60 * 12 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.result !== 'success' || !data?.rates) return null;
    return {
      base: 'USD',
      rates: data.rates as Record<string, number>,
      updated: typeof data.time_last_update_utc === 'string' ? data.time_last_update_utc : null,
    };
  } catch {
    return null;
  }
}

/**
 * Rounds a converted price to something a human would actually quote,
 * respecting how many decimals the currency uses.
 *   2045.46 -> 2050     26.14 -> 26      1.5 -> 1.50
 */
export function roundForDisplay(value: number, code: string): number {
  const decimals = currencyDecimals(code);
  if (value >= 1000) return Math.round(value / 10) * 10;
  if (value >= 10) return Math.round(value);
  if (decimals === 0) return Math.round(value);
  return Math.round(value * 100) / 100;
}

/** Converts a USD amount into `code`. Returns null when there's no rate. */
export function convertFromUsd(
  usd: number,
  code: string,
  rates: FxRates | null,
): number | null {
  if (!rates) return null;
  const upper = code.toUpperCase();
  if (upper === 'USD') return usd;
  const rate = rates.rates[upper];
  if (!rate || !Number.isFinite(rate)) return null;
  return roundForDisplay(usd * rate, upper);
}
