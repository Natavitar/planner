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
      await page.goto(pathToFileURL(path.join(__dirname, '../планировщик_v1/index.html')).href);
      const days = () => page.locator('.day').evaluateAll(nodes => nodes.map(node => node.dataset.date));
      assert.deepEqual(await days(), ['2024-12-30', '2024-12-31', '2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05']);
      assert.equal(await page.locator('.day.current').getAttribute('data-date'), '2024-12-31');
      assert.match(await page.locator('#week-title').textContent(), /2024.*2025/);
      await page.locator('#next').click();
      assert.equal((await days())[0], '2025-01-06');
      assert.equal(await page.locator('.day.current').count(), 0);
      await page.locator('#prev').click();
      await page.locator('#prev').click();
      assert.equal((await days())[0], '2024-12-23');
      assert.equal(await page.locator('.day.current').count(), 0);
      await page.locator('#today').click();
      assert.equal((await days())[0], '2024-12-30');
      assert.equal(await page.locator('.day.current').count(), 1);
      if (viewport.width < 700) {
        const scrolled = await page.locator('.scroll').evaluate(el => { el.scrollLeft = el.scrollWidth; return { left: el.scrollLeft, width: el.scrollWidth, client: el.clientWidth }; });
        assert.ok(scrolled.width > scrolled.client && scrolled.left > 0, 'Дни доступны горизонтальной прокруткой');
      } else {
        assert.equal(await page.locator('.scroll').evaluate(el => el.scrollWidth <= el.clientWidth), true);
      }
      await page.close();
    }
    console.log('Все проверки пройдены: календарь, переходы, возврат и прокрутка.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
