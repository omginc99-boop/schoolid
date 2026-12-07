// Converts campaign photography into web-ready WebP + AVIF for the landing
// page, and drops the results into public/images/.
//
//   node scripts/prepare-landing-images.mjs <slot>=<sourceFile> [...]
//
// Example:
//   node scripts/prepare-landing-images.mjs hero="C:/path/shot.png"
//
// Each slot is written at a sensible max width, stripped of metadata and
// saved twice (AVIF first — SceneImage prefers it, WebP as the fallback).
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

// Max width per slot — hero/banner need more pixels than a card.
const WIDTHS = {
  'hero-classroom': 1920,
  'initiative-school': 2000,
  'role-student': 1200,
  'role-teacher': 1200,
  'role-parent': 1200,
  'role-principal': 1200,
  'role-administrator': 1200,
  'identity-card': 1400,
  'security-gate': 1400,
  'ai-learning': 1400,
};

const outDir = path.join(process.cwd(), 'public', 'images');
fs.mkdirSync(outDir, { recursive: true });

const args = process.argv.slice(2);
if (!args.length) {
  console.error('Usage: node scripts/prepare-landing-images.mjs <file>=<source> [...]');
  process.exit(1);
}

let done = 0;
for (const arg of args) {
  const eq = arg.indexOf('=');
  if (eq < 0) { console.warn(`skipping "${arg}" — expected name=source`); continue; }
  const name = arg.slice(0, eq).trim();
  const source = arg.slice(eq + 1).trim().replace(/^"|"$/g, '');

  if (!fs.existsSync(source)) {
    console.error(`MISSING  ${name}: ${source}`);
    continue;
  }

  const width = WIDTHS[name] ?? 1400;
  const base = sharp(source).rotate().resize({ width, withoutEnlargement: true });

  const avifPath = path.join(outDir, `${name}.avif`);
  const webpPath = path.join(outDir, `${name}.webp`);

  await base.clone().avif({ quality: 55, effort: 5 }).toFile(avifPath);
  await base.clone().webp({ quality: 80 }).toFile(webpPath);

  const meta = await sharp(source).metadata();
  const kb = f => Math.round(fs.statSync(f).size / 1024);
  console.log(
    `OK  ${name}  ${meta.width}x${meta.height} -> ${width}px  ` +
    `avif ${kb(avifPath)}KB · webp ${kb(webpPath)}KB`,
  );
  done++;
}

console.log(`\n${done} image${done === 1 ? '' : 's'} written to public/images/`);
