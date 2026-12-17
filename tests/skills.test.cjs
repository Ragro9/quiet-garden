// The three skill games added later: Look and find, My body, Listen and do.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser, play, clickWrong } = require('./helpers.cjs');

after(closeBrowser);

const begin = async (id, level) => {
  const o = await open({ state: { lock: String(level), wait: true } });
  await o.page.click(`[data-a=${id}]`);
  return o;
};

test('look and find: level 1 points, level 3 uses the eyes alone and asks what they want', async () => {
  let { page, ctx } = await begin('look', 1);
  assert.equal(await page.locator('#stage .opts .opt').count(), 2);
  assert.match(await page.textContent('#htxt'), /pointing and looking/);
  await ctx.close();
  ({ page, ctx } = await begin('look', 3));
  assert.equal(await page.locator('#stage .opts .opt').count(), 4);
  assert.match(await page.textContent('#stage .q'), /What does (she|he) want\?/);
  await ctx.close();
});

test('look and find: the friend’s eyes point at the right toy', async () => {
  for (const level of [1, 2, 3]) {
    const { page, ctx } = await begin('look', level);
    for (let r = 0; r < 5; r++) {
      const res = await page.evaluate(() => {
        const svg = document.querySelector('#stage .gscene');
        const c = e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; };
        const eyes = [...svg.querySelectorAll('ellipse[rx="7.5"]')], irises = [...svg.querySelectorAll('circle[r="2.3"]')];
        const head = c(eyes[0]).map((v, i) => (v + c(eyes[1])[i]) / 2);
        const gaze = Math.atan2(c(irises[0])[1] - c(eyes[0])[1], c(irises[0])[0] - c(eyes[0])[0]);
        const diff = a => Math.abs(Math.atan2(Math.sin(a - gaze), Math.cos(a - gaze)));
        const best = [...svg.querySelectorAll('[data-k]')].map(g => { const p = c(g.querySelector('circle')); return { k: g.dataset.k, d: diff(Math.atan2(p[1] - head[1], p[0] - head[0])) }; })
          .sort((a, b) => a.d - b.d)[0];
        return { best: best.k, answer: QG.target.textContent.trim().toLowerCase() };
      });
      assert.equal(res.best, res.answer, `level ${level}: the eyes look at the ${res.answer}`);
      await page.evaluate(() => QG.target.click());
      await page.click('#goNext');
    }
    await ctx.close();
  }
});

test('my body: answer count grows with the level and wrong answers explain what they are for', async () => {
  for (const [level, n] of [[1, 2], [2, 3], [3, 4]]) {
    const { page, ctx } = await begin('body', level);
    assert.equal(await page.locator('#stage .opts .opt').count(), n);
    if (level === 1) assert.match(await page.textContent('#htxt'), /\. (I feel|I need|It is|I am) [a-z ]+\.”$/, 'level 1 names the feeling');
    else assert.doesNotMatch(await page.textContent('#htxt'), /I feel (hungry|thirsty|tired|cold|hot)\./);
    assert.ok(await clickWrong(page));
    assert.match(await page.textContent('#htxt'), /That helps when \w+/);
    await ctx.close();
  }
});

test('listen and do: two steps must be done in order, and a later step is not faded', async () => {
  const { page, ctx } = await begin('listen', 2);
  assert.equal(await page.locator('#stage .tile').count(), 6);
  const text = await page.textContent('#htxt');
  const m = text.match(/^Tap the (.+), then tap the (.+)\.$/);
  assert.ok(m, text);
  const second = page.locator(`#stage .tile[aria-label="${m[2][0].toUpperCase() + m[2].slice(1)}"]`);
  await second.click();
  assert.match(await page.textContent('#htxt'), /comes second/);
  assert.equal(await second.evaluate(b => b.classList.contains('gone')), false, 'still there for step two');
  await page.evaluate(() => QG.target.click());
  assert.match(await page.textContent('#htxt'), /Now tap the/);
  await second.click();
  assert.equal(await page.locator('#stage .tile.right').count(), 2);
  assert.deepEqual(await page.$$eval('#stage .tile.right .badge', b => b.map(x => x.textContent).sort()), ['1', '2']);
  await page.waitForSelector('#goNext');
  await ctx.close();
});

test('listen and do: level 1 is one step with four different shapes and a replay button', async () => {
  const { page, ctx } = await begin('listen', 1);
  assert.equal(await page.locator('#stage .tile').count(), 4);
  assert.match(await page.textContent('#htxt'), /^Tap the [a-z]+ [a-z]+\.$/);
  const names = await page.$$eval('#stage .tile', b => b.map(x => x.getAttribute('aria-label').split(' ')[1]));
  assert.equal(new Set(names).size, 4, 'no two tiles share a shape');
  assert.ok(await page.isVisible('#hear'));
  await ctx.close();
});

test('each new game can be played to a flower at every level, with misses', async () => {
  for (const id of ['look', 'body', 'listen']) for (const level of [1, 2, 3]) {
    const { page, ctx, errors } = await open({ state: { lock: String(level) } });
    await play(page, id, { missesPerQuestion: 2 });
    assert.match(await page.textContent('#win'), /You grew a flower/);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});
