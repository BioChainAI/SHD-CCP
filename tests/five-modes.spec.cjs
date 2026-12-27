const { test, expect } = require('@playwright/test');

// Vectors produced by the Python reference codecs (SHD-CCP_Kernel_Ontology/Agent_Tooling modes.py
// and interop.py, with tests/test_interop.py's mixed() segments). five-modes/assets/codec.js must match.
const PACKED = {
  1: [{ A_w: 1, B_i: -1, C_j: 1, D_k: 1 }, '10003FFFC0008001'],
  2: [{ X: 3 << 16, Y: 1 << 16, Z: 0, Octree_Level: 2 }, '4080000400030000'],
  3: [{ Q1_Signifier: 0x1234, Q2_Signified: 0xBEEF, Q3_Context: 43, ECC_Metric_Tensor: 0xABC }, '8ABC002BBEEF1234'],
  4: [Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['Face_' + String(i + 1).padStart(2, '0') + '_State', i + 1])), 'C62D4941CC520C41'],
  5: [{ Frame: 0, Kind: 4, Sequence: 7, Carried_Payload: 0xDEADBEEF }, 'F0040007DEADBEEF'],
};
const SEALED = 'F401000000000008 4080000400030000 B481000400030008 F402000100000012 986E843168000514 00000006B4596D96 CB78000000000000 A7148436DC596890 F403000200000020 9841D88D8B003CEA 98BE82D670000100 90BE83983D0001FF 9036B17BB9000B06 F47468BA7F003733 F40400030000004E 6F70617175652070 6C616365686F6C64 6572206279746573 207374616E64696E 6720696E20666F72 2061204C45584943 4F4E2F3220746578 7420E28094206E6F 742061207265616C 20656E7472790000 9A7EDDD0DB6C0C0D';

async function open(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**', route => route.abort());
  await page.goto('/five-modes/');
  await page.waitForFunction(() => window.__fiveModesReady);
  return errors;
}

test('the page and carrier_kinds.json register the same Kinds', async ({ page }) => {
  await open(page);
  const [here, spec] = await page.evaluate(async () => [window.FiveModes.KINDS,
    (await (await fetch('/SHD-CCP_Kernel_Ontology/00_Ontology_Core/carrier_kinds.json')).json()).kinds]);
  const pick = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [v.name, v.body, v.rowParity ?? v.row_parity]]));
  expect(pick(here)).toEqual(pick(spec));
});

test('codec matches the Python reference', async ({ page }) => {
  await open(page);
  const out = await page.evaluate(([packed, sealed]) => {
    const F = window.FiveModes;
    const words = Object.entries(packed).map(([n, [v]]) => F.hex(F.pack(F.KERNELS[n], v)));
    const roundtrip = Object.entries(packed).every(([n, [v]]) => {
      const u = F.unpack(F.KERNELS[n], F.pack(F.KERNELS[n], v));
      return Object.entries(v).every(([k, x]) => u[k] === x);
    });
    const modes = Array.from({ length: 16 }, (_, f) => F.modeNumber(f));
    const env = sealed.split(' ').map(F.parseWord);
    const segs = F.openEnvelope(env);
    // Every single flip in the Blackwell segment (its body corrected, H and T refused).
    const bw = segs[2]; let ok = true;
    for (let w = bw.start; w <= bw.end; w++) for (let b = 0; b < 64; b++) {
      const e = env.slice(); e[w] ^= 1n << BigInt(b);
      const r = F.inspect(e); const st = r.fatal ? 'fatal' : r.segments[2].status;
      if ((w > bw.start && w < bw.end) ? st !== 'corrected' || r.segments[2].body[w - bw.start - 1] !== env[w] : st === 'ok') ok = false;
    }
    const two = env.slice(); two[10] ^= 0b101n;
    return { words, roundtrip, modes, hello: F.shdccp2FromBytes(segs[1].data), ok, two: F.inspect(two).segments[2].status };
  }, [PACKED, SEALED]);
  expect(out.words).toEqual(Object.values(PACKED).map(x => x[1]));
  expect(out.roundtrip).toBe(true);
  expect(out.modes).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5]);
  expect(out.hello).toBe('986E84316800051400000006b4596d96cb78');
  expect(out.ok).toBe(true);
  expect(out.two).toBe('refused');
});

test('page seals the reference mix byte for byte', async ({ page }) => {
  const errors = await open(page);
  const hexes = await page.locator('#env-words .eword:not(.syndrome) .ehex').allTextContents();
  expect(hexes.join(' ')).toBe(SEALED);
  await page.locator('[data-fault="one-blackwell"]').click();
  await expect(page.locator('#env-report')).toContainText('corrected');
  await page.locator('[data-fault="two-blackwell"]').click();
  await expect(page.locator('#env-report')).toContainText('refused');
  await page.locator('[data-fault="one-other"]').click();
  await expect(page.locator('#env-report')).toContainText('damage detected');
  expect(errors).toEqual([]);
});

test('workbench validates and decodes', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('#wb-hex')).toHaveText('1000200040008001');
  await page.locator('#wb-fields input[data-field="A_w"]').fill('2');
  await expect(page.locator('#wb-check')).toContainText('mix parities');
  await page.locator('#wb-decode-in').fill('4080000400030000');
  await page.locator('#wb-decode button').click();
  await expect(page.locator('#wb-decode-out')).toContainText('Mode II Address');
  await expect(page.locator('#wb-fields input[data-field="Octree_Level"]')).toHaveValue('2');
  expect(errors).toEqual([]);
});

test('tracer runs from kernel to memory, and drops a damaged tile', async ({ page }) => {
  const errors = await open(page);
  await page.locator('#tr-source').selectOption('default:2');
  const step = page.locator('#tr-step');
  while (await step.isEnabled()) await step.click();
  await expect(page.locator('#tr-step-title')).toContainText('Write to bank II at 0x2000');
  await expect(page.locator('#tr-memory')).toContainText('4080000400030000');
  await page.locator('#tr-fault').selectOption('body');
  while (await step.isEnabled()) await step.click();
  await expect(page.locator('#tr-step-title')).toContainText('column parity fails');
  expect(errors).toEqual([]);
});

test('use cases filter and open in the workbench', async ({ page }) => {
  const errors = await open(page);
  await page.locator('#uc-chips [data-filter="2"]').click();
  await page.locator('.uc', { hasText: 'John 3:16' }).getByRole('button', { name: 'Open in workbench' }).click();
  await expect(page.locator('#wb-hex')).toHaveText('44800100000C002B');
  await expect(page.locator('#wb-check')).toContainText('valid');
  expect(errors).toEqual([]);
});
