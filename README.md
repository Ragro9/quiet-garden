# Quiet Garden

A calm learning game for young autistic children. Six short activities practise
feelings, sorting, daily routines, patterns, kind words and breathing. Each finished
activity grows a flower in the child's garden.

- No timers, no losing, no buzzers. A wrong choice fades, and after two tries the right one glows.
- Three levels per activity that adjust to the child, or can be locked by a grown-up.
- Feelings check-in, progress view, read-aloud, soft sounds and a no-movement setting.
- Everything is saved only in the browser on the device; nothing is sent to a server.

The whole game is one file, `index.html`, with no build step. Open it in a browser to play.

## Tests

The tests drive the game in a real Chromium browser with Playwright and check
accessibility with axe-core.

```sh
npm ci
npx playwright install chromium   # first time only
npm test
```

They cover: finishing every activity at every level, wrong answers and hints,
adaptive levels and level locks, each activity's level rules, the feelings check-in,
settings that survive a reload, corrupt saved data, keyboard play, layouts at 360px
and 700px, the dark theme, reduced motion, and accessibility (axe, button names,
44px touch targets). GitHub Actions runs them on every push.

The page exposes `window.QG` (the current right answer and state) for the tests;
setting `window.__QG_FAST = 1` before load shrinks every delay to 5 ms.

## Deploy

It is a static site: Vercel serves `index.html` as is, with the headers in `vercel.json`.
