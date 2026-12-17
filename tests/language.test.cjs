// English and Albanian (Shqip): both are always there, and the switch changes every word on screen.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser, play, saved, ACTS } = require('./helpers.cjs');

after(closeBrowser);

test('English is the default and the home button switches to Albanian and back', async () => {
  const { page, ctx } = await open();
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  assert.equal(await page.textContent('h1'), 'Quiet Garden');
  assert.equal(await page.textContent('#langBtn'), 'Shqip');
  await page.click('#langBtn');
  assert.equal(await page.getAttribute('html', 'lang'), 'sq');
  assert.equal(await page.textContent('h1'), 'Kopshti i Qetë');
  assert.match(await page.textContent('[data-a=feel]'), /Ndjenjat/);
  assert.match(await page.textContent('#feelrow'), /Gëzim/);
  assert.equal(await page.textContent('#langBtn'), 'English');
  assert.equal((await saved(page)).lang, 'sq');
  await page.reload();
  assert.equal(await page.textContent('h1'), 'Kopshti i Qetë', 'the choice is remembered');
  await page.click('#langBtn');
  assert.equal(await page.textContent('h1'), 'Quiet Garden');
  assert.match(await page.textContent('[data-a=feel]'), /Feelings/);
  await ctx.close();
});

test('the settings language list switches too, and the voice note shows only for Albanian', async () => {
  const { page, ctx } = await open();
  await page.click('#openSet');
  assert.equal(await page.isVisible('#sVoice'), false);
  await page.selectOption('#sLang', 'sq');
  assert.equal(await page.textContent('#setH'), 'Për të rriturit');
  assert.equal(await page.isVisible('#sVoice'), true);
  assert.equal(await page.textContent('#sReset'), 'Fshi të gjitha');
  await page.click('#sClose');
  assert.match(await page.textContent('#notesH'), /Për të rriturit/);
  await ctx.close();
});

test('every activity and story plays to a flower in Albanian with nothing left untranslated', async () => {
  for (const level of [1, 2, 3]) {
    const { page, ctx, errors } = await open({ state: { lang: 'sq', lock: String(level) } });
    for (const id of ACTS) {
      await play(page, id, { missesPerQuestion: 2 });
      assert.match(await page.textContent('#win'), /Rrite një lule!/);
      await page.click('#toG');
    }
    // every story, every part
    await page.click('[data-a=story]');
    const ids = await page.$$eval('#stage .story', b => b.map(x => x.dataset.s));
    await page.click('#home-btn');
    for (const s of ids) {
      await page.click('[data-a=story]');
      await page.click(`[data-s=${s}]`);
      while (!(await page.$('#win'))) await page.click('#vNext');
      await page.click('#toG');
    }
    const text = await page.evaluate(() => document.body.innerText);
    assert.doesNotMatch(text, /\b(the|What|Yes|Level|Tap|your)\b/, 'no English left on the home page');
    assert.deepEqual(await page.evaluate(() => QG.missing), [], 'every string has an Albanian translation');
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

test('Albanian sentences use the right grammar for shapes and colours', async () => {
  const { page, ctx } = await open({ state: { lang: 'sq', lock: '1', wait: true } });
  await page.click('[data-a=listen]');
  // “Prek rrethin rozë.”, “Prek zemrën e verdhë.” and so on: the shape in the accusative, then its colour
  assert.match(await page.textContent('#htxt'), /^Prek (rrethin|katrorin|trekëndëshin|zemrën) (rozë|blu|e verdhë|e gjelbër)\.$/);
  await page.click('#home-btn');
  await page.click('[data-a=sort]');
  assert.match(await page.textContent('#htxt'), /^Cila shportë është (rozë|blu|e verdhë)\?$/);
  await ctx.close();
});
