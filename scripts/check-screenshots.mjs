import sharp from "sharp";
import fs from "fs";

const files = [
  "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361738856-0we04q.jpg",
  "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361747419-5mw67y.jpg",
  "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361747420-hho76e.jpg",
  "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361753350-l7qw8k.jpg",
  "C:\\Users\\groga\\.claude\\projects\\C--Users-groga-OneDrive\\fee8a353-b505-40c5-bb14-d0662925f525\\tool-results\\mcp-Claude_Browser-blob-1794361753350-903067.jpg",
];

for (const f of files) {
  if (!fs.existsSync(f)) { console.log("MISSING", f); continue; }
  const m = await sharp(f).metadata();
  console.log(f.split("\\").pop(), m.width, m.height, (m.height / m.width).toFixed(3));
}
