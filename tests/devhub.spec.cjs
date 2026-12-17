// The developer-hub gate (assets/devhub-gate.js): the SHD-CCP dev hub invite is sealed in the homepage and shown
// only after a person lights the target codons in the 64-bit cube. The invite is compared by SHA-256, so the
// plain invite is never written in the repository.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const SHDCCP_INVITE_SHA256 = '26a31a9615264342088775edc5cc0a2fee0954eb38bef89a25d4b3d3d40edf0e';
const PLAIN_INVITE = /\bdiscord(?:\.gg|app\.com\/invite|\.com\/invite)\/[A-Za-z0-9-]+/i;
const SKIP = new Set(['node_modules', '.git', 'test-results', 'playwright-report']);
const TEXT = /\.(html|js|cjs|mjs|md|json|yml|txt|py)$/;

function siteFiles(dir = ROOT, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) siteFiles(file, out);
    else if (TEXT.test(entry.name)) out.push(file);
  }
  return out;
}

async function openHome(page) {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
  await page.goto('/');
  const gate = page.locator('#devhub [data-devhub-gate]');
  await expect(gate.locator('button.dhg-cell')).toHaveCount(64);
  return gate;
}

const targetBits = gate => gate.locator('.dhg-target .dhg-cell.dhg-on').evaluateAll(cells => cells.map(cell => Number(cell.dataset.bit)));
const cell = (gate, bit) => gate.locator(`button.dhg-cell[data-bit="${bit}"]`);

test('the dev hub invite is sealed: no plain Discord invite anywhere in the repository', () => {
  const found = siteFiles().filter(file => PLAIN_INVITE.test(fs.readFileSync(file, 'utf8'))).map(file => path.relative(ROOT, file));
  expect(found).toEqual([]);
});

test('the 64-bit cube check reveals the SHD-CCP dev hub invite, by mouse and by keyboard', async ({ page }) => {
  const gate = await openHome(page);
  await expect(page.locator('#devhub a[href*="discord"]')).toHaveCount(0);
  await expect(page.locator('#site-footer a[href="#devhub"]')).toHaveText('Developer hub (Discord)');
  const bits = await targetBits(gate);
  expect(bits).toHaveLength(3);
  await expect(gate.locator('.dhg-targets')).toContainText('Target codons: layer');
  await page.waitForTimeout(1600);

  const [first, ...rest] = bits;
  await cell(gate, first).focus();
  await page.keyboard.press('Space');
  await expect(cell(gate, first)).toHaveAttribute('aria-pressed', 'true');
  await expect(gate.locator('.dhg-word')).toContainText('1 of 3 target codons lit');
  for (const bit of rest) await cell(gate, bit).click();

  const link = page.locator('#devhub a.dhg-link');
  await expect(link).toBeVisible();
  await expect(link).toHaveText('Join the SHD-CCP dev hub on Discord');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  await expect(link).toBeFocused();
  const href = await link.getAttribute('href');
  expect(crypto.createHash('sha256').update(href).digest('hex')).toBe(SHDCCP_INVITE_SHA256);
});

test('clicks from a script do not count, and a solve faster than a person gets a new pattern', async ({ page }) => {
  const gate = await openHome(page);
  const bits = await targetBits(gate);
  await gate.evaluate((root, list) => list.forEach(bit => root.querySelector(`button.dhg-cell[data-bit="${bit}"]`).click()), bits);
  await expect(gate.locator('button.dhg-cell[aria-pressed="true"]')).toHaveCount(0);

  await gate.getByRole('button', { name: 'New pattern' }).click();
  for (const bit of await targetBits(gate)) await cell(gate, bit).click();
  await expect(gate.locator('.dhg-msg')).toContainText('quicker than a person');
  await expect(gate.locator('button.dhg-cell[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('#devhub a.dhg-link')).toHaveCount(0);
});

test('the cube check fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const gate = await openHome(page);
  const box = await page.locator('#devhub').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  const size = await cell(gate, 0).boundingBox();
  expect(size.width).toBeGreaterThanOrEqual(24);
});
