const { test, expect } = require('@playwright/test');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const { KernelLayouts: K } = require('../assets/kernel-layouts.js');
const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'SHD-CCP_Kernel_Ontology/00_Ontology_Core/default_layouts.json'), 'utf8'));
const hex = w => w.toString(16).toUpperCase().padStart(16, '0');

test('the pages use the registry’s layouts, bit for bit', () => {
  const pick = l => ({ number: l.number, id: l.id, name: l.name, forms: l.forms, kinds: l.kinds, fields: l.fields, even_parity: !!l.even_parity });
  expect(K.LAYOUTS.map(pick)).toEqual([...spec.layouts, ...spec.legacy].map(pick));
  expect(K.LAYOUTS.filter(l => l.legacy).map(l => l.number)).toEqual([13]);
  expect(K.STYLES).toEqual(['', ...spec.styles]);
});

test('every example word is valid and reads as the reference codec reads it', () => {
  const words = Object.fromEntries(K.LAYOUTS.map(l => [l.id, hex(K.EXAMPLES[l.id].word)]));
  const code = 'import json,sys,layouts\nprint(json.dumps({k: layouts.unpack(k, int(w, 16)) for k, w in json.loads(sys.argv[1]).items()}))';
  const read = JSON.parse(execFileSync('python3', ['-c', code, JSON.stringify(words)], { cwd: path.join(ROOT, 'SHD-CCP_Kernel_Ontology/Agent_Tooling') }));
  for (const l of K.LAYOUTS) {
    expect(K.unpack(l.id, K.EXAMPLES[l.id].word), l.id).toEqual(read[l.id]);
    expect(K.problem(l.id, K.EXAMPLES[l.id].word), l.id).toBeNull();
  }
});

test('words that break a layout’s rules are named as such', () => {
  const ex = id => K.EXAMPLES[id].word;
  expect(K.problem('meaning', ex('carrier'))).toMatch(/Form 15 is outside/);
  expect(K.problem('blackwell-word', ex('blackwell-word') ^ 1n)).toMatch(/parity/);
  expect(K.problem('verse-tile', ex('verse-tile') | 1n << 56n)).toMatch(/r1 must be 0/);
  expect(K.problem('signal', ex('signal') ^ 1n)).toMatch(/even or all odd/);
  expect(K.problem('address', ex('address') | 1n)).toMatch(/top 2 bits/);
  expect(K.problem('style-word', ex('style-word') ^ (1n << 18n) ^ (1n << 59n))).toMatch(/on flag/);
});

test('the guide shows each layout’s example, its fields, and what breaks it', async ({ page }) => {
  await page.route(/^https:/, route => route.abort());
  await page.goto('/#mod-cube');
  await expect(page.locator('#layout-buttons button')).toHaveCount(13);
  await expect(page.locator('#live-register-hex')).toHaveText('0x8000_6A01_8520_0012');
  for (const l of K.LAYOUTS) {
    await page.locator('#layout-btn-' + l.id).click();
    await expect(page.locator('#live-register-hex')).toHaveText('0x' + hex(K.EXAMPLES[l.id].word).match(/.{4}/g).join('_'));
    await expect(page.locator('#layout-field-cards > div')).toHaveCount(l.fields.length);
    await expect(page.locator('#layout-status')).toHaveText(K.EXAMPLES[l.id].says);
  }
  await page.locator('#layout-btn-blackwell-word').click();
  await page.locator('#bit-grid-container [data-bit-index="0"]').click();
  await expect(page.locator('#layout-status')).toHaveText('Not valid in layout 2: the parity bit does not match the other 63 bits.');
  await page.getByRole('button', { name: '"dog"', exact: true }).click();
  await expect(page.locator('#layout-badge')).toHaveText('Layout 5 · III Meaning');
  await expect(page.locator('#layout-status')).toContainText('“dog”'.replace(/[“”]/g, '"'));
});

test('Geometric Calculator V2 writes and reads layout 1', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https:/, route => route.abort());
  await page.route(/three(\.js\/r128|@0\.128\.0).*\.js$/, route => route.fulfill({ path: path.join(ROOT, 'assets/vendor', route.request().url().endsWith('OrbitControls.js') ? 'OrbitControls.js' : 'three.min.js') }));
  await page.route('https://cdn.tailwindcss.com/**', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('/Geometric%20Calculation/Geometric_calculator%20(V2).html');
  await page.evaluate(() => setGlobalMode('engram'));
  const out = page.locator('#hexOutput');
  await expect(out).toHaveText(/^0xF[0-9A-F]{15}$/);                       // a hash goes to an outside table: Form 15
  const before = await out.innerText();
  await page.locator('#engramForm').selectOption('3');
  await expect(out).toHaveText(before.replace('0xF', '0x3'));
  for (const f of K.byId['einstein-tile'].fields) {
    await page.evaluate(b => document.getElementById('bit-' + (63 - b)).click(), f.lsb);
    const value = K.unpack('einstein-tile', BigInt(await out.innerText()))[f.name];
    await expect(page.locator('#insp-field-name')).toContainText(`[${f.lsb + f.width - 1}:${f.lsb}] = ${value}`);
  }
  expect(errors).toEqual([]);
});
