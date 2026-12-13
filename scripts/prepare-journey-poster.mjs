// Prepares the "One Identity. Every Journey." campaign poster for the
// landing page.
//
//   node scripts/prepare-journey-poster.mjs "C:/path/poster.png"
//
// The supplied artwork is a SPLASH screen: it ends with a progress bar and
// the caption "Preparing your digital school experience...". That is right
// for an app launching and wrong for a web page, where a progress bar reads
// as something still loading. So the bottom strip is cropped away and the
// rest -- lockup, tagline, the group shot and the three journey panels --
// is kept intact.
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const source = (process.argv[2] ?? '').replace(/^"|"$/g, '');
if (!source || !fs.existsSync(source)) {
  console.error('Usage: node scripts/prepare-journey-poster.mjs <source image>');
  process.exit(1);
}

const outDir = path.join(process.cwd(), 'public', 'images');
fs.mkdirSync(outDir, { recursive: true });

const img = sharp(source);
const { width, height } = await img.metadata();
console.log(`source: ${width}x${height}`);

// The progress bar sits at roughly 87% of the height and the caption runs to
// the bottom edge. Cutting at 85% removes both and still leaves breathing
// room under the third journey panel.
const keep = Math.round(height * 0.868);

const cropped = await sharp(source)
  .extract({ left: 0, top: 0, width, height: keep })
  .toBuffer();

const base = path.join(outDir, 'brand-journey');
const MAX_W = 1400;

await sharp(cropped).resize({ width: Math.min(width, MAX_W), withoutEnlargement: true })
  .avif({ quality: 62 }).toFile(`${base}.avif`);
await sharp(cropped).resize({ width: Math.min(width, MAX_W), withoutEnlargement: true })
  .webp({ quality: 82 }).toFile(`${base}.webp`);

for (const ext of ['avif', 'webp']) {
  const f = `${base}.${ext}`;
  const m = await sharp(f).metadata();
  console.log(`${path.basename(f)}  ${m.width}x${m.height}  ${(fs.statSync(f).size / 1024).toFixed(0)} KB`);
}
console.log(`ratio: ${(Math.min(width, MAX_W) / (keep * Math.min(width, MAX_W) / width)).toFixed(3)}`);
