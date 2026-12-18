// After npm run build and npm ci --prefix browser-tests, run node scripts/test-dashboard.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const fromKit = createRequire(new URL('../browser-tests/package.json', import.meta.url));
const { chromium } = fromKit(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));

test('Quick Add persists a task, completion and a dated reminder', async (t) => {
  const server = await preview({
    configFile: false,
    root,
    publicDir: false,
    build: { outDir: 'dist-modern' },
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'error',
  });
  t.after(() => server.close());
  const host = 'http://127.0.0.1:' + server.httpServer.address().port;
  const browser = await chromium.launch();
  t.after(() => browser.close());

  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // Keep this test local and exercise the offline behavior.
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === host ? route.continue() : route.abort()
    );
    await page.goto(host + '/index.html');
    await exercise(page);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      true,
      'horizontal overflow at ' + width
    );
    await verifyTools(page, host, width);
    await verifyActions(page, host);
    await verifyRecords(page, host, width);
    await verifyPreferences(page, host);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

async function exercise(p) {
  const modal = p.locator('#newItemModal');
  await p.locator('[data-bs-target="#newItemModal"]').click();
  await modal.locator('#itemTitle').fill('Follow up with project team');
  await modal.locator('#itemDescription').fill('A <private> sample');
  await modal.locator('label[for=priorityHigh]').click();
  await modal.locator('#quick-due-date').fill('2027-01-02');
  await modal.locator('#assignTo').selectOption('sarah');
  await modal.locator('[type="submit"]').click();
  await modal.waitFor({ state: 'hidden' });
  const item = p.locator('#quick-items li').first();
  assert.match(await item.innerText(), /Sarah Williams/);
  assert.match(await item.innerText(), /2027-01-02/);
  assert.match(await item.locator('a').getAttribute('href'), /task=task-native-\d+$/);
  await item.locator('input').check();
  await p.reload();
  await item.waitFor();
  assert(await item.locator('input').isChecked());
  const nativeUrl = p.url();
  await item.locator('a').click();
  const editor = p.locator('.task-editor[open]');
  await editor.waitFor();
  assert.equal(new URL(p.url()).searchParams.get('tool'), 'projects');
  assert.match(await editor.locator('[name=title]').inputValue(), /Follow up/);
  assert.equal(await editor.locator('[name=stage]').inputValue(), 'done');
  await editor.locator('[name=title]').fill('Reviewed on the project board');
  await editor.locator('[name=stage]').selectOption('doing');
  await editor.locator('[name=due]').fill('2027-07-11');
  await editor.locator('[type=submit]').click();
  await editor.waitFor({ state: 'hidden' });
  await p.goto(new URL('calendar.html', nativeUrl).href);
  const calendarExport = p.waitForEvent('download');
  await p.locator('main button').filter({ hasText: 'Export' }).click();
  const stream = await (await calendarExport).createReadStream();
  let csv = '';
  for await (const chunk of stream) csv += chunk;
  assert.match(csv, /Reviewed on the project board.*2027-07-11/);
  await p.goto(nativeUrl);
  await item.filter({ hasText: 'Reviewed on the project board' }).waitFor();
  assert.match(await item.innerText(), /2027-07-11/);
  assert.equal(await item.locator('input').isChecked(), false);
  await p.locator('[data-bs-target="#newItemModal"]').click();
  await modal.locator('button').filter({ hasText: 'Reminder' }).click();
  await modal.locator('#itemTitle').fill('Call project team');
  await modal.locator('#itemDate').fill('2026-12-17T17:00');
  await modal.locator('[type=submit]').click();
  await modal.waitFor({ state: 'hidden' });
  await p.reload();
  await item.waitFor();
  assert.match(await item.innerText(), /Call project team/);
  await item.locator('button').click();
  assert.equal(await p.locator('#quick-items li').count(), 1);
  await p.locator('[aria-label="Notifications"]').click();
  await p.locator('[data-mark-read]').click();
  await p.locator('[aria-label="Toggle theme"]').click();
  const mode = await p.locator('html').getAttribute('data-bs-theme');
  assert.equal(await p.evaluate(() => localStorage.getItem('metis-desk-theme')), mode);
  await p.reload();
  await p.locator('[aria-label="Notifications"]').waitFor();
  assert(await p.locator('[aria-label="Notifications"] .badge').isHidden());
  assert.equal(await p.locator('html').getAttribute('data-bs-theme'), mode);
  if (p.viewportSize().width > 1000) {
    await p.locator('[data-search-input]').fill('Projects');
    await p.locator('.search-container a[href="index.html?tool=projects"]').waitFor();
    await p.keyboard.press('Escape');
  }
}

async function verifyPreferences(page, host) {
  await page.goto(host + '/index.html');
  await page.locator('.legacy-trigger').click();
  await page.locator('#legacy-prefs label:has([value="dark"])').click();
  await page.locator('#legacy-prefs label:has([value="ar"])').click();
  const root = page.locator('html');
  assert.equal(await root.getAttribute('dir'), 'rtl');
  assert.equal(await root.getAttribute('data-bs-theme'), 'dark');
  await page.goto(host + '/login.html');
  assert.equal(await root.getAttribute('lang'), 'ar');
  assert.match(await page.locator('h1').first().innerText(), /[ء-ي]/);
  assert.equal(await root.getAttribute('data-bs-theme'), 'dark');
  await page.locator('.legacy-trigger').click();
  await page.locator('#legacy-prefs label:has([value="light"])').click();
  await page.locator('#legacy-prefs label:has([value="es"])').click();
  await page.reload();
  assert.equal(await root.getAttribute('lang'), 'es');
  assert.equal(await root.getAttribute('dir'), 'ltr');
  assert.equal(await root.getAttribute('data-bs-theme'), 'light');
  assert.match(await page.locator('h1').first().innerText(), /Iniciar sesión/i);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
}

async function verifyActions(page, host) {
  await page.goto(host + '/orders.html');
  await page.getByRole('button', { name: 'New Order' }).click();
  const order = page.locator('#orderModal');
  await order.locator('[name=name]').fill('Lina Test');
  await order.locator('[name=email]').fill('lina@example.com');
  await order.locator('[name=address]').fill('Demo street');
  await order.locator('[name=product]').fill('Sample product');
  await order.locator('[name=price]').fill('39');
  await order.locator('[type=submit]').click();
  await order.waitFor({ state: 'hidden' });
  await page.reload();
  await page.locator('main tbody').getByText('Lina Test').waitFor();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).first().click();
  assert.equal((await download).suggestedFilename(), 'orders.csv');

  await page.goto(host + '/products.html');
  await page.locator('[data-bs-target="#productModal"]').click();
  const product = page.locator('#productModal');
  await product.locator('input[type=text]').first().fill('AAA Sample');
  await product.locator('input[type=text]').last().fill('TEST-01');
  await product.locator('select').first().selectOption('books');
  await product.locator('input[type=number]').first().fill('45');
  await product.locator('input[type=number]').last().fill('0');
  await product.locator('[type=submit]').click();
  await product.waitFor({ state: 'hidden' });
  await page.reload();
  await page.locator('main tbody').getByText('AAA Sample').waitFor();

  await page.goto(host + '/calendar.html');
  await page.locator('.add-event-btn').click();
  await page.locator('#eventTitle').fill('Review new account');
  await page.locator('#addEventModal .modal-footer .btn-primary').click();
  await page.locator('#addEventModal').waitFor({ state: 'hidden' });
  await page.reload();
  await page.locator('main').getByText('Review new account').first().waitFor({ state: 'attached' });

  await page.goto(host + '/reports.html');
  await page.getByRole('button', { name: 'New Report' }).click();
  await page.reload();
  await page.locator('main tbody').getByText('overview · 30d').waitFor();
}

async function verifyTools(page, host, width) {
  await page.goto(host + '/index.html');
  const menu = page.locator('#admin-sidebar');
  if (width < 992) {
    await page.locator('[data-sidebar-toggle]').click();
  }
  await menu.locator('[data-bs-target="#toolsSubmenu"]').filter({ hasText: 'Tools' }).click();
  await menu.locator('a[href="index.html?tool=customize"]').click();
  await page.waitForURL(/index\.html\?tool=customize$/);
  await page.locator('.native-tools[data-tool="customize"][data-ready]').waitFor();
  await menu
    .locator('a[aria-current="page"][href="index.html?tool=customize"]')
    .waitFor({ state: 'attached' });
  assert.equal(await page.locator('main [data-widget-title]').count(), 5);
  assert.equal(await page.locator('main [data-widget-title]:visible').count(), 5);
}

async function verifyRecords(page, host, width) {
  await page.goto(host + '/index.html');
  if (width >= 992) {
    await page.locator('[data-search-input]').fill('Lina Test');
    await page.locator('.search-container a[href*="orders.html?order="]').waitFor();
    await page.locator('.search-container button').filter({ hasText: 'Search records and pins' }).click();
    assert.equal(await page.locator('.flow-finder input').inputValue(), 'Lina Test');
    await page.keyboard.press('Escape');
  }
  for (const [query, url] of [
    ['Lina Test', 'orders.html?order='],
    ['IPHONE14-PRO-128', 'products.html?product='],
    ['John Doe', 'users.html?user='],
  ]) {
    await searchRecord(page, query, url);
    await page.locator('.swal2-popup').filter({ hasText: query }).waitFor();
    await page.goto(host + '/index.html');
  }
  await searchRecord(page, 'recent order', 'messages.html?thread=1&message=1');
  await page.locator('.flow-highlight').getByText(/recent order/).waitFor();
  const input = page.locator('.chat-input textarea');
  await input.fill('Private draft only');
  await page.reload();
  await page.locator('.flow-highlight').waitFor();
  assert.equal(await input.inputValue(), 'Private draft only');
  assert.equal((await page.evaluate(() => window.dashboardRecords('Private draft only'))).length, 0);
  await input.fill('Review delivery terms');
  await input.press('Enter');
  await page.locator('.message-content').getByText('Review delivery terms').waitFor();
  await page.goto(host + '/index.html');
  await searchRecord(page, 'Review delivery terms', 'messages.html?thread=1');
  await page.locator('.flow-highlight').getByText('Review delivery terms').waitFor();
  await verifyLinkedMessage(page, host);
}

async function searchRecord(page, query, target) {
  await page.keyboard.press('Control+k');
  await page.locator('.flow-finder input').fill(query);
  await page.locator('.flow-result[href*="' + target + '"]').first().click();
}

async function verifyLinkedMessage(page, host) {
  const marker = page.locator('.flow-highlight [data-flow-message]');
  const source = page.url();
  for (const kind of ['task', 'event']) {
    await marker.locator('button.flow-' + kind).click();
    const modal = page.locator('dialog.' + kind + '-editor[open]');
    await modal.locator('input[name=title]').fill('Follow up via ' + kind);
    await modal.locator('[type=submit]').click();
    await marker.locator('a.flow-' + kind).waitFor();
    await page.reload();
    await marker.locator('a.flow-' + kind).click();
    await modal.locator('.flow-back').click();
    await page.waitForURL(source);
    await marker.waitFor();
  }
  await page.goto(host + '/calendar.html');
  await page.locator('[data-flow-agenda]').getByText('Follow up via task').waitFor();
  await page.locator('[data-flow-agenda]').getByText('Follow up via event').waitFor();
}
