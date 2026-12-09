# public/

Files here are served at the site root by Vite (e.g. `public/favicon.png` → `/favicon.png`).

## Hero video

The homepage hero plays a video in its yellow frame (see `src/app/sections/Hero.tsx`,
`HERO_SOURCES_DESKTOP` / `HERO_SOURCES_MOBILE`). It ships as four files in `media/`:

| File | Used for |
|---|---|
| `hero-1920.av1.mp4` | desktop spotlight — AV1, picked by browsers that can decode it |
| `hero-1920.h264.mp4` | desktop fallback — H.264 |
| `hero-960.av1.mp4` | mobile/tablet frame — AV1 |
| `hero-960.h264.mp4` | mobile/tablet fallback — H.264 |

Bandwidth matters here: every homepage visit can download one of these, and the site's
Vercel plan bills data transfer. Keep them small.

**`media/` is served with a one-year immutable cache** (`vercel.json`), so never overwrite
a file in place — export a new name (e.g. `hero-v2-1920.av1.mp4`) and update `Hero.tsx`.

Re-encoding from a master export (muted, video only, `+faststart` so it streams):

```bash
ffmpeg -i master.mp4 -an -c:v libsvtav1 -preset 6 -crf 46 -g 240 -pix_fmt yuv420p -movflags +faststart hero-1920.av1.mp4
ffmpeg -i master.mp4 -an -c:v libx264 -preset slower -crf 31 -pix_fmt yuv420p -profile:v high -movflags +faststart hero-1920.h264.mp4
ffmpeg -i master.mp4 -an -vf scale=960:-2:flags=lanczos -c:v libsvtav1 -preset 6 -crf 44 -g 240 -pix_fmt yuv420p -movflags +faststart hero-960.av1.mp4
ffmpeg -i master.mp4 -an -vf scale=960:-2:flags=lanczos -c:v libx264 -preset slow -crf 30 -pix_fmt yuv420p -profile:v high -movflags +faststart hero-960.h264.mp4
```

The `codecs` strings in `Hero.tsx` match these encodes (AV1 Main L4.0 / L3.0, H.264
High L5.0 / L3.1); update them if the resolution changes.
