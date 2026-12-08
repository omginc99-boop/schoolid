// SchoolID desktop app.
//
// This is a native shell around the live SchoolID web app. It deliberately
// does NOT bundle its own copy of the site: schools get whatever is deployed
// at schools-id.com, so a Vercel deploy reaches desktop users immediately and
// nobody has to ship an update to fix a bug. Same approach as the Android
// wrapper. The app is inherently online — attendance, marks and fees all live
// in Postgres — so there is nothing useful to run offline.
//
// Security posture: no Node in the renderer, context isolation on, navigation
// confined to SchoolID's own hosts, and every other link handed to the user's
// real browser instead of being opened in a chromeless window.

const { app, BrowserWindow, shell, Menu, dialog, nativeTheme } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_URL = process.env.SCHOOLID_URL || 'https://schools-id.com';
const APP_STORE_URL = 'https://apps.apple.com/za/app/schoolid/id6833261151';
const SUPPORT_EMAIL = 'info@agoditechnologies.com';

// Hosts the window itself is allowed to navigate to. Anything else — a bank's
// payment page, a help article, a mailto: — goes to the system browser.
const ALLOWED_HOSTS = new Set([
  'schools-id.com',
  'www.schools-id.com',
  'localhost',
  '127.0.0.1',
]);

function isInternal(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    return ALLOWED_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Remember where the user put the window and how big they made it.
// ---------------------------------------------------------------------------
const statePath = () => path.join(app.getPath('userData'), 'window-state.json');

function readState() {
  try {
    const s = JSON.parse(fs.readFileSync(statePath(), 'utf8'));
    if (typeof s.width === 'number' && typeof s.height === 'number') return s;
  } catch { /* first run, or the file is unreadable — fall back to defaults */ }
  return { width: 1320, height: 880 };
}

function saveState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const b = win.getNormalBounds ? win.getNormalBounds() : win.getBounds();
    fs.writeFileSync(
      statePath(),
      JSON.stringify({ ...b, maximized: win.isMaximized() }),
    );
  } catch { /* losing the window position is not worth an error dialog */ }
}

let mainWindow = null;

function createWindow() {
  const state = readState();

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 900,
    minHeight: 640,
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0b1020' : '#f7f8fb',
    title: 'SchoolID',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  if (state.maximized) mainWindow.maximize();

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('close', () => saveState(mainWindow));
  mainWindow.on('closed', () => { mainWindow = null; });

  // Target="_blank", window.open, OAuth popups: anything SchoolID's own
  // host asks for stays in the app, everything else opens in the browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternal(url)) return { action: 'allow' };
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Block the main frame being navigated off SchoolID. A compromised or
  // mistyped link cannot turn this window into a generic browser.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isInternal(url)) return;
    event.preventDefault();
    shell.openExternal(url);
  });

  // Offline, DNS failure, or the site is down. -3 is ABORTED, which fires on
  // ordinary in-app navigation and must not be treated as a failure.
  mainWindow.webContents.on('did-fail-load', (_e, errorCode, errorDesc, failedUrl, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    mainWindow.loadFile(path.join(__dirname, 'offline.html'), {
      query: { reason: errorDesc || String(errorCode), url: failedUrl || APP_URL },
    });
  });

  // The desktop app has no business asking for the user's camera, microphone
  // or location — ID photo capture happens on a phone. Deny by default.
  mainWindow.webContents.session.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'clipboard-sanitized-write');
  });

  mainWindow.loadURL(APP_URL);
}

function buildMenu() {
  const isMac = process.platform === 'darwin';

  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Open SchoolID Home',
          accelerator: 'CmdOrCtrl+Shift+H',
          click: () => mainWindow && mainWindow.loadURL(APP_URL),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        {
          label: 'Back',
          accelerator: 'Alt+Left',
          click: () => {
            const nav = mainWindow?.webContents?.navigationHistory;
            if (nav?.canGoBack()) nav.goBack();
            else if (mainWindow?.webContents?.canGoBack?.()) mainWindow.webContents.goBack();
          },
        },
        {
          label: 'Forward',
          accelerator: 'Alt+Right',
          click: () => {
            const nav = mainWindow?.webContents?.navigationHistory;
            if (nav?.canGoForward()) nav.goForward();
            else if (mainWindow?.webContents?.canGoForward?.()) mainWindow.webContents.goForward();
          },
        },
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' },
      ],
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        {
          label: 'SchoolID on the App Store',
          click: () => shell.openExternal(APP_STORE_URL),
        },
        {
          label: 'Visit schools-id.com',
          click: () => shell.openExternal(APP_URL),
        },
        {
          label: 'Email support',
          click: () => shell.openExternal(`mailto:${SUPPORT_EMAIL}`),
        },
        { type: 'separator' },
        {
          label: 'About SchoolID',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About SchoolID',
              message: `SchoolID ${app.getVersion()}`,
              detail:
                'The digital operating system for education.\n\n'
                + 'An Agodi Technologies product.\n'
                + `${APP_URL}\n${SUPPORT_EMAIL}`,
              buttons: ['Close'],
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// One window only: a second launch focuses the window that already exists.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  // Refuse to attach a renderer to anything but SchoolID, belt and braces.
  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-attach-webview', event => event.preventDefault());
  });
}
