const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
      const page = await browser.newPage({ viewport, timezoneId: 'Europe/Moscow' });
      await page.clock.setFixedTime(new Date('2024-12-31T09:00:00+03:00'));
      await page.goto(pathToFileURL(path.join(__dirname, '../планировщик_v2/index.html')).href);
      const expected = Array.from({ length: 15 }, (_, i) => `${String(i + 7).padStart(2, '0')}:00–${String(i + 8).padStart(2, '0')}:00`);
      for (const action of [null, '#next', '#prev', '#today']) {
        if (action) await page.locator(action).click();
        const all = await page.locator('.day').evaluateAll(days => days.map(day => Array.from(day.querySelectorAll('.slot'), slot => slot.textContent)));
        assert.equal(all.length, 7);
        for (const slots of all) assert.deepEqual(slots, expected);
      }
      if (viewport.width < 700) {
        assert.ok(await page.locator('.scroll').evaluate(el => { el.scrollLeft = el.scrollWidth; return el.scrollLeft > 0; }));
      }
      await page.close();
    }
    console.log('Все промежутки и переходы проверены.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
