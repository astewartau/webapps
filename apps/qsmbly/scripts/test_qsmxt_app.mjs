// QSMbly as built here (scripts/assemble-qsmxt-app.mjs): QSMxT's page in the Neurodesk shell, cross-origin
// isolated by the catalogue's service worker, running the pinned QSMxT release from the gzipped module.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import { serveSite } from '../../../test-utils/serve-site.mjs';

const appRoot = new URL('../', import.meta.url);
const pin = JSON.parse(await readFile(new URL('qsmxt-web.json', appRoot)));
// No isolation headers: like GitHub Pages, so the page must isolate itself.
const site = await serveSite(new URL('dist/', appRoot).pathname, { isolationHeaders: false });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${site.origin}/`);
  await expect.poll(() => page.evaluate(() => crossOriginIsolated).catch(() => false), { timeout: 60000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => Boolean(window.qsmxt?.terminal)).catch(() => false), { timeout: 60000 }).toBe(true);
  await expect(page.locator('#runtime')).not.toHaveText(/Starting|Loading/, { timeout: 120000 });
  // The shared bar heads the page; the page's own title is hidden under it.
  await expect(page.locator('header > .nd-app-bar')).toBeVisible();
  await expect(page.locator('header h1')).toBeHidden();
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.qsmxt.terminal.input('q'));
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.qsmxt.terminal.input('qsmxt --version\r'));
  const terminal = () => page.evaluate(() => {
    const buffer = window.qsmxt.terminal.buffer.active;
    const lines = [];
    for (let i = 0; i < buffer.length; i += 1) lines.push(buffer.getLine(i).translateToString(true));
    return lines.join('\n');
  });
  await expect.poll(terminal, { timeout: 30000 }).toContain(`qsmxt ${pin.tag.slice(1)}`);
  // The shared Cite dialog lists the registry's citations over QSMxT's page.
  await page.locator('header > .nd-app-bar').getByRole('button', { name: 'Cite', exact: true }).click();
  await expect(page.locator('.nd-app-dialog[data-dialog="cite"]')).toContainText('QSMxT');
  assert.deepEqual(errors, []);
  console.log(`PASS QSMbly: QSMxT ${pin.tag} in the Neurodesk shell, cross-origin isolated, from the gzipped module`);
} finally {
  await browser.close();
  await site.close();
}
