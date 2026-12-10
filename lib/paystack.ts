// Paystack, server-side only.
//
// SchoolID never sees a card. We create a transaction, send the payer to
// Paystack's hosted page, and believe nothing until we have asked Paystack
// ourselves what happened — the webhook and the browser return URL both lead
// back through verifyTransaction(), never through a status the client claims.
//
// Per-currency accounts follow the pattern already used in IDVero and
// AfriVPN: Paystack settles one base currency per account, so charging a
// Nigerian school in NGN and a South African one in ZAR means one account per
// currency, selected here by the school's own billing currency.
//
//   PAYSTACK_SECRET_KEY   default account (required to take any payment)
//   PAYSTACK_SECRET_NGN   optional, per-currency accounts
//   PAYSTACK_SECRET_ZAR   ...
//   PAYSTACK_SECRET_GHS
//   PAYSTACK_SECRET_KES
//   PAYSTACK_SECRET_USD
//   PAYSTACK_WEBHOOK_SECRET  optional; defaults to the matching secret key

const BASE = 'https://api.paystack.co';

/** The only currencies Paystack can actually charge. */
export const PAYSTACK_CURRENCIES = ['NGN', 'ZAR', 'GHS', 'KES', 'USD'] as const;
export type PaystackCurrency = (typeof PAYSTACK_CURRENCIES)[number];

export function isPaystackCurrency(c: string | null | undefined): c is PaystackCurrency {
  return !!c && (PAYSTACK_CURRENCIES as readonly string[]).includes(c);
}

function accountSecret(currency: PaystackCurrency): string {
  return process.env[`PAYSTACK_SECRET_${currency}`] ?? '';
}

/** The account that can charge this currency, or null if none is configured. */
export function secretFor(currency: PaystackCurrency): string | null {
  const dedicated = accountSecret(currency);
  if (dedicated) return dedicated;

  // The default account charges whatever currency it was opened in. Only use
  // it when that matches, otherwise Paystack rejects the transaction with a
  // currency error the parent would see on the hosted page.
  const base = process.env.PAYSTACK_DEFAULT_CURRENCY ?? 'NGN';
  if (currency === base && process.env.PAYSTACK_SECRET_KEY) {
    return process.env.PAYSTACK_SECRET_KEY;
  }
  return null;
}

export function isConfigured(): boolean {
  return PAYSTACK_CURRENCIES.some(c => secretFor(c) !== null);
}

/** Which currencies this deployment can take money in, for the finance screen. */
export function chargeableCurrencies(): PaystackCurrency[] {
  return PAYSTACK_CURRENCIES.filter(c => secretFor(c) !== null);
}

/**
 * Paystack works in the currency's minor unit for all of its currencies —
 * kobo, cents, pesewas. All five are 2-decimal currencies, so this is ×100,
 * but it is written out so nobody later assumes it holds for a 0-decimal
 * currency if the list ever grows.
 */
export function toMinorUnits(amount: number, currency: PaystackCurrency): number {
  const decimals: Record<PaystackCurrency, number> = {
    NGN: 2, ZAR: 2, GHS: 2, KES: 2, USD: 2,
  };
  return Math.round(amount * 10 ** decimals[currency]);
}

export function fromMinorUnits(minor: number, currency: PaystackCurrency): number {
  const decimals: Record<PaystackCurrency, number> = {
    NGN: 2, ZAR: 2, GHS: 2, KES: 2, USD: 2,
  };
  return minor / 10 ** decimals[currency];
}

interface InitResult {
  ok: true; authorizationUrl: string; reference: string;
}
interface Failure {
  ok: false; error: string;
}

/** Opens a hosted checkout. The reference is ours, so we can find it again. */
export async function initializeTransaction(opts: {
  email: string;
  amount: number;
  currency: PaystackCurrency;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<InitResult | Failure> {
  const secret = secretFor(opts.currency);
  if (!secret) {
    return { ok: false, error: `No Paystack account is configured for ${opts.currency}.` };
  }

  let res: Response;
  try {
    res = await fetch(`${BASE}/transaction/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: opts.email,
        amount: toMinorUnits(opts.amount, opts.currency),
        currency: opts.currency,
        reference: opts.reference,
        callback_url: opts.callbackUrl,
        metadata: opts.metadata ?? {},
      }),
    });
  } catch (e) {
    return { ok: false, error: `Could not reach Paystack: ${String(e)}` };
  }

  const body = await res.json().catch(() => null) as
    | { status?: boolean; message?: string; data?: { authorization_url?: string; reference?: string } }
    | null;

  if (!res.ok || !body?.status || !body.data?.authorization_url) {
    return { ok: false, error: body?.message ?? `Paystack returned ${res.status}.` };
  }
  return {
    ok: true,
    authorizationUrl: body.data.authorization_url,
    reference: body.data.reference ?? opts.reference,
  };
}

export interface VerifiedTransaction {
  ok: true;
  status: 'success' | 'failed' | 'abandoned' | 'pending';
  /** Major units, as Paystack reports them back. */
  amount: number;
  currency: string;
  reference: string;
  fees: number | null;
  paidAt: string | null;
  gatewayResponse: string | null;
}

/**
 * Asks Paystack what really happened. This is the ONLY thing allowed to move
 * a payment to confirmed — never a query parameter, never a webhook body.
 */
export async function verifyTransaction(
  reference: string,
  currency: PaystackCurrency,
): Promise<VerifiedTransaction | Failure> {
  const secret = secretFor(currency);
  if (!secret) {
    return { ok: false, error: `No Paystack account is configured for ${currency}.` };
  }

  let res: Response;
  try {
    res = await fetch(`${BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secret}` },
    });
  } catch (e) {
    return { ok: false, error: `Could not reach Paystack: ${String(e)}` };
  }

  const body = await res.json().catch(() => null) as
    | {
        status?: boolean; message?: string;
        data?: {
          status?: string; amount?: number; currency?: string; reference?: string;
          fees?: number; paid_at?: string; gateway_response?: string;
        };
      }
    | null;

  if (!res.ok || !body?.status || !body.data) {
    return { ok: false, error: body?.message ?? `Paystack returned ${res.status}.` };
  }

  const d = body.data;
  const payCurrency = isPaystackCurrency(d.currency) ? d.currency : currency;
  return {
    ok: true,
    status: (d.status as VerifiedTransaction['status']) ?? 'pending',
    amount: fromMinorUnits(d.amount ?? 0, payCurrency),
    currency: d.currency ?? currency,
    reference: d.reference ?? reference,
    fees: typeof d.fees === 'number' ? fromMinorUnits(d.fees, payCurrency) : null,
    paidAt: d.paid_at ?? null,
    gatewayResponse: d.gateway_response ?? null,
  };
}

/**
 * Paystack signs webhooks with HMAC-SHA512 of the raw body using the secret
 * key of the account that owns the transaction. We do not know which account
 * that is before parsing, so every configured secret is tried.
 *
 * Compared in constant time: a timing-leaky compare on a signature is how
 * forged webhooks get through.
 */
export async function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
): Promise<boolean> {
  if (!signature) return false;

  const secrets = new Set<string>();
  if (process.env.PAYSTACK_WEBHOOK_SECRET) secrets.add(process.env.PAYSTACK_WEBHOOK_SECRET);
  if (process.env.PAYSTACK_SECRET_KEY) secrets.add(process.env.PAYSTACK_SECRET_KEY);
  for (const c of PAYSTACK_CURRENCIES) {
    const s = accountSecret(c);
    if (s) secrets.add(s);
  }
  if (!secrets.size) return false;

  const enc = new TextEncoder();
  for (const secret of secrets) {
    const key = await crypto.subtle.importKey(
      'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign'],
    );
    const mac = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
    const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (timingSafeEqual(hex, signature)) return true;
  }
  return false;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
