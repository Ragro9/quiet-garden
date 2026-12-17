# Quiet Garden

A calm learning game for young autistic children. Nine short activities practise
feelings, sorting, daily routines, patterns, kind words, following someone's gaze
(Look and find), noticing body signals (My body), following spoken instructions
(Listen and do) and breathing, and Story time plays nine short animated social stories. Each finished activity grows a flower in the
child's garden.

Play it at https://quiet-garden-two.vercel.app

- No timers, no losing, no buzzers. A wrong choice fades, and after two tries the right one glows.
- Three levels per activity that adjust to the child, or can be locked by a grown-up.
- Feelings check-in, progress view, read-aloud, soft sounds and a no-movement setting.
- Story time: animated stories about plans changing, the doctor, loud noises, taking turns,
  making a friend, getting a haircut, losing a game, trying a new food and asking for help, with captions, narration and Play, Pause, Back and Next. They never start on their own.
- An original anime-style cast (Sam, Mia, Leo, Zoe, Gran, Kai and Biscuit the dog) with
  small reaction marks for feelings.
- Gentle animation (swaying flowers, drifting clouds, butterflies, a growing flower when one is won).
  Turn off movement, or the device's reduce-motion setting, stops all of it.
- Two languages, English and Albanian (Shqip): the button on the home screen or the Language
  setting switches every word, including the stories. Read-aloud uses an Albanian voice when the
  device has one. The Albanian text was written for this game and is worth a check by a native
  speaker before use with children.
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

They cover: finishing every activity and story at every level, wrong answers and hints,
adaptive levels and level locks, each activity's level rules, the feelings check-in,
settings that survive a reload, corrupt saved data, keyboard play, layouts at 360px
and 700px, the dark theme, reduced motion, and accessibility (axe, button names,
44px touch targets), every part of every story, story playback controls, and that all
animation stops when movement is turned off. GitHub Actions runs them on every push.

The page exposes `window.QG` (the current right answer and state) for the tests;
setting `window.__QG_FAST = 1` before load shrinks every delay to 5 ms.

## Deploy

It is a static site: Vercel serves `index.html` as is, with the headers in `vercel.json`.
