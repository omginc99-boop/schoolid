// Ada's public front desk. Unauthenticated by design — she greets visitors who
// have no account yet — so everything here is about keeping an open AI endpoint
// cheap and safe: hard caps on message count and length, a short reply budget,
// and a per-IP rate limit.
//
// She has NO database access. She cannot read a school, a pupil or an account.
// That is deliberate: there is nothing here for a prompt injection to steal.
import Anthropic from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';
import { ADA_RECEPTION_SYSTEM } from '@/lib/ada';

export const maxDuration = 30;

const MODEL = 'claude-opus-4-8';
const MAX_TURNS = 24;          // conversation length the client may send
const MAX_CHARS = 1200;        // per visitor message
const MAX_TOKENS = 500;        // her replies are meant to be short

// Per-IP rate limit. In-memory, so on serverless it is per-instance and
// therefore best-effort — it blunts casual abuse, it is not a hard quota.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter(t => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [key, times] of hits) {
      if (!times.some(t => now - t < WINDOW_MS)) hits.delete(key);
    }
  }
  return recent.length > MAX_PER_WINDOW;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: 'Ada is not available right now. Please use the demo request form below.' },
      { status: 503 },
    );
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: 'That is a lot of questions at once — give me a minute and try again.' },
      { status: 429 },
    );
  }

  let body: { messages?: ChatMessage[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const messages = (body.messages ?? [])
    .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-MAX_TURNS)
    .map(m => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));

  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return NextResponse.json({ error: 'Send at least one message.' }, { status: 400 });
  }

  try {
    const anthropic = new Anthropic();
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: ADA_RECEPTION_SYSTEM,
      messages,
    });
    const text = response.content
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('\n')
      .trim();

    return NextResponse.json({ text });
  } catch (err) {
    console.error('Ada reception error:', err);
    return NextResponse.json(
      { error: 'I could not reach my notes just then. Please try again, or email info@agoditechnologies.com.' },
      { status: 502 },
    );
  }
}
