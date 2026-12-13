# SchoolID splash scene prompts

Three photographic backgrounds for the app startup screen. Generate each one,
then drop the files into `public/images/splash/` using these exact names:

| Scene | Filename | Status |
|---|---|---|
| The Beginning | `scene-beginning` | **in** (1024x1536 source, upscaled 1.82x) |
| The Journey | `scene-journey` | **in** (941x1672 source, upscaled 1.67x) |
| The Future | `scene-future` | missing - graduates |

Run them through the resizer rather than copying files in by hand:

    node scripts/prepare-splash-scenes.mjs future="C:/path/graduates.png"

It crops to 1290x2796 and writes AVIF + WebP. The splash picks up whatever
exists and sizes its crossfade to that count, so two scenes cycle correctly
and one simply holds. With none it renders its aurora backdrop instead.

## Requirements that are not negotiable

- **Portrait, at least 1290x2796.** That is a 6.7" iPhone at full resolution.
  Anything smaller is visibly soft edge-to-edge.
- **No text, no logos, no UI anywhere in the image.** The splash draws the
  SchoolID lockup, the tagline and the loading indicator itself. A wordmark
  burnt into the photograph collides with the real one.
- **Keep the central vertical band simple.** Faces and action belong in the
  upper-middle third. The 48-72% height range is where the logo, wordmark and
  tagline sit, so it wants sky, soft bokeh or blurred architecture - not a
  face.
- **One visual set.** Same uniforms, same campus, same dusk palette across all
  three, so the crossfade reads as one place over time rather than three
  unrelated stock photos.

## Shared style block

Prepend this to each scene prompt.

> Cinematic photograph, vertical portrait orientation, edge-to-edge
> full-bleed. Modern African school campus at dusk, deep purple and violet
> sky, warm golden interior lights glowing from glass buildings, palm trees.
> Students wear deep purple blazers with white shirts and orange-and-purple
> striped ties. Shallow depth of field, soft bokeh, warm rim lighting, high
> dynamic range, photorealistic, 85mm lens. Diverse group of students of many
> ethnicities. Composition note: keep the central vertical band of the frame
> visually simple - sky, soft bokeh or blurred architecture - with faces and
> action in the upper-middle third.

## 1. The Beginning

> Young primary school pupils aged 7-10 arriving at a modern school entrance
> in early morning light, backpacks on, walking and smiling together towards
> the camera, parents blurred in the background, wide welcoming glass
> entrance behind them.

## 2. The Journey

> A teacher in a purple blazer leaning in beside four secondary school
> students gathered around a tablet on an outdoor campus table, all absorbed
> in the screen, warm light from the device on their faces, modern school
> building softly blurred behind.

## 3. The Future

> University graduates in purple and black caps and gowns with gold sashes
> celebrating outside a modern campus building, caps thrown in the air,
> confetti, joyful expressions, golden hour light against a purple dusk sky.

## Negative prompt

> text, words, letters, typography, logo, watermark, signature, captions,
> user interface, buttons, progress bar, posters, signage, banners, frames,
> borders, collage, split screen, grid layout

## Tool settings

| Tool | Setting |
|---|---|
| Midjourney | `--ar 9:16 --style raw` |
| GPT Image / DALL-E | portrait, 1024x1536 |
| Ideogram / Leonardo | tallest portrait preset |

Most of these top out near 1536px tall, so upscale to at least 2796 before
dropping the files in.
