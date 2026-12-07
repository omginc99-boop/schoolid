// Photography slots for the landing page.
//
// HOW TO ADD YOUR PHOTOS:
//   Drop a file into  public/images/  using the `file` name below.
//   Any of .jpg .jpeg .png .webp .avif works — the page picks it up on the
//   next build, no code change needed. Run `npm run images` first to convert
//   big camera/campaign JPEGs into web-sized WebP + AVIF.
//
// Until a file exists, the slot renders a branded "scene card" that states
// which photograph belongs there — so the page always looks deliberate
// rather than broken, and nothing claims to be real that isn't.

import fs from 'fs';
import path from 'path';

export interface MediaSlot {
  /** Base filename, without extension, inside public/images/ */
  file: string;
  /** Required: describes the photo for screen readers and SEO. */
  alt: string;
  /** Shown on the placeholder card so you know what to shoot/source. */
  brief: string;
  /** Rough shape, used to reserve layout space and avoid shifting. */
  ratio: '16/9' | '4/3' | '3/4' | '1/1' | '21/9';
}

export const MEDIA = {
  hero: {
    file: 'hero-classroom',
    alt: 'A teacher guiding two pupils through work on a tablet in a bright classroom',
    brief: 'Hero — pupils + teacher, modern classroom, warm light, wide',
    ratio: '16/9',
  },
  initiative: {
    file: 'initiative-school',
    alt: 'A teacher walking across a sunlit school campus with a group of pupils',
    brief: '100 Digital Schools — wide campus or assembly shot',
    ratio: '21/9',
  },
  student: {
    file: 'role-student',
    alt: 'A secondary school pupil smiling while working on a tablet in class',
    brief: 'Student — a pupil using a tablet or phone to study',
    ratio: '16/9',
  },
  teacher: {
    file: 'role-teacher',
    alt: 'A teacher showing work on a tablet to three pupils at their desks',
    brief: 'Teacher — teacher working with pupils around a tablet',
    ratio: '16/9',
  },
  parent: {
    file: 'role-parent',
    alt: 'A mother and her son in school uniform looking at a phone together at home',
    brief: 'Parent — parent and child looking at a phone together',
    ratio: '16/9',
  },
  principal: {
    file: 'role-principal',
    alt: 'A school principal reviewing school performance charts on a laptop in his office',
    brief: 'Principal — school head at a laptop, school visible behind',
    ratio: '16/9',
  },
  administrator: {
    file: 'role-administrator',
    alt: 'A school administrator enrolling students at the front office',
    brief: 'Administrator — front-office staff at a desk with a computer',
    ratio: '16/9',
  },
  identity: {
    file: 'identity-card',
    alt: 'A pupil holding their verified SchoolID card',
    brief: 'Identity — pupil holding an ID card or lanyard, close up',
    ratio: '16/9',
  },
  security: {
    file: 'security-gate',
    alt: 'A security officer scanning a pupil’s QR identity card at the school gate',
    brief: 'Security — gate scan moment, officer with a phone and a pupil',
    ratio: '16/9',
  },
} as const satisfies Record<string, MediaSlot>;

export type MediaKey = keyof typeof MEDIA;

const EXTENSIONS = ['.avif', '.webp', '.jpg', '.jpeg', '.png'] as const;

/**
 * Resolves a slot to a real file in public/images/, newest format first.
 * Returns null when no photo has been supplied yet.
 * Server-side only — the landing page is a server component.
 */
export function resolveMedia(key: MediaKey): string | null {
  const slot = MEDIA[key];
  const dir = path.join(process.cwd(), 'public', 'images');
  for (const ext of EXTENSIONS) {
    if (fs.existsSync(path.join(dir, slot.file + ext))) {
      return `/images/${slot.file}${ext}`;
    }
  }
  return null;
}

/** How many slots are filled — used by the build-time readiness report. */
export function mediaStatus(): { key: MediaKey; filled: boolean; src: string | null }[] {
  return (Object.keys(MEDIA) as MediaKey[]).map(key => {
    const src = resolveMedia(key);
    return { key, filled: Boolean(src), src };
  });
}
