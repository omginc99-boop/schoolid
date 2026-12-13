// Background scenes for the app startup screen.
//
// Drop files into public/images/splash/ using the `file` names below and the
// splash switches from its aurora backdrop to the photographic sequence on
// the next build. No code change needed -- same pattern as lib/media.ts.
//
// Required shape: portrait, edge-to-edge, at least 1290x2796 so it is sharp
// on a 6.7" iPhone. No text, no logos, no UI baked into the photograph --
// the splash draws the lockup, tagline and loading indicator itself, and a
// second wordmark burnt into the image would collide with it.
import fs from 'fs';
import path from 'path';

export interface SplashScene {
  file: string;
  /** What the photograph should show, for whoever sources or shoots it. */
  brief: string;
}

export const SPLASH_SCENES: SplashScene[] = [
  {
    file: 'scene-beginning',
    brief: 'The Beginning - young pupils arriving at a modern school gate, morning light',
  },
  {
    file: 'scene-journey',
    brief: 'The Journey - a teacher and pupils learning together around a tablet',
  },
  {
    file: 'scene-future',
    brief: 'The Future - university graduates celebrating in cap and gown',
  },
];

const DIR = path.join(process.cwd(), 'public', 'images', 'splash');
const EXTS = ['.avif', '.webp', '.jpg', '.png'];

/**
 * Returns the scenes that actually exist on disk, in order. Empty until the
 * photography is supplied, and the splash falls back to its aurora backdrop
 * rather than rendering empty frames or stretched placeholders.
 */
export function availableScenes(): string[] {
  let entries: string[];
  try {
    entries = fs.readdirSync(DIR);
  } catch {
    return [];
  }
  const found: string[] = [];
  for (const scene of SPLASH_SCENES) {
    for (const ext of EXTS) {
      if (entries.includes(scene.file + ext)) {
        found.push(`/images/splash/${scene.file}${ext}`);
        break;
      }
    }
  }
  return found;
}
