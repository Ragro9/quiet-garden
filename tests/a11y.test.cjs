// Accessibility checks with axe-core on every screen, in light and dark themes.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser, ACTS } = require('./helpers.cjs');

after(closeBrowser);

async function axe(page) {
  await page.addScriptTag({ path: require.resolve('axe-core') });
  const r = await page.evaluate(() => axe.run(document, { resultTypes: ['violations'] }));
  return r.violations.filter(v => ['serious', 'critical'].includes(v.impact))
    .map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
}

for (const theme of ['light', 'dark']) {
  test(`no serious accessibility problems (${theme})`, async () => {
    // reduced motion so contrast is measured on the settled screen, not mid-fade
    const { page, ctx } = await open({ theme, state: { lock: '3' }, reducedMotion: true });
    await page.click('#feelrow [data-f=sad]');
    assert.deepEqual(await axe(page), [], 'home');
    for (const id of ACTS) {
      await page.click(`[data-a=${id}]`);
      if (id === 'breathe') await page.click('#bgo');
      assert.deepEqual(await axe(page), [], id);
      if (id === 'story') { await page.click('#stage .story'); assert.deepEqual(await axe(page), [], 'story player'); }
      await page.click('#home-btn');
    }
    await page.click('#openSet');
    assert.deepEqual(await axe(page), [], 'settings');
    await ctx.close();
  });
}

test('every button has a name and is at least 44px tall', async () => {
  const { page, ctx } = await open({ state: { lock: '3' } });
  for (const id of [null, ...ACTS]) {
    if (id) await page.click(`[data-a=${id}]`);
    const bad = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent)
      .filter(b => !(b.getAttribute('aria-label') || b.textContent.trim()) || b.getBoundingClientRect().height < 44)
      .map(b => b.outerHTML.slice(0, 80)));
    assert.deepEqual(bad, [], id || 'home');
    if (id) await page.click('#home-btn');
  }
  await ctx.close();
});
