// The three sound games: Echo bells, Count the beats, Loud and quiet.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser, play } = require('./helpers.cjs');

after(closeBrowser);

const begin = async (id, level, extra = {}) => {
  const o = await open({ state: { lock: String(level), wait: true, ...extra } });
  await o.page.click(`[data-a=${id}]`);
  return o;
};
// waits until the tune or beats have finished and the answers can be pressed
const listen = async page => {
  await page.click('#listen');
  await page.waitForFunction(() => !document.getElementById('listen').disabled);
};

test('echo bells: the bells wait for the tune, and the tune grows with the level', async () => {
  for (const [level, bells, notes] of [[1, 3, 2], [2, 4, 3], [3, 4, 4]]) {
    const { page, ctx } = await begin('echo', level);
    assert.equal(await page.locator('#stage .bellb').count(), bells);
    assert.equal(await page.locator('#stage .bellb:not([disabled])').count(), 0, 'bells are off before the tune');
    await listen(page);
    assert.equal(await page.locator('#stage .bellb:not([disabled])').count(), bells);
    assert.match(await page.textContent('#listen'), /Hear it again/);
    let n = 0;
    while (!(await page.$('#goNext'))) { await page.evaluate(() => QG.target.click()); n++; }
    assert.equal(n, notes);
    await ctx.close();
  }
});

test('echo bells: a wrong bell is not faded, and the right order is needed', async () => {
  const { page, ctx } = await begin('echo', 2);
  await listen(page);
  const wrong = await page.evaluate(() => [...document.querySelectorAll('#stage .bellb')].findIndex(b => b !== QG.target));
  await page.click(`#stage .bellb[data-i="${wrong}"]`);
  assert.match(await page.textContent('#htxt'), /Not that one/);
  assert.equal(await page.locator('#stage .bellb.gone').count(), 0, 'every bell stays, it may be needed later');
  assert.equal(await page.locator('#stage .bellb[disabled]').count(), 0);
  await page.evaluate(() => QG.target.click());
  assert.match(await page.textContent('#htxt'), /^Yes! 2 more\.$/);
  await ctx.close();
});

test('count the beats: answers wait for the first listen; level 1 shows a tally; level 3 mixes in a bell', async () => {
  let { page, ctx } = await begin('beats', 1);
  assert.equal(await page.locator('#stage .opts .opt:not([disabled])').count(), 0);
  await listen(page);
  const beats = await page.locator('#tally i').count();
  assert.ok(beats >= 1 && beats <= 3);
  await page.click(`#stage .opts .opt:has-text("${beats}")`);
  assert.match(await page.textContent('#htxt'), /The drum played/);
  await ctx.close();
  ({ page, ctx } = await begin('beats', 3));
  assert.ok(await page.isVisible('#bellv'));
  assert.equal(await page.locator('#tally').count(), 0);
  assert.match(await page.textContent('#htxt'), /Count only the drum/);
  await ctx.close();
});

test('loud and quiet: level 1 loud or quiet, level 2 high or low, level 3 a voice for a place', async () => {
  let { page, ctx } = await begin('voice', 1);
  assert.deepEqual(await page.$$eval('#stage .opts .opt', b => b.map(x => x.textContent.trim())), ['Loud', 'Quiet']);
  await listen(page);
  assert.equal(await page.locator('#stage .opts .opt:not([disabled])').count(), 2);
  await ctx.close();
  ({ page, ctx } = await begin('voice', 2));
  assert.deepEqual(await page.$$eval('#stage .opts .opt', b => b.map(x => x.textContent.trim())), ['High, like a bird', 'Low, like a bear']);
  await ctx.close();
  ({ page, ctx } = await begin('voice', 3));
  assert.match(await page.textContent('#stage .q'), /Which voice fits\?/);
  assert.equal(await page.locator('#stage .opts .opt').count(), 3);
  await ctx.close();
});

test('each sound game can be played to a flower at every level, with misses, in both languages', async () => {
  for (const lang of ['en', 'sq']) for (const id of ['echo', 'beats', 'voice']) for (const level of [1, 2, 3]) {
    const { page, ctx, errors } = await open({ state: { lock: String(level), lang } });
    await play(page, id, { missesPerQuestion: 2 });
    assert.match(await page.textContent('#win'), lang === 'en' ? /You grew a flower/ : /lule/);
    assert.deepEqual(errors, []);
    assert.deepEqual(await page.evaluate(() => [...QG.missing]), []);
    await ctx.close();
  }
});

test('the cast has Albanian names in Albanian and English names in English', async () => {
  for (const [lang, name] of [['en', /\bSam\b/], ['sq', /\bArbi\b/]]) {
    const { page, ctx } = await open({ state: { lang }, fast: false });
    await page.click('[data-a=story]');
    await page.click('[data-s=doctor]');
    await page.click('#vPlay');
    await page.click('#vPlay');
    let text = '';
    while (!(await page.$('#win'))) { text += await page.evaluate(() => document.getElementById('stage').innerText); await page.click('#vNext'); }
    assert.match(text, name);
    if (lang === 'sq') assert.doesNotMatch(text, /\b(Sam|Mia|Leo|Zoe|Kai|Biscuit)\b/);
    await ctx.close();
  }
});
