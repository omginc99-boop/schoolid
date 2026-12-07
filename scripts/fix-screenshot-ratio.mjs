// Google Play phone screenshots must have an aspect ratio no more extreme
// than 2:1. The captured mobile-viewport screenshots came in at 364x788
// (ratio 2.165), just over the limit, so pad left/right with the site's own
// dark background colour (no cropping of real content) to reach exactly 2:1.
import sharp from "sharp";
import fs from "fs";
import path from "path";

const outDir = "C:\\dev\\schoolid\\scripts\\source-assets\\play-screenshots";
fs.mkdirSync(outDir, { recursive: true });

const BG = "#0b1020";

const files = [
  ["home", "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361738856-0we04q.jpg"],
  ["modules", "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361747419-5mw67y.jpg"],
  ["roles", "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361747420-hho76e.jpg"],
  ["ai", "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361753350-l7qw8k.jpg"],
  ["identity", "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361753350-903067.jpg"],
];

for (const [name, f] of files) {
  const m = await sharp(f).metadata();
  const targetWidth = Math.ceil(m.height / 2);
  const padEach = Math.ceil((targetWidth - m.width) / 2);
  const out = path.join(outDir, `${name}.png`);
  await sharp(f)
    .extend({ left: padEach, right: padEach, background: BG })
    .png()
    .toFile(out);
  const check = await sharp(out).metadata();
  console.log(name, check.width, "x", check.height, "ratio", (check.height / check.width).toFixed(3), "->", out);
}
