// Story time: the animated social stories and their player.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser, saved } = require('./helpers.cjs');

after(closeBrowser);

const STORY_IDS = ['plans', 'doctor', 'loud', 'turns', 'friend', 'haircut', 'lose', 'food', 'lost'];

test('the picker lists nine stories and nothing plays until Play is pressed', async () => {
  const { page, ctx } = await open();
  await page.click('[data-a=story]');
  assert.deepEqual(await page.$$eval('#stage .story', b => b.map(x => x.dataset.s)), STORY_IDS);
  await page.click('[data-s=plans]');
  assert.equal(await page.textContent('#vPlay'), 'Play');
  await page.waitForTimeout(300);
  assert.equal(await page.textContent('#count'), 'Part 1 of 6', 'still on part 1');
  assert.equal(await page.isDisabled('#vPrev'), true);
  await ctx.close();
});

test('every part of every story draws a picture with a caption', async () => {
  const { page, ctx, errors } = await open();
  for (const id of STORY_IDS) {
    await page.click('[data-a=story]');
    await page.click(`[data-s=${id}]`);
    const n = await page.evaluate(() => QG.cur.total);
    assert.ok(n >= 5 && n <= 6, `${id} has ${n} parts`);
    const caps = new Set();
    for (let i = 0; i < n; i++) {
      const cap = (await page.textContent('#vCap')).trim();
      assert.ok(cap.length > 10, `${id} part ${i + 1} caption`);
      assert.equal(await page.getAttribute('#tv svg', 'aria-label'), cap, 'picture is labelled with its caption');
      assert.ok(await page.locator('#tv svg :is(rect,circle,ellipse,path)').count() > 20, `${id} part ${i + 1} has a drawing`);
      caps.add(cap);
      if (i < n - 1) await page.click('#vNext');
    }
    assert.equal(caps.size, n, 'each part says something new');
    assert.equal(await page.textContent('#vNext'), 'The end');
    await page.click('#home-btn');
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Play moves through the parts by itself and stops at the last one', async () => {
  const { page, ctx } = await open();
  await page.click('[data-a=story]');
  await page.click('[data-s=turns]');
  await page.click('#vPlay');
  assert.equal(await page.getAttribute('#vPlay', 'aria-pressed'), 'true');
  await page.waitForFunction(() => document.querySelector('#vPlay').textContent === 'Play');
  assert.equal(await page.textContent('#count'), 'Part 5 of 5');
  assert.equal(await page.locator('#win').count(), 0, 'the story does not jump to the reward by itself');
  // Play again starts from the beginning
  await page.click('#vPlay');
  await page.waitForFunction(() => /Part [1-4] of 5/.test(document.querySelector('#count').textContent) || document.querySelector('#vPlay').textContent === 'Play');
  await ctx.close();
});

test('Pause stops the story, and Back and the arrow keys move between parts', async () => {
  const { page, ctx } = await open({ fast: false });
  await page.click('[data-a=story]');
  await page.click('[data-s=friend]');
  await page.click('#vPlay');
  await page.click('#vPlay');
  assert.equal(await page.textContent('#vPlay'), 'Play');
  await page.waitForTimeout(5200);
  assert.equal(await page.textContent('#count'), 'Part 1 of 5', 'paused story stays put');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.textContent('#count'), 'Part 3 of 5');
  await page.keyboard.press('ArrowLeft');
  await page.click('#vPrev');
  assert.equal(await page.textContent('#count'), 'Part 1 of 5');
  await ctx.close();
});

test('finishing a story grows a flower and records it as watched', async () => {
  const { page, ctx } = await open();
  await page.click('[data-a=story]');
  await page.click('[data-s=doctor]');
  for (let i = 0; i < 6; i++) await page.click('#vNext');
  await page.waitForSelector('#win');
  assert.match(await page.textContent('#win'), /You watched “Going to the doctor”/);
  assert.equal(await page.textContent('#again'), 'Watch another');
  await page.click('#toG');
  const s = await saved(page);
  assert.equal(s.stars.story, 1);
  assert.deepEqual(s.stats.story.seen, { doctor: 1 });
  assert.equal(s.level.story, undefined, 'stories have no levels');
  assert.match(await page.textContent('[data-a=story]'), /1 of 9 watched/);
  assert.match(await page.textContent('[data-prog=story]'), /Watched 1 of 9: Going to the doctor/);
  await ctx.close();
});

test('captions are read out when read-aloud is on', async () => {
  const { page, ctx } = await open({ state: { speak: true } });
  await page.click('[data-a=story]');
  await page.click('[data-s=loud]');
  assert.equal(await page.textContent('#live'), await page.textContent('#vCap'));
  await page.click('#vNext');
  assert.match(await page.textContent('#live'), /cover my ears/);
  await ctx.close();
});

test('leaving a playing story stops it', async () => {
  const { page, ctx, errors } = await open({ fast: false });
  await page.click('[data-a=story]');
  await page.click('[data-s=plans]');
  await page.click('#vPlay');
  await page.click('#home-btn');
  await page.waitForTimeout(5500);
  assert.equal(await page.evaluate(() => document.body.classList.contains('playing')), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});
