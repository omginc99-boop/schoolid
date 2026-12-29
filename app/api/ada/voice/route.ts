// Speaks Ada's text in the Sade voice. The ElevenLabs key never reaches the
// browser — this route proxies the audio back as audio/mpeg.
//
// Only ever used on text Ada herself just produced, and the client sends it
// back verbatim, so the same caps as the chat route apply.
import { NextResponse } from 'next/server';
import { VOICE, VOICE_MODEL, isVoiceConfigured, voiceConfigGap } from '@/lib/voice';

export const maxDuration = 30;

const MAX_CHARS = 1200;

// Per-IP limit: generating speech costs real credits.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;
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

export async function POST(request: Request) {
  if (!isVoiceConfigured()) {
    return NextResponse.json(
      { error: `Ada's voice is not switched on yet. Missing ${voiceConfigGap()}.` },
      { status: 503 },
    );
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json({ error: 'Too many requests. Try again shortly.' }, { status: 429 });
  }

  let body: { text?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const text = (body.text ?? '').trim().slice(0, MAX_CHARS);
  if (!text) {
    return NextResponse.json({ error: 'Nothing to say.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(process.env.ELEVENLABS_VOICE_ID!)}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY!,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text,
          model_id: VOICE_MODEL,
          voice_settings: VOICE.settings,
        }),
      },
    );

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('ElevenLabs error:', res.status, detail.slice(0, 500));
      return NextResponse.json(
        { error: 'Ada could not speak just then. Her reply is still above.' },
        { status: 502 },
      );
    }

    const audio = await res.arrayBuffer();
    return new NextResponse(audio, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('Ada voice error:', err);
    return NextResponse.json({ error: 'Voice service unavailable.' }, { status: 502 });
  }
}
