// Animations: gentle motion runs normally and stops completely when asked.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser, play } = require('./helpers.cjs');

after(closeBrowser);

const moving = page => page.evaluate(() => [...document.querySelectorAll('#garden *, #stage *')]
  .filter(e => getComputedStyle(e).animationName !== 'none').length);

test('the garden moves gently: flowers sway, clouds drift, butterflies fly, Pip bobs', async () => {
  const { page, ctx } = await open({ state: { stars: { feel: 2 } } });
  for (const sel of ['#garden .sway', '#garden .drift', '#garden .fly', '#garden .bob', '#garden .eyes']) {
    assert.notEqual(await page.$eval(sel, e => getComputedStyle(e).animationName), 'none', sel);
  }
  // nothing loops faster than every 0.8 seconds
  const fastest = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#garden *')]
    .map(e => getComputedStyle(e)).filter(c => c.animationName !== 'none' && c.animationIterationCount === 'infinite')
    .map(c => parseFloat(c.animationDuration))));
  assert.ok(fastest >= 0.8, `fastest loop is ${fastest}s`);
  await ctx.close();
});

test('a newly won flower grows in the garden', async () => {
  const { page, ctx } = await open({ state: { rounds: 3 } });
  await play(page, 'pat');
  assert.equal(await page.locator('#win .grow').count(), 1);
  await page.click('#toG');
  assert.equal(await page.locator('#garden .plot[data-p=pat] .grow').count(), 1);
  await page.reload();
  await page.waitForSelector('#acts .act');
  assert.equal(await page.locator('#garden .grow').count(), 0, 'only right after winning');
  await ctx.close();
});

test('Turn off movement stops every animation, including in stories', async () => {
  const { page, ctx } = await open({ state: { still: true, stars: { feel: 1 } } });
  assert.equal(await moving(page), 0, 'garden');
  await page.click('[data-a=story]');
  await page.click('[data-s=turns]');
  assert.equal(await moving(page), 0, 'story');
  await ctx.close();
});

test('the device setting to reduce motion is respected', async () => {
  const { page, ctx } = await open({ reducedMotion: true, state: { stars: { feel: 1 } } });
  assert.equal(await moving(page), 0, 'garden');
  await page.click('[data-a=story]');
  await page.click('[data-s=loud]');
  assert.equal(await moving(page), 0, 'story');
  await ctx.close();
});
