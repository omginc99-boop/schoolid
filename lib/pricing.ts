/**
 * SchoolID public pricing.
 *
 * The price is set in USD — $1.50 per student, per term — and converted
 * live into the visitor's own currency for display, using lib/fx.ts and the
 * 154-currency registry in lib/currencies.ts.
 *
 * Converted figures are shown as approximations ("≈") because the rate moves
 * daily; invoicing currency is whatever the school is set up with. Changing
 * the USD figure below changes it everywhere on the site.
 */

import { currencyForCountry, currencySymbol, CURRENCY_MAP } from './currencies';
import { convertFromUsd, type FxRates } from './fx';

/** The one number that sets SchoolID's price. USD, per student, per term. */
export const GROWTH_USD_PER_STUDENT_TERM = 1.5;

/** Currencies offered in the switcher first — the markets we sell into most. */
export const FEATURED_CURRENCIES = [
  'USD', 'NGN', 'ZAR', 'GHS', 'KES', 'GBP', 'EUR', 'TZS', 'UGX', 'RWF', 'XOF', 'EGP',
] as const;

/**
 * Which currency to show a visitor: their explicit choice, else the currency
 * of the country their request came from, else USD.
 */
export function resolveDisplayCurrency(
  requested?: string | null,
  country?: string | null,
): string {
  const up = requested?.toUpperCase();
  if (up && CURRENCY_MAP[up]) return up;
  if (country) {
    // currencyForCountry takes a country NAME; map the ISO code first.
    const byIso = ISO_TO_CURRENCY[country.toUpperCase()];
    if (byIso && CURRENCY_MAP[byIso]) return byIso;
  }
  return 'USD';
}

/** Minimal ISO-3166 → currency map for the markets we see traffic from.
 *  Anything not listed falls back to USD. */
const ISO_TO_CURRENCY: Record<string, string> = {
  NG: 'NGN', ZA: 'ZAR', GH: 'GHS', KE: 'KES', TZ: 'TZS', UG: 'UGX',
  RW: 'RWF', ET: 'ETB', EG: 'EGP', MA: 'MAD', DZ: 'DZD', TN: 'TND',
  ZM: 'ZMW', ZW: 'ZWG', BW: 'BWP', NA: 'NAD', MW: 'MWK', MZ: 'MZN',
  SN: 'XOF', CI: 'XOF', ML: 'XOF', BF: 'XOF', BJ: 'XOF', TG: 'XOF', NE: 'XOF',
  CM: 'XAF', GA: 'XAF', CD: 'CDF', AO: 'AOA', SL: 'SLE', LR: 'LRD',
  GM: 'GMD', GB: 'GBP', US: 'USD', CA: 'CAD', IN: 'INR', PK: 'PKR',
  AE: 'AED', SA: 'SAR', AU: 'AUD', NZ: 'NZD', BR: 'BRL', PH: 'PHP',
  ID: 'IDR', MY: 'MYR', SG: 'SGD',
};

export interface DisplayPrice {
  /** Formatted for display, e.g. "≈ ₦2,050" or "$1.50". */
  text: string;
  /** True when this is an FX conversion rather than the base USD price. */
  converted: boolean;
}

/** Formats the Growth per-student price in `code`, converting if needed. */
export function growthPrice(code: string, rates: FxRates | null): DisplayPrice {
  const upper = code.toUpperCase();
  if (upper === 'USD') {
    return { text: `$${GROWTH_USD_PER_STUDENT_TERM.toFixed(2)}`, converted: false };
  }
  const value = convertFromUsd(GROWTH_USD_PER_STUDENT_TERM, upper, rates);
  if (value === null) {
    return { text: `$${GROWTH_USD_PER_STUDENT_TERM.toFixed(2)}`, converted: false };
  }
  const symbol = currencySymbol(upper);
  const spacer = symbol.length > 1 && /[a-z0-9.]$/i.test(symbol) ? ' ' : '';
  const needsDecimals = value < 20 && !Number.isInteger(value);
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: needsDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return { text: `≈ ${symbol}${spacer}${formatted}`, converted: true };
}

export { currencyForCountry };
