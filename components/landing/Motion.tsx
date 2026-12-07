'use client';

// Scroll choreography for the landing page. Everything here degrades to
// "just show the content" when the browser reports prefers-reduced-motion,
// or when IntersectionObserver isn't available.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// Runs before paint in the browser, no-ops during server rendering.
const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Fades and lifts its children into place the first time they're scrolled to.
 *
 * Renders VISIBLE by default — so the server-rendered HTML is readable to
 * crawlers and to anyone whose JavaScript is slow or blocked. Only content
 * that starts below the fold is hidden (before first paint, so there's no
 * flash) and then animated in.
 */
export function Reveal({
  children, delay = 0, className = '', as: Tag = 'div',
}: {
  children: ReactNode;
  /** Stagger in milliseconds, for sequencing a row of cards. */
  delay?: number;
  className?: string;
  as?: 'div' | 'section' | 'li' | 'article';
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [hidden, setHidden] = useState(false);

  useIsomorphicLayoutEffect(() => {
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return;
    const el = ref.current;
    if (!el) return;

    // Already on screen at load? Leave it alone — never hide the hero.
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.9) return;

    setHidden(true);
    const io = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting) {
          setHidden(false);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.06 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      // @ts-expect-error — one ref across a small union of tags
      ref={ref}
      className={className}
      style={{
        opacity: hidden ? 0 : 1,
        transform: hidden ? 'translateY(22px)' : 'none',
        transition: `opacity 700ms cubic-bezier(.22,.8,.3,1) ${delay}ms, transform 700ms cubic-bezier(.22,.8,.3,1) ${delay}ms`,
        willChange: hidden ? 'opacity, transform' : undefined,
      }}
    >
      {children}
    </Tag>
  );
}

/**
 * Drifts its children as the page scrolls. `speed` is how far it moves
 * relative to the scroll — 0.12 is subtle, 0.3 is pronounced.
 */
export function Parallax({
  children, speed = 0.12, className = '',
}: { children: ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = ref.current;
    if (!el) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const viewport = window.innerHeight || 1;
      // -1 (below the fold) → 1 (above it)
      const progress = (rect.top + rect.height / 2 - viewport / 2) / viewport;
      setOffset(progress * speed * -100);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [speed]);

  return (
    <div ref={ref} className={className} style={{ transform: `translate3d(0, ${offset}px, 0)` }}>
      {children}
    </div>
  );
}

/** Counts up to a number when scrolled into view. Pure presentation of a real figure. */
export function CountUp({
  to, suffix = '', duration = 1400, className = '',
}: { to: number; suffix?: string; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (started) return;
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setValue(to);
      setStarted(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(entries => {
      if (!entries[0]?.isIntersecting) return;
      io.disconnect();
      setStarted(true);
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        // ease-out cubic
        setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [to, duration, started]);

  return <span ref={ref} className={className}>{value}{suffix}</span>;
}
