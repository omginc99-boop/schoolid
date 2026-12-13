'use client';

// Animated previews of real SchoolID screens. Every figure and label here
// mirrors what the product actually does — the attendance register, the AI
// tutor, the principal's overview, the digital ID. Nothing is invented.
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Check, Clock, UserX, ShieldCheck, QrCode, TrendingUp, Users,
  ClipboardCheck, Wallet,
} from 'lucide-react';

function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setInView(true); return; }
    const io = new IntersectionObserver(e => {
      if (e[0]?.isIntersecting) { setInView(true); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, inView };
}

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="lp-frame rounded-2xl overflow-hidden" style={{ background: '#fff' }}>
      <div
        className="flex items-center gap-2 px-4 py-2.5"
        style={{ background: '#F6F5FB', borderBottom: '1px solid #E8E6F2' }}
      >
        <span className="flex gap-1.5" aria-hidden>
          {['#FF5F57', '#FEBC2E', '#28C840'].map(c => (
            <span key={c} className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />
          ))}
        </span>
        <span className="text-[11px] font-semibold ml-1" style={{ color: '#6B6785' }}>{title}</span>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

/* ---------------- Attendance register ---------------- */

const REGISTER = [
  { name: 'Chidera Okafor', status: 'present' },
  { name: 'Amina Bello', status: 'present' },
  { name: 'Tunde Adeyemi', status: 'late' },
  { name: 'Zainab Lawal', status: 'present' },
  { name: 'Emeka Nwachukwu', status: 'absent' },
] as const;

const STATUS_ICON = { present: Check, late: Clock, absent: UserX } as const;
const STATUS_COLOR = {
  present: { color: '#0E9F6E', bg: '#E6F6F0' },
  late: { color: '#C2410C', bg: '#FFF1E6' },
  absent: { color: '#DC2626', bg: '#FDECEC' },
} as const;

export function AttendancePreview() {
  const t = useTranslations('landing.dashboardPreview');
  const { ref, inView } = useInView<HTMLDivElement>();
  const [marked, setMarked] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setMarked(REGISTER.length);
      return;
    }
    const t = setInterval(() => {
      setMarked(m => (m >= REGISTER.length ? m : m + 1));
    }, 420);
    return () => clearInterval(t);
  }, [inView]);

  const statusLabel = { present: t('present'), late: t('late'), absent: t('absent') };

  return (
    <div ref={ref}>
      <Frame title={t('attendanceFrameTitle')}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[12px] font-semibold" style={{ color: '#1A0B2E' }}>
            {t('todaysRegister')}
          </p>
          <span
            className="text-[10px] font-bold px-2 py-1 rounded-full"
            style={{ background: '#F0ECFF', color: '#5B21B6' }}
          >
            {marked}/{REGISTER.length} {t('marked')}
          </span>
        </div>
        <ul className="space-y-1.5">
          {REGISTER.map((s, i) => {
            const done = i < marked;
            const sc = STATUS_COLOR[s.status];
            const Icon = STATUS_ICON[s.status];
            return (
              <li
                key={s.name}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg"
                style={{
                  background: done ? sc.bg : '#F7F6FB',
                  transition: 'background 400ms ease, opacity 400ms ease',
                  opacity: done ? 1 : 0.55,
                }}
              >
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0"
                  style={{ background: '#EDE9FE', color: '#5B21B6' }}
                >
                  {s.name.split(' ').map(w => w[0]).join('')}
                </span>
                <span className="text-[11.5px] font-medium flex-1 truncate" style={{ color: '#1A0B2E' }}>
                  {s.name}
                </span>
                {done ? (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{ color: sc.color, background: '#fff' }}
                  >
                    <Icon size={10} /> {statusLabel[s.status]}
                  </span>
                ) : (
                  <span className="text-[10px]" style={{ color: '#A9A4C0' }}>—</span>
                )}
              </li>
            );
          })}
        </ul>
      </Frame>
    </div>
  );
}

/* ---------------- AI tutor ---------------- */

const CHAT_FROM = ['student', 'ai', 'student', 'ai'] as const;

export function AiTutorPreview() {
  const t = useTranslations('landing.dashboardPreview');
  const CHAT = (t.raw('chat') as string[]).map((text, i) => ({ from: CHAT_FROM[i], text }));
  const { ref, inView } = useInView<HTMLDivElement>();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(CHAT.length);
      return;
    }
    const t = setInterval(() => setShown(s => (s >= CHAT.length ? s : s + 1)), 900);
    return () => clearInterval(t);
  }, [inView]);

  return (
    <div ref={ref}>
      <Frame title={t('aiFrameTitle')}>
        <div className="space-y-2 min-h-[16rem]">
          {CHAT.slice(0, shown).map((m, i) => (
            <div
              key={i}
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-[11.5px] leading-relaxed whitespace-pre-line ${
                m.from === 'student' ? 'ml-auto rounded-br-sm' : 'mr-auto rounded-bl-sm'
              }`}
              style={{
                background: m.from === 'student' ? '#5B21B6' : '#F3F1FA',
                color: m.from === 'student' ? '#fff' : '#1A0B2E',
                animation: 'lpPop 420ms cubic-bezier(.22,.9,.3,1) both',
              }}
            >
              {m.text}
            </div>
          ))}
          {shown < CHAT.length ? (
            <div
              className="mr-auto rounded-2xl rounded-bl-sm px-3 py-2.5 inline-flex gap-1"
              style={{ background: '#F3F1FA' }}
              aria-label={t('aiTyping')}
            >
              {[0, 1, 2].map(d => (
                <span
                  key={d}
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: '#9A93BE', animation: `lpBlink 1s ${d * 0.15}s infinite` }}
                />
              ))}
            </div>
          ) : null}
        </div>
      </Frame>
    </div>
  );
}

/* ---------------- Principal overview ---------------- */

export function PrincipalPreview() {
  const t = useTranslations('landing.dashboardPreview');
  const { ref, inView } = useInView<HTMLDivElement>();
  const bars = [62, 74, 69, 83, 78, 91, 88];

  return (
    <div ref={ref}>
      <Frame title={t('principalFrameTitle')}>
        <div className="grid grid-cols-3 gap-2 mb-3">
          {[
            { icon: Users, label: t('students'), value: '412' },
            { icon: ClipboardCheck, label: t('attendance'), value: '91%' },
            { icon: Wallet, label: t('collected'), value: '78%' },
          ].map(s => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="rounded-xl px-2.5 py-2" style={{ background: '#F7F6FB' }}>
                <Icon size={13} style={{ color: '#F97316' }} />
                <p className="text-[15px] font-bold mt-1" style={{ color: '#1A0B2E' }}>{s.value}</p>
                <p className="text-[9.5px]" style={{ color: '#6B6785' }}>{s.label}</p>
              </div>
            );
          })}
        </div>
        <div className="flex items-end gap-1.5 h-24 px-1">
          {bars.map((h, i) => (
            <div key={i} className="flex-1 rounded-t-md" style={{
              height: inView ? `${h}%` : '4%',
              background: i === bars.length - 1
                ? 'linear-gradient(180deg,#F97316,#EA580C)'
                : 'linear-gradient(180deg,#8B5CF6,#5B21B6)',
              transition: `height 900ms cubic-bezier(.22,.8,.3,1) ${i * 70}ms`,
            }} />
          ))}
        </div>
        <p className="text-[10px] mt-2 flex items-center gap-1" style={{ color: '#0E9F6E' }}>
          <TrendingUp size={11} /> {t('attendanceTrendUp')}
        </p>
      </Frame>
    </div>
  );
}

/* ---------------- Digital identity card ---------------- */

export function IdentityPreview() {
  const t = useTranslations('landing.dashboardPreview');
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <div ref={ref}>
      <div
        className="lp-frame rounded-2xl overflow-hidden"
        style={{
          background: '#fff',
          transform: inView ? 'perspective(900px) rotateY(0deg)' : 'perspective(900px) rotateY(-12deg)',
          transition: 'transform 900ms cubic-bezier(.22,.8,.3,1)',
        }}
      >
        <div
          className="px-4 py-3 flex items-center gap-2.5"
          style={{ background: 'linear-gradient(120deg,#2E1065,#5B21B6 60%,#F97316 180%)' }}
        >
          <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'rgba(255,255,255,.18)' }}>
            <ShieldCheck size={14} color="#fff" />
          </span>
          <div className="text-white leading-tight">
            <p className="text-[12px] font-bold">{t('demoAcademy')}</p>
            <p className="text-[9px] text-white/70 tracking-wider">{t('studentIdCard')}</p>
          </div>
        </div>
        <div className="p-4 flex gap-3 items-center">
          <div
            className="w-14 h-16 rounded-lg flex items-center justify-center text-lg font-bold shrink-0"
            style={{ background: '#EDE9FE', color: '#5B21B6' }}
          >CO</div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold" style={{ color: '#1A0B2E' }}>Chidera Okafor</p>
            <p className="text-[10.5px]" style={{ color: '#6B6785' }}>{t('studentOfClass')}</p>
            <p className="text-[11px] font-mono font-semibold mt-1" style={{ color: '#1A0B2E' }}>SID-DEM-00013</p>
            <span
              className="inline-flex items-center gap-1 text-[9.5px] font-bold px-2 py-0.5 rounded-full mt-1.5"
              style={{ background: '#FFF1E6', color: '#C2410C' }}
            >
              <ShieldCheck size={9} /> {t('verified')}
            </span>
          </div>
          <div
            className="p-1.5 rounded-lg shrink-0"
            style={{ background: '#fff', border: '1px solid #E8E6F2' }}
          >
            <QrCode size={40} color="#1A0B2E" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Parent view ---------------- */

export function ParentPreview() {
  const t = useTranslations('landing.dashboardPreview');
  const { ref, inView } = useInView<HTMLDivElement>();
  const children = [
    { name: 'Chidera Okafor', cls: 'JSS 1A', att: 94, due: '₦0' },
    { name: 'Ifeanyi Eze', cls: 'JSS 2A', att: 81, due: '₦45,000' },
  ];
  return (
    <div ref={ref}>
      <Frame title={t('parentFrameTitle')}>
        <p className="text-[12px] font-semibold mb-2.5" style={{ color: '#1A0B2E' }}>{t('yourChildren')}</p>
        <div className="space-y-2">
          {children.map((c, i) => (
            <div key={c.name} className="rounded-xl p-3" style={{ background: '#F7F6FB' }}>
              <div className="flex items-center gap-2.5">
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold"
                  style={{ background: '#EDE9FE', color: '#5B21B6' }}
                >{c.name.split(' ').map(w => w[0]).join('')}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11.5px] font-semibold truncate" style={{ color: '#1A0B2E' }}>{c.name}</p>
                  <p className="text-[9.5px]" style={{ color: '#6B6785' }}>{c.cls}</p>
                </div>
                <span className="text-[10px] font-bold" style={{ color: c.due === '₦0' ? '#0E9F6E' : '#C2410C' }}>
                  {c.due === '₦0' ? t('feesClear') : `${c.due} ${t('due')}`}
                </span>
              </div>
              <div className="mt-2 h-1.5 rounded-full overflow-hidden" style={{ background: '#E6E3F2' }}>
                <div style={{
                  width: inView ? `${c.att}%` : '0%',
                  height: '100%',
                  borderRadius: 999,
                  background: c.att >= 90 ? '#0E9F6E' : '#F97316',
                  transition: `width 1000ms cubic-bezier(.22,.8,.3,1) ${i * 150}ms`,
                }} />
              </div>
              <p className="text-[9.5px] mt-1" style={{ color: '#6B6785' }}>{c.att}% {t('attendanceThisTerm')}</p>
            </div>
          ))}
        </div>
      </Frame>
    </div>
  );
}
