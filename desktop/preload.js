// Runs in an isolated world before SchoolID's own scripts.
//
// Nothing from Node or Electron is exposed to the page. The only thing handed
// over is a flag, so the web app can tell it is running inside the desktop
// shell (useful for hiding "install our app" prompts). If the desktop app ever
// needs a real native capability — printing a class of ID cards to a card
// printer, say — add a narrow, named channel here rather than widening this.

const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('schoolidDesktop', {
  isDesktop: true,
  platform: process.platform,
  version: process.env.npm_package_version ?? null,
});
