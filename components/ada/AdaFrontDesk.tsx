'use client';

// Ada's front desk — the floating receptionist on the public landing page.
//
// Copy arrives as a prop so this stays locale-correct without pulling the whole
// next-intl client runtime into the landing bundle.

import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, X, Volume2, VolumeX } from 'lucide-react';
import AdaAvatar from './AdaAvatar';

export interface AdaCopy {
  open: string;
  name: string;
  role: string;
  intro: string;
  disclosure: string;
  placeholder: string;
  send: string;
  close: string;
  soundOn: string;
  soundOff: string;
  prompts: string[];
  error: string;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function AdaFrontDesk({
  copy,
  voiceEnabled = false,
}: {
  copy: AdaCopy;
  voiceEnabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Stop any playing audio when the panel closes or the component unmounts.
  useEffect(() => {
    if (!open) stopAudio();
    return stopAudio;
  }, [open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function stopAudio() {
    const el = audioRef.current;
    if (el) {
      el.pause();
      if (el.src.startsWith('blob:')) URL.revokeObjectURL(el.src);
      audioRef.current = null;
    }
  }

  async function speak(text: string) {
    if (!voiceEnabled || !sound) return;
    try {
      const res = await fetch('/api/ada/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) return; // Silent: her reply is already on screen.
      const blob = await res.blob();
      stopAudio();
      const el = new Audio(URL.createObjectURL(blob));
      audioRef.current = el;
      void el.play().catch(() => undefined);
    } catch {
      /* The text is the answer; audio is a bonus. */
    }
  }

  async function ask(question: string) {
    const content = question.trim();
    if (!content || busy) return;

    const next: Message[] = [...messages, { role: 'user', content }];
    setMessages(next);
    setInput('');
    setBusy(true);
    setError(null);
    scrollSoon();

    try {
      const res = await fetch('/api/ada', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? copy.error);
      setMessages([...next, { role: 'assistant', content: data.text }]);
      scrollSoon();
      void speak(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.error);
      setMessages(messages); // roll back
      setInput(content);
    } finally {
      setBusy(false);
    }
  }

  function scrollSoon() {
    setTimeout(() => scrollRef.current?.scrollTo({ top: 1e6, behavior: 'smooth' }), 60);
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed z-50 flex items-center gap-2.5 rounded-full"
        style={{
          insetInlineEnd: 'max(1rem, env(safe-area-inset-right))',
          bottom: 'max(1rem, env(safe-area-inset-bottom))',
          paddingBlock: '0.5rem',
          paddingInlineStart: '0.5rem',
          paddingInlineEnd: '1.1rem',
          background: 'linear-gradient(135deg, var(--lp-purple-800), var(--lp-purple-950))',
          color: '#fff',
          border: '1px solid rgba(255,255,255,.16)',
          boxShadow: '0 18px 44px -14px rgba(20,8,38,.75)',
          fontWeight: 650,
          fontSize: 14,
        }}
        aria-label={copy.open}
      >
        <AdaAvatar size={36} />
        <span>{copy.open}</span>
      </button>
    );
  }

  return (
    <div
      className="fixed z-50 flex flex-col overflow-hidden rounded-3xl"
      role="dialog"
      aria-label={`${copy.name} — ${copy.role}`}
      style={{
        insetInlineEnd: 'max(0.75rem, env(safe-area-inset-right))',
        bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        width: 'min(calc(100vw - 1.5rem), 380px)',
        height: 'min(calc(100dvh - 1.5rem), 560px)',
        background: 'linear-gradient(175deg, var(--lp-purple-950), var(--lp-purple-900))',
        border: '1px solid rgba(255,255,255,.14)',
        boxShadow: '0 30px 70px -20px rgba(20,8,38,.85)',
        color: '#fff',
      }}
    >
      {/* Header */}
      <header
        className="flex items-center gap-3 px-4 py-3"
        style={{ borderBottom: '1px solid rgba(255,255,255,.12)' }}
      >
        <AdaAvatar size={40} speaking={busy} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-tight">{copy.name}</p>
          <p className="text-[11.5px] leading-tight" style={{ color: 'var(--lp-orange-400)' }}>
            {copy.role}
          </p>
        </div>
        {voiceEnabled ? (
          <button
            onClick={() => { setSound(s => !s); if (sound) stopAudio(); }}
            aria-label={sound ? copy.soundOff : copy.soundOn}
            aria-pressed={sound}
            className="rounded-full p-2"
            style={{ background: 'rgba(255,255,255,.1)', color: sound ? 'var(--lp-orange-400)' : '#fff' }}
          >
            {sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        ) : null}
        <button
          onClick={() => setOpen(false)}
          aria-label={copy.close}
          className="rounded-full p-2"
          style={{ background: 'rgba(255,255,255,.1)', color: '#fff' }}
        >
          <X size={15} />
        </button>
      </header>

      {/* Transcript */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        <div
          className="me-auto max-w-[88%] rounded-2xl rounded-es-md px-3.5 py-3 text-[13.5px] leading-relaxed"
          style={{ background: 'rgba(255,255,255,.08)' }}
        >
          {copy.intro}
        </div>

        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-3 text-[13.5px] leading-relaxed ${
              m.role === 'user' ? 'ms-auto rounded-ee-md' : 'me-auto rounded-es-md'
            }`}
            style={
              m.role === 'user'
                ? { background: 'linear-gradient(135deg, var(--lp-orange-500), var(--lp-orange-700))' }
                : { background: 'rgba(255,255,255,.08)' }
            }
          >
            {m.content}
          </div>
        ))}

        {busy ? (
          <div
            className="me-auto rounded-2xl rounded-es-md px-3.5 py-3"
            style={{ background: 'rgba(255,255,255,.08)' }}
          >
            <Loader2 size={15} className="animate-spin" style={{ color: 'var(--lp-orange-400)' }} />
          </div>
        ) : null}

        {messages.length === 0 && !busy ? (
          <div className="space-y-1.5 pt-1">
            {copy.prompts.map(p => (
              <button
                key={p}
                onClick={() => ask(p)}
                className="block w-full rounded-xl px-3 py-2 text-start text-[12.5px]"
                style={{
                  background: 'rgba(255,255,255,.05)',
                  border: '1px solid rgba(255,255,255,.12)',
                  color: 'rgba(255,255,255,.9)',
                }}
              >
                {p}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {error ? (
        <p
          className="mx-4 mb-2 rounded-xl px-3 py-2 text-[12.5px]"
          style={{ background: 'rgba(249,115,22,.16)', color: 'var(--lp-orange-400)' }}
        >
          {error}
        </p>
      ) : null}

      {/* Composer */}
      <form
        onSubmit={e => { e.preventDefault(); void ask(input); }}
        className="flex gap-2 px-3 pb-2 pt-2"
        style={{ borderTop: '1px solid rgba(255,255,255,.12)' }}
      >
        <input
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          disabled={busy}
          placeholder={copy.placeholder}
          aria-label={copy.placeholder}
          maxLength={1200}
          className="min-w-0 flex-1 rounded-full px-4 py-2.5 text-[13.5px]"
          style={{
            background: 'rgba(255,255,255,.08)',
            border: '1px solid rgba(255,255,255,.16)',
            color: '#fff',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label={copy.send}
          className="shrink-0 rounded-full p-2.5"
          style={{
            background: input.trim() && !busy
              ? 'linear-gradient(135deg, var(--lp-orange-500), var(--lp-orange-700))'
              : 'rgba(255,255,255,.1)',
            color: '#fff',
          }}
        >
          <Send size={16} />
        </button>
      </form>

      <p className="px-4 pb-3 text-[10.5px] leading-snug" style={{ color: 'rgba(255,255,255,.55)' }}>
        {copy.disclosure}
      </p>
    </div>
  );
}
