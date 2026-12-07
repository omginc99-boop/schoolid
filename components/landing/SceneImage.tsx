// Renders a landing-page photograph, or — until that photo is supplied — a
// branded scene card naming the shot that belongs there. Server component:
// it checks the filesystem so adding a file to public/images/ is all it takes.
import Image from 'next/image';
import { Camera } from 'lucide-react';
import { MEDIA, resolveMedia, type MediaKey } from '@/lib/media';

const RATIO_CLASS: Record<string, string> = {
  '16/9': 'aspect-[16/9]',
  '21/9': 'aspect-[21/9]',
  '4/3': 'aspect-[4/3]',
  '3/4': 'aspect-[3/4]',
  '1/1': 'aspect-square',
};

export default function SceneImage({
  slot,
  priority = false,
  className = '',
  sizes = '(max-width: 768px) 100vw, 50vw',
  overlay = false,
  fill = false,
}: {
  slot: MediaKey;
  /** Only the hero should set this — everything else lazy-loads. */
  priority?: boolean;
  className?: string;
  sizes?: string;
  /** Darkens the photo so overlaid text stays readable. */
  overlay?: boolean;
  /** Fill the parent instead of holding an aspect ratio (full-bleed backgrounds). */
  fill?: boolean;
}) {
  const meta = MEDIA[slot];
  const src = resolveMedia(slot);
  const ratio = fill ? 'w-full h-full' : (RATIO_CLASS[meta.ratio] ?? 'aspect-[4/3]');

  if (!src) {
    // Placeholder: intentionally designed, and honest about being a slot.
    return (
      <div
        className={`${ratio} ${className} relative overflow-hidden rounded-2xl flex items-center justify-center text-center`}
        style={{
          background:
            'linear-gradient(135deg, var(--lp-purple-900) 0%, var(--lp-purple-700) 55%, var(--lp-orange-700) 140%)',
          border: '1px solid var(--lp-line)',
        }}
      >
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, #fff 0 1px, transparent 1px 14px)',
          }}
        />
        <div className="relative px-6 py-8 max-w-[22rem]">
          <span
            className="inline-flex items-center justify-center w-11 h-11 rounded-full mb-3"
            style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }}
          >
            <Camera size={19} />
          </span>
          <p className="text-[13px] font-semibold text-white/95 leading-snug">{meta.brief}</p>
          <p className="mt-2 text-[11px] font-mono text-white/55 break-all">
            public/images/{meta.file}.webp
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${ratio} ${className} relative overflow-hidden rounded-2xl`}>
      <Image
        src={src}
        alt={meta.alt}
        fill
        priority={priority}
        loading={priority ? undefined : 'lazy'}
        sizes={sizes}
        className="object-cover"
      />
      {overlay ? (
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(26,11,46,0.15) 0%, rgba(26,11,46,0.72) 100%)',
          }}
        />
      ) : null}
    </div>
  );
}
