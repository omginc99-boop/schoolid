// Resizes real browser captures of schools-id.com (taken at viewport ratios
// matching Apple's required output ratios almost exactly) up to the exact
// pixel dimensions App Store Connect requires for each device category.
import sharp from "sharp";
import path from "path";

const outDir = "C:\\dev\\schoolid\\scripts\\source-assets\\ios-screenshots";

const TOOL_RESULTS = "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results";

const iphone = {
  width: 1179,
  height: 2556,
  files: [
    ["01-home", "mcp-Claude_Browser-blob-1794373600078-i7nkxc.jpg"],
    ["02-roles", "mcp-Claude_Browser-blob-1794373608414-yrwidq.jpg"],
    ["03-modules", "mcp-Claude_Browser-blob-1794373611107-y2uj3h.jpg"],
    ["04-ai", "mcp-Claude_Browser-blob-1794373613890-31bfkf.jpg"],
  ],
};

const ipad = {
  width: 2048,
  height: 2732,
  files: [
    ["01-home", "mcp-Claude_Browser-blob-1794373629475-zc0hkg.jpg"],
    ["02-modules", "mcp-Claude_Browser-blob-1794373632011-5nwasr.jpg"],
    ["03-identity", "mcp-Claude_Browser-blob-1794373635303-60wbev.jpg"],
  ],
};

async function run(category, dirName) {
  const dir = path.join(outDir, dirName);
  for (const [name, file] of category.files) {
    const src = path.join(TOOL_RESULTS, file);
    const out = path.join(dir, `${name}.png`);
    await sharp(src)
      .resize(category.width, category.height, { fit: "fill" })
      .png()
      .toFile(out);
    const m = await sharp(out).metadata();
    console.log(dirName, name, m.width, "x", m.height, "->", out);
  }
}

import fs from "fs";
fs.mkdirSync(path.join(outDir, "iphone"), { recursive: true });
fs.mkdirSync(path.join(outDir, "ipad"), { recursive: true });

await run(iphone, "iphone");
await run(ipad, "ipad");
