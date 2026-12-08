# SchoolID desktop app

A native desktop shell around the live SchoolID web app at
**https://schools-id.com**.

It does **not** bundle its own copy of the site. The window loads the deployed
app, so every Vercel deploy reaches desktop users immediately and a bug fix
never needs a new installer. This is the same approach as the Android wrapper.

SchoolID is an online product — attendance, marks, fees and identity all live
in Postgres — so there is nothing meaningful to run offline. When there is no
connection the app shows `offline.html` with a Retry button instead of a
browser error page.

## Run it from source

```powershell
cd C:\dev\schoolid\desktop
npm install
npm start
```

To point it at your local Next.js dev server instead of production:

```powershell
npm run start:local     # expects http://localhost:3027
```

Or set any URL:

```powershell
$env:SCHOOLID_URL="https://schoolid-mu.vercel.app"; npm start
```

## Build installers

| Command | Output in `dist/` | Where it can be built |
|---|---|---|
| `npm run dist:win` | `SchoolID Setup <ver>.exe` (installer) and `SchoolID-<ver>-portable.exe` | Windows |
| `npm run dist:mac` | `SchoolID-<ver>-universal.dmg` | **macOS only** — Apple's tooling will not run on Windows |
| `npm run dist:linux` | `.AppImage` and `.deb` | Linux (or WSL) |
| `npm run pack` | Unpacked folder, no installer — fastest way to smoke-test a build | any |

### Code signing

Unsigned builds work, but Windows SmartScreen shows "Windows protected your
PC" the first time a school runs the installer, and macOS refuses to open the
app at all without notarisation.

- **Windows** — needs an OV or EV code-signing certificate. Set
  `CSC_LINK` (path or base64 of the `.pfx`) and `CSC_KEY_PASSWORD`.
- **macOS** — needs the Apple Developer "Developer ID Application" certificate
  for Agodi Technologies (Pty) Ltd, plus notarisation. Set `CSC_LINK`,
  `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and
  `APPLE_TEAM_ID`.

Never commit a certificate or any of those values.

## Security posture

The renderer is locked down deliberately:

- `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true` — page
  scripts cannot reach Node or the filesystem.
- `preload.js` exposes one read-only flag, `window.schoolidDesktop`, and
  nothing else. Add narrow named channels there if a real native capability is
  ever needed; do not widen it.
- Main-frame navigation is confined to `schools-id.com` (plus localhost for
  development). Every other link is handed to the user's real browser, so the
  app can never become an unmarked browser window.
- `will-attach-webview` is blocked.
- Camera, microphone and location permission requests are denied. ID photo
  capture is a phone job.

## Updating

There is no auto-updater, by design: the app's content updates itself on every
web deploy, so an installer only needs replacing when `main.js` itself changes.
If auto-update is wanted later, `electron-updater` with a GitHub Releases feed
is the usual route and needs code signing to be in place first.
