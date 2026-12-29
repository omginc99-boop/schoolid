# Paystack: adding a currency

Paystack settles **one base currency per account**. A Nigerian business charges
NGN; it cannot settle ZAR. So each currency SchoolID bills in needs its own
Paystack account, selected automatically by the school's `schools.currency`.

## Current state

| Currency | Account | Status |
|---|---|---|
| **NGN** | Nigerian Paystack account | ✅ Live via `PAYSTACK_SECRET_KEY` |
| ZAR | — | ❌ Not set up |
| GHS, KES, USD | — | ❌ Not set up |

`PAYSTACK_DEFAULT_CURRENCY` is **not set and does not need to be** — it
defaults to `NGN`, which matches the account. Only set it if the default
account is ever replaced with a non-Nigerian one.

## What happens today if a ZAR school registers

Registration derives currency from country, so a South African school gets
`ZAR` automatically. The finance screen then checks whether an account can
actually charge that currency, and shows:

> This school bills in ZAR, which online payment is not set up for yet. Fees
> can still be paid at the bursary.

No Pay button is drawn, so nobody clicks something that cannot work. Invoices
still issue normally and the ledger still records manual payments — only the
online card path is off.

## Adding South Africa

1. **Open a Paystack South Africa account.** Use **AGODI TECHNOLOGIES (PTY)
   LTD**, CIPC 2026/674916/07, and the SA bank account already attached to that
   entity. The legal name must match CIPC exactly.
   ⚠️ Confirm with Paystack support first whether a ZAR account can be added to
   the existing profile or needs separate registration — that answer decides
   how long onboarding takes.
2. **Copy the live secret key** from the SA dashboard (Settings → API Keys).
3. **Add it to Vercel** as `PAYSTACK_SECRET_ZAR`, Production scope.
4. **Point the SA account's webhook** at `https://schools-id.com/api/webhooks/paystack`.
   No extra variable is needed: `verifyWebhookSignature` already tries every
   configured account secret, so the ZA account's signature validates once the
   key is present.
5. **Redeploy.** Nothing else changes — `secretFor('ZAR')` picks up the new key
   and the finance screen's warning disappears on its own.

The same five steps work for GHS, KES and USD: `PAYSTACK_SECRET_<CODE>`.

## Why the fallback is deliberately narrow

`secretFor()` only falls back to `PAYSTACK_SECRET_KEY` when the requested
currency **matches** `PAYSTACK_DEFAULT_CURRENCY`. Letting the Nigerian account
attempt a ZAR charge would not fail quietly in our code — it would fail on
Paystack's own hosted page, in front of the parent, after they had already
decided to pay. Refusing earlier, in our own UI, is the better failure.
