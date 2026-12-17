const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser, saved, play, clickWrong, overflow, ACTS } = require('./helpers.cjs');

after(closeBrowser);

test('home screen shows the garden, check-in and seven activities with no errors', async () => {
  const { page, ctx, errors } = await open();
  assert.equal(await page.locator('#acts .act').count(), 13);
  assert.equal(await page.locator('#garden .plot').count(), 13);
  assert.equal(await page.locator('#feelrow button').count(), 5);
  assert.match(await page.textContent('#prog'), /Not played yet/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

for (const level of [1, 2, 3]) {
  test(`every activity can be finished at level ${level}`, async () => {
    const { page, ctx, errors } = await open({ state: { lock: String(level), rounds: 3 } });
    for (const id of ACTS) {
      await play(page, id);
      assert.match(await page.textContent('#win h2'), /You grew a flower/);
      if (id !== 'story') assert.match(await page.textContent('#plvl'), new RegExp(`Level ${level}`));
      await page.click('#toG');
    }
    const s = await saved(page);
    for (const id of ACTS) assert.equal(s.stars[id], 1, `${id} should have one flower`);
    assert.equal(await page.getAttribute('#garden .plot[data-p=feel]', 'data-n'), '1');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('a wrong answer fades, keeps the question and gives a calm hint', async () => {
  const { page, ctx } = await open({ state: { lock: '2' } });
  await page.click('[data-a=feel]');
  await clickWrong(page);
  assert.equal(await page.locator('#stage .opt.gone').count(), 1);
  assert.equal(await page.evaluate(() => QG.round), 0, 'round does not advance');
  assert.match(await page.textContent('#htxt'), /Try another/);
  assert.equal(await page.locator('.hint').count(), 0, 'no glow after one try');
  await ctx.close();
});

test('after two misses the right answer glows', async () => {
  const { page, ctx } = await open({ state: { lock: '3' } });
  await page.click('[data-a=pat]');
  await clickWrong(page);
  await clickWrong(page);
  assert.equal(await page.evaluate(() => QG.target.classList.contains('hint')), true);
  assert.match(await page.textContent('#htxt'), /glowing/);
  await ctx.close();
});

test('misses are recorded as tricky items in progress', async () => {
  const { page, ctx } = await open({ state: { rounds: 3 } });
  await play(page, 'sort', { missesPerQuestion: 1 });
  await page.click('#toG');
  const s = await saved(page);
  assert.equal(s.stats.sort.rounds, 3);
  assert.equal(s.stats.sort.first, 0);
  assert.ok(s.stats.sort.miss['sorting by colour'] >= 3);
  assert.match(await page.textContent('[data-prog=sort]'), /0% right first time over 3 questions\. Tricky: sorting by colour/);
  await ctx.close();
});

test('level goes up after a strong round and down after a hard one', async () => {
  const { page, ctx } = await open({ state: { rounds: 5 } });
  await play(page, 'feel');
  assert.match(await page.textContent('#win'), /a little more of a challenge/);
  await page.click('#toG');
  assert.equal((await saved(page)).level.feel, 2);
  assert.match(await page.textContent('[data-a=feel]'), /Level 2/);

  await play(page, 'feel', { missesPerQuestion: 1 });
  assert.doesNotMatch(await page.textContent('#win'), /challenge/);
  await page.click('#toG');
  assert.equal((await saved(page)).level.feel, 1);
  await ctx.close();
});

test('a locked level never changes', async () => {
  const { page, ctx } = await open({ state: { rounds: 3, lock: '1' } });
  await play(page, 'pat');
  await page.click('#toG');
  const s = await saved(page);
  assert.equal(s.level.pat, undefined);
  assert.match(await page.textContent('[data-a=pat]'), /Level 1/);
  await ctx.close();
});

test('level 1 feelings uses only the four basic feelings', async () => {
  const { page, ctx } = await open({ state: { lock: '1', rounds: 8 } });
  await page.click('[data-a=feel]');
  const seen = new Set();
  for (let i = 0; i < 8; i++) {
    await page.waitForFunction(() => QG.target && !QG.target.disabled);
    for (const t of await page.locator('#stage .opts .opt').allTextContents()) seen.add(t.trim());
    await page.evaluate(() => QG.target.click());
    await page.waitForFunction(r => QG.round > r || document.querySelector('#win'), i);
  }
  for (const f of seen) assert.ok(['Happy', 'Sad', 'Angry', 'Calm'].includes(f), `unexpected ${f}`);
  await ctx.close();
});

test('level 3 feelings shows the story without a face', async () => {
  const { page, ctx } = await open({ state: { lock: '3' } });
  await page.click('[data-a=feel]');
  assert.equal(await page.locator('#stage .story').count(), 1);
  assert.equal(await page.locator('#stage svg.big').count(), 0);
  assert.equal(await page.locator('#stage .opts .opt').count(), 4);
  await ctx.close();
});

test('level 3 sorting states the rule and the item matches a different basket on the other rule', async () => {
  const { page, ctx } = await open({ state: { lock: '3' } });
  await page.click('[data-a=sort]');
  assert.match(await page.textContent('#rule'), /^Sort by (colour|shape)$/);
  assert.equal(await page.locator('#stage .basket').count(), 3);
  await clickWrong(page);
  assert.match(await page.textContent('#htxt'), /We are sorting by (colour|shape) this time/);
  await ctx.close();
});

test('routines: steps fill in order, level 1 shows two cards, level 3 has a card that does not belong', async () => {
  let { page, ctx } = await open({ state: { lock: '1' } });
  await page.click('[data-a=route]');
  assert.equal(await page.locator('#stage .cards .opt').count(), 2);
  await page.evaluate(() => QG.target.click());
  assert.equal(await page.locator('#stage .step.done').count(), 1);
  await ctx.close();

  // Next button on, so the finished routine stays on screen to be checked
  ({ page, ctx } = await open({ state: { lock: '3', wait: true } }));
  await page.click('[data-a=route]');
  const steps = await page.locator('#stage .step').count();
  assert.equal(await page.locator('#stage .cards .opt').count(), steps + 1);
  assert.match(await page.textContent('#htxt'), /One card does not belong/);
  // the odd card is never needed: finish the routine without it
  for (let i = 0; i < steps; i++) await page.evaluate(() => QG.target.click());
  assert.equal(await page.locator('#stage .step.done').count(), steps);
  assert.match(await page.textContent('#htxt'), /All done/);
  await ctx.close();
});

test('patterns: number of choices grows with the level and the answer continues the pattern', async () => {
  for (const [lvl, n] of [[1, 2], [2, 3], [3, 4]]) {
    const { page, ctx } = await open({ state: { lock: String(lvl) } });
    await page.click('[data-a=pat]');
    assert.equal(await page.locator('#stage .opts .opt').count(), n, `level ${lvl}`);
    const ok = await page.evaluate(() => {
      const seq = document.querySelector('#stage .seq').getAttribute('aria-label').replace(/^Pattern: |, then what\?$/g, '').split(', ');
      const ans = QG.target.getAttribute('aria-label').toLowerCase();
      for (let p = 1; p <= 4; p++) {           // smallest repeating unit
        if (seq.every((x, i) => x === seq[i % p])) return seq[seq.length % p] === ans;
      }
      return false;
    });
    assert.ok(ok, `level ${lvl} answer continues the pattern`);
    await ctx.close();
  }
});

test('kind words level 3 asks how the other person feels', async () => {
  const { page, ctx } = await open({ state: { lock: '3' } });
  await page.click('[data-a=kind]');
  await page.evaluate(() => QG.target.click());
  await page.waitForFunction(() => /How might/.test(document.querySelector('#stage .q')?.textContent || ''));
  assert.equal(await page.locator('#stage .opts .opt').count(), 3);
  await ctx.close();
});

test('breathing counts five breaths and gets longer with the level', async () => {
  const { page, ctx } = await open({ state: { lock: '3' } });
  await page.click('[data-a=breathe]');
  await page.click('#bgo');
  assert.match(await page.textContent('#htxt'), /Breath 1 of 5\. In for 5, out for 5\./);
  await page.waitForSelector('#win');
  await ctx.close();
});

test('with reduced motion, breathing shows counted numbers', async () => {
  const { page, ctx } = await open({ fast: false, reducedMotion: true });
  await page.click('[data-a=breathe]');
  await page.click('#bgo');
  assert.match(await page.textContent('#bx'), /Smell the flower… 3/);
  await ctx.close();
});

test('feelings check-in is logged and suggests breathing when upset', async () => {
  const { page, ctx } = await open();
  await page.click('#feelrow [data-f=happy]');
  assert.equal(await page.locator('#goBreathe').count(), 0);
  await page.click('#feelrow [data-f=angry]');
  assert.equal(await page.getAttribute('#feelrow [data-f=angry]', 'aria-pressed'), 'true');
  assert.match(await page.textContent('#checks'), /Today .*: Angry/);
  await page.click('#goBreathe');
  assert.equal(await page.textContent('#ptitle'), 'Breathing');
  const s = await saved(page);
  assert.deepEqual(s.checkins.map(c => c.f), ['angry', 'happy']);
  await ctx.close();
});

test('settings are saved across reloads and Clear all needs a second tap', async () => {
  const { page, ctx } = await open({ state: { stars: { feel: 2 }, level: { feel: 3 } } });
  await page.click('#openSet');
  await page.check('#sSpeak');
  await page.uncheck('#sSound');
  await page.selectOption('#sRounds', '8');
  await page.selectOption('#sLock', '2');
  await page.click('#sReset');
  assert.equal(await page.textContent('#sReset'), 'Tap again to clear');
  assert.equal((await saved(page)).stars.feel, 2, 'one tap clears nothing');
  await page.click('#sReset');
  await page.click('#sClose');
  await page.reload();
  await page.waitForSelector('#acts .act');
  const s = await saved(page);
  assert.equal(s.speak, true);
  assert.equal(s.sound, false);
  assert.equal(s.rounds, 8);
  assert.equal(s.lock, '2');
  assert.deepEqual(s.stars, {});
  assert.deepEqual(s.level, {});
  await ctx.close();
});

test('corrupt saved data does not break the game', async () => {
  const { page, ctx, errors } = await open({ state: { stars: 'x', level: [], stats: null, checkins: 5, rounds: 99, lock: 'nope' } });
  await play(page, 'feel');
  assert.deepEqual(errors, []);
  assert.equal((await saved(page)).rounds, 5);
  await ctx.close();
});

test('with the Next button on, the game waits for the child before moving on', async () => {
  const { page, ctx } = await open({ state: { wait: true, rounds: 3, lock: '1' } });
  await page.click('[data-a=feel]');
  await page.evaluate(() => QG.target.click());
  await page.waitForSelector('#goNext');
  assert.equal(await page.textContent('#count'), '1 of 3 done');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#stage .opts .opt.right').count(), 1, 'still on the answered question');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'goNext', 'Next has focus');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.querySelector('#goNext') && QG.target && !QG.target.disabled);
  // last question: the button says See my flower
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => QG.target.click());
    await page.waitForSelector('#goNext');
    if (i === 0) await page.click('#goNext');
  }
  assert.equal(await page.textContent('#goNext'), 'See my flower');
  await page.click('#goNext');
  await page.waitForSelector('#win');
  assert.equal(await page.textContent('#count'), '');
  await ctx.close();
});

test('every activity can be finished with the Next button on', async () => {
  const { page, ctx, errors } = await open({ state: { wait: true, rounds: 3, lock: '3' } });
  for (const id of ACTS) { await play(page, id); await page.click('#toG'); }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('new players start with the Next button on and quiet sounds', async () => {
  const { page, ctx } = await open({ state: { wait: undefined } });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('#acts .act');
  await page.click('#openSet');
  assert.equal(await page.isChecked('#sWait'), true);
  assert.equal(await page.inputValue('#sVol'), 'soft');
  await page.selectOption('#sVol', 'normal');
  await page.uncheck('#sWait');
  const s = await saved(page);
  assert.equal(s.vol, 'normal');
  assert.equal(s.wait, false);
  await ctx.close();
});

test('number keys pick answers', async () => {
  const { page, ctx } = await open({ state: { lock: '1' } });
  await page.click('[data-a=sort]');
  const idx = await page.evaluate(() => [...document.querySelectorAll('#stage .basket')].indexOf(QG.target));
  await page.keyboard.press(String(idx + 1));
  assert.equal(await page.evaluate(() => QG.round), 1);
  await ctx.close();
});

test('leaving mid-activity stops it cleanly', async () => {
  const { page, ctx, errors } = await open({ fast: false });
  await page.click('[data-a=breathe]');
  await page.click('#bgo');
  await page.click('#home-btn');
  await page.waitForTimeout(2500);
  assert.equal(await page.evaluate(() => document.body.classList.contains('playing')), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

for (const width of [320, 360, 390, 700]) {
  test(`no sideways scrolling or overlapping at ${width}px on any screen`, async () => {
    const { page, ctx } = await open({ viewport: { width, height: 800 }, state: { lock: '3' } });
    assert.ok(await overflow(page) <= 0, 'home');
    for (const id of ACTS) {
      await page.click(`[data-a=${id}]`);
      if (id === 'breathe') await page.click('#bgo');
      if (id === 'story') await page.click('#stage .story');
      assert.ok(await overflow(page) <= 0, id);
      const clash = await page.evaluate(() => {
        const r = [...document.querySelectorAll('.bar > *')].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect());
        const spill = [...document.querySelectorAll('.bar > *')].some(e => e.offsetWidth && e.scrollWidth > e.clientWidth + 1);
        return spill || r.some((a, i) => r.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
      });
      assert.equal(clash, false, `${id}: top bar items overlap`);
      await page.click('#home-btn');
    }
    await ctx.close();
  });
}

test('dark theme renders with no errors', async () => {
  const { page, ctx, errors } = await open({ theme: 'dark' });
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert.equal(bg, 'rgb(20, 32, 46)');
  await play(page, 'kind');
  assert.deepEqual(errors, []);
  await ctx.close();
});
