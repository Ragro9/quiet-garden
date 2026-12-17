// Shared helpers: open the game in a fresh browser context and drive it like a child would.
const { chromium } = require('playwright');
const path = require('path');

const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let browser;

async function getBrowser() {
  if (!browser) browser = await chromium.launch();
  return browser;
}
async function closeBrowser() {
  if (browser) await browser.close();
  browser = null;
}

// Opens the game. `state` seeds saved progress; `fast` shrinks every delay to 5 ms.
// Tests turn the Next button off unless `state.wait` is given, so rounds move on by themselves.
async function open({ state = {}, fast = true, viewport = { width: 900, height: 900 }, theme, reducedMotion } = {}) {
  const b = await getBrowser();
  const ctx = await b.newContext({ viewport, reducedMotion: reducedMotion ? 'reduce' : 'no-preference' });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); // tests run offline
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(fast => { if (fast) window.__QG_FAST = 1; }, fast);
  await page.goto(URL);
  // seed saved progress once, then reload so the game starts from it; later reloads keep what the game saved
  await page.evaluate(s => { localStorage.clear(); if (s) localStorage.setItem('quiet-garden-v1', JSON.stringify(s)); }, 'wait' in state ? state : { wait: false, ...state });
  await page.reload();
  // the Claude viewer sets the theme on the root element after load
  if (theme) await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
  await page.waitForSelector('#acts .act');
  return { page, ctx, errors };
}

const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('quiet-garden-v1') || '{}'));

// Clicks an enabled answer that is not the right one. Returns false if none is left.
const clickWrong = page => page.evaluate(() => {
  const w = [...document.querySelectorAll('#stage .opt:not(.gone):not([disabled]), #stage .basket:not(.gone):not([disabled])')]
    .find(b => b !== QG.target);
  if (!w) return false;
  w.click();
  return true;
});

// Plays one activity to the win screen. missesPerQuestion wrong taps come before each right one.
async function play(page, id, { missesPerQuestion = 0 } = {}) {
  await page.click(`[data-a=${id}]`);
  for (let i = 0; i < 400; i++) {
    if (await page.$('#win')) return;
    if (await page.$('#goNext:not([disabled])')) { await page.click('#goNext'); continue; }
    const st = await page.evaluate(() => {
      const t = QG.target;
      return { ready: !!(t && t.isConnected && !t.disabled), rmiss: QG.rmiss };
    });
    if (st.ready) {
      if (st.rmiss < missesPerQuestion && (await clickWrong(page))) { /* missed on purpose */ }
      else await page.evaluate(() => QG.target.click());
    }
    await page.waitForTimeout(10);
  }
  throw new Error(`${id} did not reach the win screen`);
}

// Width of content wider than the viewport (0 = no sideways scroll).
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

module.exports = { open, closeBrowser, saved, play, clickWrong, overflow, ACTS: ['feel', 'sort', 'route', 'pat', 'kind', 'look', 'body', 'listen', 'echo', 'beats', 'voice', 'breathe', 'story'] };
