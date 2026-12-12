const { test, expect } = require('@playwright/test');

async function open(page, hash = '') {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**', route => route.abort());
  await page.goto('/decisions/' + hash);
  await page.waitForFunction(() => window.__decisionsReady);
  return errors;
}

test('overview lists every path and loads the claims registry', async ({ page }) => {
  const errors = await open(page);
  for (const id of ['D1', 'D2', 'D3', 'D4']) await expect(page.locator(`[data-decision="${id}"]`)).toBeVisible();
  // D1 was decided on 2026-12-12: bits 60-63.
  await expect(page.locator('[data-decision="D1"]')).toContainText('[DECIDED] A');
  await expect(page.locator('[data-decision="D3"]')).toContainText('[DECIDED] B');
  await expect(page.locator('#view')).toContainText('D1 is decided (Bits 60–63, 2026-12-12); D2 is decided (Separate chains, 2026-12-12); D3 is decided (Pair plus test cases, 2026-12-12); D4 is decided (Open forks, curated default, 2026-12-12). 0 decisions are open, and none blocks code');
  const n = await page.evaluate(() => fetch('../SHD-CCP_Kernel_Ontology/00_Ontology_Core/form_claims.json').then(r => r.json()).then(j => {
    // Every Form value is claimed at bits 60-63, which is the census's point.
    const at = new Set(j.claims.filter(c => c.position === '60-63').map(c => c.form));
    return at.size;
  }));
  expect(n).toBe(16);
  expect(errors).toEqual([]);
});

test('each of the five form paths draws its solid and shows its claims', async ({ page }) => {
  const errors = await open(page);
  const expected = { signal: [4, 6], address: [8, 12], meaning: [12, 30], memory: [20, 30], carrier: [6, 12] };
  for (const [slug, [v, e]] of Object.entries(expected)) {
    await page.goto(`/decisions/#/forms/${slug}`);
    await expect(page.locator(`[data-form-path="${slug}"]`)).toBeVisible();
    await expect(page.locator('.solid-svg')).toHaveAttribute('aria-label', new RegExp(`${v} vertices and ${e} edges`));
    await expect(page.locator('.claims-here')).toBeVisible();
  }
  // Choosing a value in Address mode: 0x5 shows Owl's and genesis.js's claims, and the choice is exported.
  await page.goto('/decisions/#/forms/address');
  await page.locator('.values button[data-value="5"]').click();
  await expect(page.locator('.claims-here')).toContainText('Truncated Tetrahedron');
  await page.locator('[data-choose-form="5"]').click();
  await expect(page.locator('[data-mine] pre')).toContainText('Chose 0x5 for scripture in Mode II Address');
  // The default kernel's workbench packs with the reference codec.
  await page.goto('/decisions/#/forms/carrier');
  await page.locator('input[data-field="Kind"]').fill('4');
  await page.locator('input[data-field="Sequence"]').fill('7');
  await page.locator('input[data-field="Carried_Payload"]').fill(String(0xDEADBEEF));
  await expect(page.locator('.wordout')).toHaveText('0xF0040007DEADBEEF');
  expect(errors).toEqual([]);
});

test('D1 option paths compute collisions and reference-word readings', async ({ page }) => {
  const errors = await open(page, '#/decisions/D1');
  await expect(page.locator('.steps li')).toHaveCount(7);
  await expect(page.locator('.steps li.done')).toHaveCount(6);
  const expected = {
    A: ['5/5', '5/5', '4/4', '0/1', '0/8'],
    B: ['0/5', '0/5', '0/4', '1/1', '8/8'],
    C: ['1/5', '0/5', '0/4', '0/1', '0/8'],
  };
  for (const [opt, counts] of Object.entries(expected)) {
    await page.goto(`/decisions/#/decisions/D1/${opt}`);
    await expect(page.locator(`[data-option-path="${opt}"]`)).toBeVisible();
    const cells = await page.locator('.refwords tbody tr td:nth-child(3)').allTextContents();
    expect(cells).toEqual(counts);
  }
  await page.goto('/decisions/#/decisions/D1/A');
  await expect(page.locator('.overlaps')).toContainText('wheel_unit (58–60), cycle_step (61–63)');
  // The decoder reads the golden word as Form 9, 8, 8 under A, B, C (the census table).
  const forms = await page.locator('.decoder tbody tr td:nth-child(2)').allTextContents();
  expect(forms).toEqual(['0x9', '0x8', '0x8']);
  expect(errors).toEqual([]);
});

test('choices are recorded, compared and exported', async ({ page }) => {
  const errors = await open(page, '#/decisions/D3');
  await page.locator('textarea').fill('covers the acrostics');
  await page.locator('[data-choose="B"]').click();
  await expect(page.locator('[data-mine] pre')).toContainText('Chose option B (Pair plus test cases) on the decision page, the recommended option. Reason: covers the acrostics');
  await page.goto('/decisions/#/decisions/D1');
  await page.locator('[data-choose="B"]').click();
  await expect(page.locator('[data-mine] pre')).toContainText('not the recommended option A');
  await page.goto('/decisions/#/compare');
  await expect(page.locator('.across')).toContainText('Your choice');
  await expect(page.locator('[data-export-all]')).toContainText('/decisions/#/decisions/D3');
  // Weighting only the first criterion of D3 ranks B and D level at the top.
  const first = page.locator('[data-ranking="D3"] .mono').first();
  await expect(first).toContainText('B');
  for (const i of [1, 2, 3]) await page.locator(`[data-weight="D3-${i}"]`).fill('0');
  await expect(page.locator('[data-ranking="D3"] .mono').nth(0)).toContainText('3/3');
  await page.goto('/decisions/#/log');
  await expect(page.locator('.repo-log')).toContainText('Recommendation changed from A to B');
  await page.locator('[data-clear]').click();
  await expect(page.locator('text=None yet.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('every decision path has its README and LOG in the repository', async ({ page }) => {
  await open(page);
  const missing = await page.evaluate(async () => {
    const paths = ['D1-form-id-position', 'D2-share-alike-data', 'D3-pilot-scope', 'D4-overlay-signing', 'forms'];
    const out = [];
    for (const p of paths) for (const f of ['README.md', 'LOG.md']) if (!(await fetch(`${p}/${f}`)).ok) out.push(`${p}/${f}`);
    for (const f of ['README.md', 'COMPARISON.md']) if (!(await fetch(f)).ok) out.push(f);
    return out;
  });
  expect(missing).toEqual([]);
});
