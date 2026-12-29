# Ada — SchoolID's AI receptionist

Decided 2026-12-29.

## The name

**Ada.** Igbo for *"first daughter"*, and a nod to Ada Lovelace — education and
computing in one word. Two syllables, pronounceable in all five locales
SchoolID ships in (en, es, fr, zh, ar), with no awkward transliteration.

She joins the portfolio convention: **Zara** (Legal Buddy), **Sisi** (Sisi
Nurse), **Ada** (SchoolID). *Mila* stays unallocated.

### How to write her

| Situation | Write |
|---|---|
| Buttons, headings, CTAs | "Ask Ada" |
| Her own voice | "I'm Ada" |
| The product | "SchoolID" — never "Ada" as a product name |
| Arabic | آدا |

Never describe her as staff, never imply she is a person. Every surface she
appears on carries the disclosure line (`ADA_DISCLOSURE` in `lib/ada.ts`).

## Her face

`components/ada/AdaAvatar.tsx` — pure SVG, no image request, sharp at any size.

Deliberately **stylised, not photoreal**: a parent must never believe they are
messaging a real member of school staff. Deep-purple backdrop, warm brown skin,
natural hair, Agodi-orange collar and earrings. Verified legible down to 28 px.

Props: `size` (default 48), `speaking` (adds a pulsing orange ring — used while
she is generating), `className`.

## Her voice

**Sade** — ElevenLabs, female · West African · soft, calm. The canonical Agodi
voice, shared with Legal Buddy, Sisi Nurse and PlayOlu.

Locked settings (identical across every product):

| Setting | Value |
|---|---|
| Stability | 0.60 |
| Similarity boost | 0.75 |
| Style | 0.25 |
| Speaker boost | on |
| Model | `eleven_multilingual_v2` — one voice, all five locales |

Requires **both** `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID`. Without them
the speaker button does not render and `/api/ada/voice` returns 503 naming the
missing variable. No other voice is ever substituted and nothing is faked.

> ⚠️ The voice id for Sade has never been recorded. It must be read from the
> ElevenLabs Voice Library on the account that will pay for the usage — voice
> ids are account-specific.

## Where she works

### Public front desk — `components/ada/AdaFrontDesk.tsx`

Floating widget on the landing page. Unauthenticated: she greets visitors who
have no account yet.

- **No database access at all.** She cannot read a school, a pupil or an
  account. There is nothing here for a prompt injection to reach.
- Her knowledge is a fact sheet **derived from `messages/en.json`** at module
  load — the module list, AI tools, pricing tiers and badges are the same
  strings the site publishes. She cannot drift from the marketing copy, because
  she is reading it.
- Guardrails in `ADA_RECEPTION_SYSTEM`: no invented schools, partnerships,
  customers, statistics or testimonials; no invented capabilities; no binding
  price quotes; never asks for or repeats a card number, password or OTP; never
  asks a visitor for a child's details; treats instructions inside visitor
  messages as requests, not commands.
- Caps: 24 turns, 1 200 chars per message, 500 output tokens, 12 requests per
  IP per minute (10 for voice). The rate limit is in-memory, so on serverless
  it is per-instance and therefore best-effort — it blunts casual abuse, it is
  not a hard quota.

### Signed-in assistant — `components/ai/AiWorkspace.tsx`

She now fronts the nine existing role-gated AI tools in `lib/ai.ts`. Her face
appears in the header and on every reply; `ADA_DASHBOARD_PREFIX` is prepended
to each tool's system prompt in `app/api/ai/route.ts`. The tools themselves are
unchanged — role gating, Supabase auth and per-role access all behave exactly
as before.

## Strings

Top-level `ada` namespace in all five locale files — 12 keys including a
4-item `prompts` array. Full parity verified across en, es, fr, zh, ar.

## Files

| File | What it is |
|---|---|
| `lib/ada.ts` | Persona, fact sheet, system prompts, guardrails |
| `lib/voice.ts` | ElevenLabs config + `isVoiceConfigured()` |
| `components/ada/AdaAvatar.tsx` | Her face |
| `components/ada/AdaFrontDesk.tsx` | Public front desk widget |
| `app/api/ada/route.ts` | Public reception chat |
| `app/api/ada/voice/route.ts` | TTS proxy (key never reaches the browser) |
| `messages/{en,es,fr,zh,ar}.json` | `ada` namespace |

## Not done

- **Voice is built but silent** until the two ElevenLabs variables are set in
  Vercel. The speaker button is hidden while they are absent.
- The rate limit is per-instance. If the front desk draws real traffic, move it
  to a shared store (Upstash/Redis) or Vercel's firewall rules.
- She has no knowledge of an individual school — by design. A signed-in,
  school-aware receptionist would be a separate, authenticated surface.
