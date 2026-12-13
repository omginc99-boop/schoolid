// SchoolID splash / loading screen.
//
// Shown by app/[locale]/loading.tsx while a route is genuinely still
// rendering on the server, so it appears exactly as long as there is real
// work happening and no longer. The progress bar is deliberately an
// indeterminate sweep rather than a percentage: we do not know how far along
// a server render is, and a bar that invents a number is a lie told to the
// one person who cannot check it.
//
// Keep it cheap: no client JavaScript at all. Everything here is CSS, so the
// splash costs nothing to start and, critically, nothing to stop -- Next
// swaps it for the real route the instant the server render resolves. The
// animation never holds startup back, because nothing waits on it.
import { availableScenes } from '@/lib/splash-scenes';

/** Seconds for one full pass through every scene. */
const CYCLE = 21;

/**
 * Crossfade keyframes sized to the number of scenes. Each layer holds for its
 * own slice of the cycle and overlaps the next by FADE, so there is always
 * exactly one scene at full opacity and never a gap showing the backdrop.
 *
 * A single scene gets no cycling at all -- it just sits there, slowly pushing
 * in, because there is nothing to cut to.
 */
function sceneKeyframes(count: number): string {
  if (count <= 1) {
    return `@keyframes sid-scene-cycle{0%{opacity:1;transform:scale(1.02)}
      100%{opacity:1;transform:scale(1.12)}}`;
  }
  const seg = 100 / count;
  const FADE = Math.min(5, seg / 4);
  const inAt = FADE.toFixed(2);
  const holdTo = (seg - FADE).toFixed(2);
  const outAt = (seg + FADE).toFixed(2);
  return `@keyframes sid-scene-cycle{
    0%{opacity:0;transform:scale(1.02)}
    ${inAt}%{opacity:1}
    ${holdTo}%{opacity:1}
    ${outAt}%{opacity:0;transform:scale(1.13)}
    100%{opacity:0;transform:scale(1.02)}}`;
}

export default function SplashScreen({
  message = 'Preparing your school',
}: { message?: string }) {
  const scenes = availableScenes();

  // Which scene leads. Picked on the server, per request, so a cold launch
  // opens on a different photograph each time. Expressed as a negative
  // animation delay, which starts the shared crossfade cycle part-way
  // through -- no JavaScript, and nothing to re-run on the client.
  //
  // Caveat worth knowing: on a STATICALLY prerendered route this is chosen
  // once at build time and then fixed. It varies per launch on dynamic
  // routes -- which includes /dashboard, the installed app's start_url, so
  // the case the randomisation exists for behaves correctly.
  const lead = scenes.length ? Math.floor(Math.random() * scenes.length) : 0;

  return (
    <div
      className={`sid-splash${scenes.length ? ' sid-splash--photo' : ''}`}
      role="status"
      aria-live="polite"
    >
      <style>{CSS}</style>

      {scenes.length ? (
        <div className="sid-scenes" aria-hidden="true">
          {/* The cycle has to be built from the scene COUNT, not hard-coded.
              Fixed keyframes tuned for three scenes leave a dead gap showing
              nothing when there are two. */}
          <style>{sceneKeyframes(scenes.length)}</style>
          {scenes.map((src, i) => (
            <span
              key={src}
              className="sid-scene"
              style={{
                backgroundImage: `url(${src})`,
                // Stagger each layer across the cycle, then rotate the whole
                // sequence so the lead scene is the one chosen above.
                animationDelay:
                  `-${(((i - lead + scenes.length) % scenes.length) * (CYCLE / scenes.length)).toFixed(2)}s`,
                animationDuration: `${CYCLE}s`,
              }}
            />
          ))}
          <span className="sid-scene-wash" />
        </div>
      ) : null}

      {/* Aurora field. Four blobs, long offset cycles, so the colour never
          repeats in a way the eye can latch on to. Also the backdrop in its
          own right until the photography is supplied. */}
      <div className={`sid-aurora${scenes.length ? ' sid-aurora-behind' : ''}`} aria-hidden="true">
        <span className="sid-blob sid-blob-1" />
        <span className="sid-blob sid-blob-2" />
        <span className="sid-blob sid-blob-3" />
        <span className="sid-blob sid-blob-4" />
      </div>

      {/* Starfield, grid and vignette. The vignette is what keeps the aurora
          reading as glow against deep space rather than a flat wash. */}
      <div className="sid-stars" aria-hidden="true" />
      <div className="sid-grid" aria-hidden="true" />
      <div className="sid-vignette" aria-hidden="true" />

      <div className="sid-stage">
        <div className="sid-mark" aria-hidden="true">
          <span className="sid-ring sid-ring-a" />
          <span className="sid-ring sid-ring-b" />
          <svg viewBox="0 0 48 48" className="sid-glyph" fill="none">
            <rect x="12" y="21" width="24" height="16" rx="3" fill="#fff" opacity=".95" />
            <rect x="15.5" y="25" width="7" height="7" rx="1.5" fill="#4f46e5" opacity=".9" />
            <rect x="25" y="26" width="8.5" height="2" rx="1" fill="#4f46e5" opacity=".6" />
            <rect x="25" y="30" width="6" height="2" rx="1" fill="#4f46e5" opacity=".4" />
            <path d="M24 8 L38 14 L24 20 L10 14 Z" fill="#fbbf24" />
            <path d="M33 16.2 V21 a1.2 1.2 0 0 1 -2.4 0 v-3.8 Z" fill="#fbbf24" opacity=".9" />
          </svg>
        </div>

        <p className="sid-wordmark">
          School<span>ID</span>
        </p>
        <p className="sid-tagline">One Identity. Every Journey.</p>

        <div className="sid-bar" aria-hidden="true"><span /></div>
        <p className="sid-message">{message}</p>
      </div>

      <p className="sid-foot">Powered by Agodi Technologies</p>
      <span className="sid-sr">Loading</span>
    </div>
  );
}

const CSS = `
.sid-splash{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;
  align-items:center;justify-content:center;overflow:hidden;background:#06071a;
  font-family:var(--font-geist-sans),system-ui,-apple-system,"Segoe UI",sans-serif}

/* Photographic scenes. Each layer crossfades and drifts in slowly; the wash
   is what makes white text safe over any photograph, and carries the
   purple-to-black grade. */
.sid-scenes{position:absolute;inset:0;overflow:hidden}
.sid-scene{position:absolute;inset:0;background-size:cover;background-position:center;
  opacity:0;will-change:opacity,transform;
  animation-name:sid-scene-cycle;animation-timing-function:ease-in-out;
  animation-iteration-count:infinite}
/* The keyframes themselves are emitted per render by sceneKeyframes(), since
   their timings depend on how many scenes are bundled. */

/* Bottom-weighted grade: light enough over the faces to keep the photograph
   doing its job, deep enough under the lockup that white type is readable on
   any frame of the sequence. */
.sid-scene-wash{position:absolute;inset:0;
  background:
    linear-gradient(180deg,rgba(10,4,28,.62) 0%,rgba(10,4,28,.18) 22%,
      rgba(8,3,22,.30) 48%,rgba(6,3,18,.82) 72%,rgba(3,2,10,.97) 100%),
    radial-gradient(ellipse 80% 42% at 50% 86%,rgba(124,58,237,.42),transparent 70%)}

/* With photography behind it the aurora becomes a tint, not the backdrop,
   and the starfield and grid come off entirely -- they read as decoration
   over an illustration and as dirt over a photograph. */
.sid-aurora-behind{opacity:.28;mix-blend-mode:screen}
.sid-splash--photo .sid-stars,.sid-splash--photo .sid-grid,
.sid-splash--photo .sid-vignette{display:none}

/* Photo mode drops the lockup into the lower third. Both supplied scenes put
   faces at the vertical centre, which is where a centred lockup would sit --
   so the people would be covered by the wordmark. Weighting the type to the
   bottom keeps the photograph legible and reads more like a film title. */
.sid-splash--photo{justify-content:flex-end}
.sid-splash--photo .sid-stage{padding-bottom:clamp(76px,14vh,132px)}
.sid-splash--photo .sid-mark{width:76px;height:76px;margin-bottom:18px}
.sid-splash--photo .sid-glyph{width:76px;height:76px;border-radius:20px}
.sid-splash--photo .sid-ring-a{inset:-11px}
.sid-splash--photo .sid-ring-b{inset:-20px}
.sid-splash--photo .sid-wordmark{font-size:33px}
.sid-splash--photo .sid-tagline{color:#e4e2ff;text-shadow:0 1px 14px rgba(0,0,0,.65)}
.sid-splash--photo .sid-bar{margin-top:26px}
.sid-splash--photo .sid-message{color:#b9bce4}

.sid-aurora{position:absolute;inset:-22%;filter:blur(82px);opacity:.92}
.sid-blob{position:absolute;width:50%;aspect-ratio:1;border-radius:50%;mix-blend-mode:screen}
.sid-blob-1{background:#4f46e5;top:2%;left:-2%;animation:sid-drift-1 19s ease-in-out infinite}
.sid-blob-2{background:#c026d3;top:26%;left:48%;animation:sid-drift-2 23s ease-in-out infinite}
/* Amber is the accent, not a wall: smaller, pushed into the lower-left
   corner, so it glows past the edge instead of flooding the screen. */
.sid-blob-3{background:#f59e0b;top:66%;left:-6%;width:34%;opacity:.85;
  animation:sid-drift-3 27s ease-in-out infinite}
.sid-blob-4{background:#06b6d4;top:8%;left:62%;animation:sid-drift-4 31s ease-in-out infinite}

@keyframes sid-drift-1{0%,100%{transform:translate3d(0,0,0) scale(1)}
  50%{transform:translate3d(18%,14%,0) scale(1.18)}}
@keyframes sid-drift-2{0%,100%{transform:translate3d(0,0,0) scale(1.08)}
  50%{transform:translate3d(-20%,10%,0) scale(.9)}}
@keyframes sid-drift-3{0%,100%{transform:translate3d(0,0,0) scale(.95)}
  50%{transform:translate3d(14%,-16%,0) scale(1.22)}}
@keyframes sid-drift-4{0%,100%{transform:translate3d(0,0,0) scale(1)}
  50%{transform:translate3d(-12%,18%,0) scale(1.1)}}

.sid-stars{position:absolute;inset:0;opacity:.5;
  background-image:
    radial-gradient(1.4px 1.4px at 18% 22%,#fff,transparent),
    radial-gradient(1.2px 1.2px at 72% 14%,#cfe3ff,transparent),
    radial-gradient(1.6px 1.6px at 41% 68%,#fff,transparent),
    radial-gradient(1.1px 1.1px at 86% 54%,#ffe9bd,transparent),
    radial-gradient(1.3px 1.3px at 9% 61%,#e8d9ff,transparent),
    radial-gradient(1.1px 1.1px at 61% 86%,#fff,transparent),
    radial-gradient(1.5px 1.5px at 31% 8%,#bfe9ff,transparent),
    radial-gradient(1.2px 1.2px at 92% 81%,#fff,transparent);
  animation:sid-twinkle 6s ease-in-out infinite}
@keyframes sid-twinkle{0%,100%{opacity:.5}50%{opacity:.22}}

.sid-vignette{position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(ellipse 86% 70% at 50% 46%,transparent 0%,
    rgba(4,5,20,.18) 64%,rgba(4,5,20,.62) 100%)}

.sid-grid{position:absolute;inset:0;opacity:.22;
  background-image:linear-gradient(rgba(255,255,255,.5) 1px,transparent 1px),
    linear-gradient(90deg,rgba(255,255,255,.5) 1px,transparent 1px);
  background-size:46px 46px;
  mask-image:radial-gradient(circle at 50% 46%,transparent 30%,#000 78%);
  -webkit-mask-image:radial-gradient(circle at 50% 46%,transparent 30%,#000 78%)}

.sid-stage{position:relative;display:flex;flex-direction:column;align-items:center;
  padding:0 28px;text-align:center}

.sid-mark{position:relative;width:104px;height:104px;display:grid;place-items:center;
  margin-bottom:26px}
.sid-ring{position:absolute;border-radius:50%;border:1.5px solid transparent}
.sid-ring-a{inset:-14px;border-top-color:#a855f7;border-right-color:#4f46e5;
  animation:sid-spin 3.4s linear infinite}
.sid-ring-b{inset:-26px;border-bottom-color:#fbbf24;border-left-color:#06b6d4;opacity:.75;
  animation:sid-spin 5.6s linear infinite reverse}
@keyframes sid-spin{to{transform:rotate(360deg)}}

.sid-glyph{width:104px;height:104px;border-radius:26px;padding:0;
  background:linear-gradient(145deg,#4f46e5,#7c3aed 55%,#a855f7);
  box-shadow:0 0 0 1px rgba(255,255,255,.14),0 18px 50px -12px rgba(124,58,237,.9),
    0 0 90px -20px rgba(168,85,247,.8);
  animation:sid-breathe 4.2s ease-in-out infinite}
@keyframes sid-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}

.sid-wordmark{margin:0;font-size:38px;line-height:1;font-weight:700;letter-spacing:-.025em;
  color:#fff}
.sid-wordmark span{background:linear-gradient(92deg,#fbbf24,#f59e0b);
  -webkit-background-clip:text;background-clip:text;color:transparent}

.sid-tagline{margin:12px 0 0;font-size:15px;letter-spacing:.01em;color:#c7cbf0}

.sid-bar{margin-top:34px;width:min(248px,62vw);height:4px;border-radius:999px;
  background:rgba(255,255,255,.12);overflow:hidden}
.sid-bar span{display:block;width:42%;height:100%;border-radius:999px;
  background:linear-gradient(90deg,#4f46e5,#a855f7 45%,#fbbf24);
  box-shadow:0 0 18px rgba(168,85,247,.85);
  animation:sid-sweep 1.5s cubic-bezier(.45,.05,.3,1) infinite}
@keyframes sid-sweep{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}

.sid-message{margin:16px 0 0;font-size:13.5px;color:#9aa1cf}
.sid-foot{position:absolute;bottom:26px;margin:0;font-size:11.5px;letter-spacing:.06em;
  text-transform:uppercase;color:#6a72a6}
.sid-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);
  white-space:nowrap}

@media (prefers-reduced-motion:reduce){
  .sid-blob,.sid-ring,.sid-glyph,.sid-bar span,.sid-stars{animation:none}
  .sid-bar span{width:100%;transform:none}
  /* Hold the lead scene still rather than crossfading and zooming. */
  .sid-scene{animation:none;opacity:0}
  .sid-scene:first-of-type{opacity:1}
}
`;
