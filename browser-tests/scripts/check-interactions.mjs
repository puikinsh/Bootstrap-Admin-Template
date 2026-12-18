// Exercise the original controls, including narrow RTL layouts and safe HTML export.
import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../dist-modern/', import.meta.url));
const base = 'http://127.0.0.1:4179/';
const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  page.setDefaultTimeout(7500);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(base).origin) return route.abort();
    const path = resolve(root, `.${decodeURIComponent(url.pathname)}`);
    if (!path.startsWith(root.replace(/\/$/, '') + sep)) return route.abort();
    try {
      await route.fulfill({ path });
    } catch {
      await route.abort();
    }
  });
  async function visit(path) {
    await page.goto(new URL(`${path}.html`, base).href);
    await page.locator('html[data-examples-ready="true"]').waitFor({ state: 'attached' });
  }

  await visit('elements-buttons');
  const sample = page.locator('.element-preview-container button.btn-primary').first();
  const panel = page.locator('.native-example');
  const code = panel.locator('.native-code');
  const original = await sample.innerText();
  for (const [width, language, mode] of [[390, 'ar', 'dark'], [1440, 'en', 'light']]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(([locale, theme]) => {
      window.legacyPreferences.setLanguage(locale);
      window.legacyPreferences.setMode(theme);
    }, [language, mode]);
    await sample.click();
    await code.waitFor();
    await panel.locator('input[type="text"]').fill('<test> &');
    await panel.locator('input[type="checkbox"]').check();
    assert.match(await code.inputValue(), /&lt;test&gt; &amp;/);
    assert.match(await code.inputValue(), /disabled/);
    assert.equal(await panel.locator('test').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
    await panel.locator('input[type="text"]').press('Escape');
    assert.equal(await panel.count(), 0);
    assert.ok(await sample.evaluate(node => node === document.activeElement));
  }
  assert.equal(await sample.innerText(), original);
  await visit('elements-forms');
  const target = page.locator('.element-preview-container form').first();
  await target.waitFor({ state: 'attached' });
  const submitted = await target.evaluate(form => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  assert.equal(submitted, false);
  assert.equal(await page.locator('.native-code').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Metis native interactions passed.');
} finally {
  await browser.close();
}
