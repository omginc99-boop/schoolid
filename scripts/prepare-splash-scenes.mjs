// Prepares startup-screen backgrounds.
//
//   node scripts/prepare-splash-scenes.mjs beginning="C:/path/a.png" journey="C:/path/b.png"
//
// Keys: beginning | journey | future.
//
// Each image is cropped to phone portrait and written as AVIF + WebP into
// public/images/splash/. Height is preserved and width is cropped from the
// centre, because the sources are 2:3 or 9:16 and a phone is roughly 9:19.5 --
// so trimming the sides keeps faces at the height the layout expects, where
// cropping vertically would not.
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

// 6.7" iPhone at full resolution. Everything smaller than this is visibly
// soft edge to edge on the device the splash is designed for.
const W = 1290;
const H = 2796;

const NAMES = {
  beginning: 'scene-beginning',
  journey: 'scene-journey',
  future: 'scene-future',
};

const outDir = path.join(process.cwd(), 'public', 'images', 'splash');
fs.mkdirSync(outDir, { recursive: true });

const args = process.argv.slice(2);
if (!args.length) {
  console.error('Usage: node scripts/prepare-splash-scenes.mjs <key>=<source> [...]');
  console.error('Keys: ' + Object.keys(NAMES).join(' | '));
  process.exit(1);
}

for (const arg of args) {
  const eq = arg.indexOf('=');
  if (eq < 0) { console.warn(`skipping "${arg}" -- expected key=source`); continue; }
  const key = arg.slice(0, eq).trim();
  const source = arg.slice(eq + 1).trim().replace(/^"|"$/g, '');

  const name = NAMES[key];
  if (!name) { console.warn(`skipping "${key}" -- not one of ${Object.keys(NAMES).join(', ')}`); continue; }
  if (!fs.existsSync(source)) { console.warn(`skipping "${key}" -- no file at ${source}`); continue; }

  const meta = await sharp(source).metadata();
  const upscale = H / meta.height;

  const base = path.join(outDir, name);
  const pipeline = () => sharp(source).resize(W, H, { fit: 'cover', position: 'centre', kernel: 'lanczos3' });

  await pipeline().avif({ quality: 58 }).toFile(`${base}.avif`);
  await pipeline().webp({ quality: 80 }).toFile(`${base}.webp`);

  const kbA = (fs.statSync(`${base}.avif`).size / 1024).toFixed(0);
  const kbW = (fs.statSync(`${base}.webp`).size / 1024).toFixed(0);
  const keptW = Math.round(meta.height * (W / H));
  const trimmed = Math.max(0, Math.round((1 - keptW / meta.width) * 100));

  console.log(
    `${name}: ${meta.width}x${meta.height} -> ${W}x${H}` +
    `  upscale ${upscale.toFixed(2)}x  sides trimmed ${trimmed}%` +
    `  avif ${kbA}KB  webp ${kbW}KB`,
  );
  if (upscale > 1.6) {
    console.log(`  note: upscaled ${upscale.toFixed(2)}x from the source. Fine under the`);
    console.log('        splash grade, but a larger original would be sharper.');
  }
}
