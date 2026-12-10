const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('playwright');
const url = pathToFileURL(path.join(__dirname, '../планировщик_v7/index.html')).href;
const task = (id, date, hour = '') => ({ id, name: `Дело ${id}`, date, hour, comment: 'Комментарий', person: 'Анна', tags: ['срочно', 'проверить'], done: true });
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Moscow', acceptDownloads: true });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2024-12-31T09:00:00+03:00'));
    await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.reload();
    async function exportData() {
      const pending = page.waitForEvent('download'); await page.locator('#export').click();
      const download = await pending; assert.equal(download.suggestedFilename(), 'planner-2024-12-31.json');
      const stream = await download.createReadStream(); const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }
    const imported = [task('one', '2024-12-31', '9'), task('two', '2024-12-31', '9'), task('three', '2025-01-07')];
    const input = page.locator('#import');
    async function upload(data, decision) {
      if (decision) page.once('dialog', dialog => decision === 'accept' ? dialog.accept() : dialog.dismiss());
      await input.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
    }
    assert.deepEqual(await exportData(), {version: 1, tasks: []});
    await upload({version: 1, tasks: imported}, 'accept');
    await page.locator('[data-date="2024-12-31"] .task').first().waitFor();
    assert.deepEqual(await exportData(), {version: 1, tasks: imported});
    await page.reload();
    assert.deepEqual(await page.locator('[data-date="2024-12-31"] .task-name').allTextContents(), ['Дело one', 'Дело two']);
    await page.locator('#next').click(); assert.equal(await page.locator('[data-date="2025-01-07"] .task-name').textContent(), 'Дело three');
    await upload({version: 1, tasks: []}, 'dismiss');
    assert.deepEqual(await exportData(), {version: 1, tasks: imported});
    for (const invalid of ['{', {version: 2, tasks: []}, {version: 1, tasks: [task('x', '2025-02-29')]}, {version: 1, tasks: [task('x', '2024-12-31'), task('x', '2025-01-01')]}, {version: 1, tasks: [{...task('y', '2024-12-31'), tags: ['неизвестно']}]}, {version: 1, tasks: [{...task('z', '2024-12-31'), hour: '22'}]}]) {
      await upload(invalid); await page.locator('#notice:visible').waitFor();
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('planner.tasks.v1'))), imported);
    }
    await page.evaluate(() => { File.prototype.text = () => Promise.reject(new Error('read error')); });
    await upload({version: 1, tasks: []});
    await page.locator('#notice:visible').waitFor();
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('planner.tasks.v1'))), imported);
    await page.reload();
    await page.evaluate(() => { Storage.prototype.setItem = function () { throw new Error('write error'); }; });
    await upload({version: 1, tasks: []}, 'accept');
    await page.locator('#notice:visible').waitFor();
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('planner.tasks.v1'))), imported);
    await page.reload();
    await upload({version: 1, tasks: []}, 'accept');
    assert.deepEqual(await exportData(), {version: 1, tasks: []});
    await context.close();
    console.log('Проверены резервные копии, восстановление, отмена и ошибки.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
