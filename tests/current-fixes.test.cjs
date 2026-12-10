const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage({ viewport: {width: 1440, height: 900}, timezoneId:'Europe/Moscow' });
    await page.clock.setFixedTime(new Date('2024-12-31T09:00:00+03:00'));
    await page.goto(pathToFileURL(path.join(__dirname, '../планировщик_v8/index.html')).href);
    await page.evaluate(() => localStorage.clear()); await page.reload();
    const day = page.locator('[data-date="2024-12-31"]');
    await day.locator('[data-hour="9"] .add-slot').click();
    await page.locator('#task-name').fill('Проверить счета');
    await page.locator('[name=tag][value="срочно"]').check();
    await page.locator('[name=tag][value="проверить"]').check();
    await page.locator('#task-form button[type=submit]').click();
    const card = day.locator('.task');
    assert.equal(await card.locator('.tag').count(), 2);
    await card.locator('.drag-handle').dragTo(page.locator('[data-date="2025-01-01"] .day-header'));
    const moved = page.locator('[data-date="2025-01-01"] [data-hour="9"] .task');
    assert.equal(await moved.locator('.task-name').textContent(), 'Проверить счета');
    await moved.locator('summary').click(); await moved.getByRole('button',{name:'Удалить'}).click();
    assert.match(await page.locator('#delete-message').textContent(), /Проверить счета/);
    await page.keyboard.press('Escape'); assert.equal(await moved.count(),1);
    await moved.locator('summary').click().catch(() => {});
    if (!(await moved.getByRole('button',{name:'Удалить'}).isVisible())) await moved.locator('summary').click();
    await moved.getByRole('button',{name:'Удалить'}).click(); await page.locator('#delete-confirm').click();
    assert.equal(await moved.count(),0);
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('denied'); }; });
    await page.locator('[data-date="2024-12-31"] .add-day').click();
    await page.locator('#task-name').fill('Не сохранено'); await page.locator('#task-form button[type=submit]').click();
    assert.equal(await page.locator('#form-error').isVisible(), true);
    await page.locator('#cancel').click();
    assert.equal(await page.locator('#notice').isVisible(), true);
    await page.close();
    console.log('Проверены сохранение часа, удаление и сообщение об ошибке.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
