// Generates the Google Play feature graphic (1024x500) from the same brand
// gradient and trimmed icon master used for the app icon set, so the Play
// Store listing visually matches the app itself.
import sharp from "sharp";
import { readFileSync } from "fs";
import path from "path";

const root = path.resolve(import.meta.dirname, "..");
const iconPath = path.join(root, "scripts", "source-assets", "schoolid-icon-trimmed-master.png");
const outPath = path.join(root, "scripts", "source-assets", "schoolid-feature-graphic.png");

const W = 1024, H = 500;
const iconSize = 260;
const iconX = 92;
const iconY = (H - iconSize) / 2;

async function main() {
  const iconBuf = await sharp(readFileSync(iconPath)).resize(iconSize, iconSize).png().toBuffer();
  const iconB64 = iconBuf.toString("base64");

  const svg = `
  <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#0b1020"/>
        <stop offset="100%" stop-color="#161b3a"/>
      </linearGradient>
      <linearGradient id="accent" x1="0" y1="0" x2="${W}" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#818cf8"/>
        <stop offset="100%" stop-color="#4f46e5"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <circle cx="960" cy="60" r="220" fill="#4f46e5" opacity="0.12"/>
    <circle cx="120" cy="480" r="180" fill="#818cf8" opacity="0.10"/>
    <image x="${iconX}" y="${iconY}" width="${iconSize}" height="${iconSize}" href="data:image/png;base64,${iconB64}"/>
    <text x="400" y="215" font-family="Arial, sans-serif" font-size="88" font-weight="700" fill="#ffffff">School<tspan fill="url(#accent)">ID</tspan></text>
    <text x="400" y="268" font-family="Arial, sans-serif" font-size="30" font-weight="400" fill="#b7bdd6">The Digital Operating System for Education</text>
    <text x="400" y="315" font-family="Arial, sans-serif" font-size="22" font-weight="400" fill="#8389a8">
      <tspan x="400" dy="0">Student records, learning, fees, verified</tspan>
      <tspan x="400" dy="30">identity, AI and communication — unified</tspan>
    </text>
  </svg>`;

  await sharp(Buffer.from(svg)).png().toFile(outPath);
  console.log("wrote", outPath);
}

main();
