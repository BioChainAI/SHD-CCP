const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const PROMPTS_DIR = path.join(__dirname, '..', 'prompts');
const PROMPTS_API = 'https://api.github.com/repos/BioChainAI/SHD-CCP/contents/prompts';
const promptFiles = () => fs.readdirSync(PROMPTS_DIR).filter(name => name.endsWith('.md') && name !== 'README.md').sort();

// Text nodes in the guide that still show a $ delimiter (code, inputs and rendered math excluded).
async function rawMathText(page) {
  return page.evaluate(() => {
    const root = document.getElementById('interactive-explainer');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const raw = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest('pre, code, textarea, option, script, .katex')) continue;
      if (node.nodeValue.includes('$')) raw.push(node.nodeValue.trim());
    }
    return raw;
  });
}

// Visits every control that rewrites text containing formulas.
async function exerciseDynamicMath(page) {
  for (let stage = 0; stage < 7; stage++) await page.getByRole('button', { name: 'Next Stage' }).click();
  for (const pair of ['cat_car', 'gold_silver', 'cat_dog']) await page.locator('#pair-btn-' + pair).click();
  for (const id of ['einstein-tile', 'style-link', 'einstein-tile-legacy', 'meaning']) await page.locator('#layout-btn-' + id).click();
  await page.locator('#bit-grid-container button').first().click();
  await page.locator('#alu-select-b').selectOption('car');
  await page.locator('#cym-b-slider').fill('80');
  const faqButtons = page.locator('#faq-accordion-container button');
  for (let i = 1; i < await faqButtons.count(); i++) await faqButtons.nth(i).click();
}

// Test doubles exercise the existing client gate without Google credentials or
// production Firestore writes. These tests do not validate live Firebase setup.
async function mockFirebase(page, accountStatus = 'allowed') {
  await page.addInitScript(status => { window.__accountStatus = status; }, accountStatus);
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.route('https://cdnjs.cloudflare.com/**', route => route.abort());
  // Keeps tests off the live GitHub API; the prompt module then uses the site's prompts/index.json.
  await page.route('https://api.github.com/**', route => route.abort());
  await page.route('https://www.gstatic.com/firebasejs/**', route => {
    const path = new URL(route.request().url()).pathname;
    let body = 'export const initializeApp = config => config;';
    if (path.endsWith('firebase-auth.js')) body = `
      const auth = { currentUser: null };
      let observer;
      export const getAuth = () => auth;
      export class GoogleAuthProvider {}
      export function onAuthStateChanged(a, callback) { observer = callback; callback(null); }
      export async function signInWithPopup() {
        auth.currentUser = { uid: 'test-user', displayName: 'Test Visitor' };
        await observer(auth.currentUser);
        return { user: auth.currentUser || { displayName: 'Test Visitor' } };
      }
      export async function signOut() {
        if (window.__holdSignOut) await new Promise(resolve => { window.__resolveSignOut = resolve; });
        auth.currentUser = null; await observer(null);
      }
    `;
    if (path.endsWith('firebase-firestore.js')) body = `
      export const getFirestore = () => ({});
      export const doc = (...args) => args;
      export async function getDoc() {
        if (window.__holdAccountCheck) await new Promise(resolve => { window.__resolveAccountCheck = resolve; });
        if (window.__accountStatus === 'error') throw new Error('Test read failure');
        return { exists: () => window.__accountStatus === 'banned' };
      }
    `;
    return route.fulfill({ contentType: 'application/javascript', body });
  });
}

async function signIn(page) {
  await page.goto('/');
  await page.locator('#gate-auth-button').click();
  await expect(page.locator('#interactive-explainer')).toBeVisible();
  await expect(page.locator('#pipeline-pills button')).toHaveCount(7);
}

test('signed-out gate keeps the guide and briefing hidden', async ({ page }) => {
  await mockFirebase(page);
  await page.goto('/');
  await expect(page.locator('#auth-gate')).toBeVisible();
  await expect(page.locator('#main-content')).toBeHidden();
  await expect(page.locator('#genesis-preview')).toBeVisible();
  await expect(page.locator('#bit-grid-container button')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SHD-CCP, Explained');
});

test('guest entry works without Firebase and persists when returning from the manual', async ({ page }) => {
  await page.route('https://www.gstatic.com/**', route => route.abort());
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.route('https://cdnjs.cloudflare.com/**', route => route.abort());
  await page.goto('/');
  await page.locator('#guest-auth-button').click();
  await expect(page.locator('#interactive-explainer')).toBeVisible();
  await expect(page.locator('#user-status')).toHaveText('Guest browsing');
  await expect(page.locator('#auth-gate')).toBeHidden();
  await expect(page.locator('#pipeline-pills button')).toHaveCount(7);
  await page.locator('header a[href="manual/"]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SHD-CCP: How the Protocol Works');
  await page.locator('.home-link').click();
  await expect(page.locator('#guest-browsing-note')).toBeVisible();
  await page.locator('#exit-guest-button').click();
  await expect(page.locator('#auth-gate')).toBeVisible();
  await expect(page.locator('#main-content')).toBeHidden();
});

test('guest choice wins over an older pending account check', async ({ page }) => {
  await mockFirebase(page);
  await page.goto('/');
  await page.evaluate(() => { window.__holdAccountCheck = true; window.__holdSignOut = true; });
  await page.locator('#gate-auth-button').click();
  await expect(page.locator('#gate-status')).toContainText('Checking account');
  await page.locator('#guest-auth-button').click();
  await page.evaluate(() => window.__resolveAccountCheck());
  await expect(page.locator('#user-status')).toHaveText('Guest browsing');
  await expect(page.locator('#interactive-explainer')).toBeVisible();
  await page.evaluate(() => window.__resolveSignOut());
  await expect(page.locator('#user-status')).toHaveText('Guest browsing');
});

test('manual is public with working chapter scaffolds and responsive navigation', async ({ page }) => {
  await page.goto('/manual/');
  await expect(page.locator('h1')).toHaveText('SHD-CCP: How the Protocol Works');
  await page.getByRole('navigation', { name: 'Manual chapters' }).getByRole('link', { name: '64-Bit Einstein Tile' }).click();
  await expect(page.locator('.chapter-status')).toContainText('Planned');
  await expect(page.locator('h1')).toHaveText('64-Bit Einstein Tile');
  await page.goto('/manual/');
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('Genesis preview uses the real 3D module and shares bits with its seed input', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await mockFirebase(page);
  await page.goto('/');
  const frame = page.frameLocator('#genesis-preview');
  await expect(frame.locator('#canvas-container canvas')).toHaveCount(1);
  await expect(frame.locator('#bit-matrix button')).toHaveCount(64);
  await frame.locator('#packet-seed').fill('0000000000000000');
  await frame.locator('#apply-seed').click();
  await frame.locator('#bit-63').click();
  await expect(frame.locator('#packet-seed')).toHaveValue('0000000000000001');
  await frame.locator('#packet-seed').fill('not-a-packet');
  await frame.locator('#apply-seed').click();
  await expect(frame.locator('#packet-seed')).toHaveAttribute('aria-invalid', 'true');
  await frame.locator('#btn-topology').click();
  await expect(frame.locator('#btn-topology')).toContainText('TOROIDAL');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await frame.locator('html').evaluate(el => el.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('authorized guide supports pipeline, register, models, calculators, and reference', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await mockFirebase(page);
  await signIn(page);
  await expect(page.locator('#cube-canvas-container canvas')).toHaveCount(1);
  await expect(page.locator('#torus-canvas-container canvas')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next Stage' }).click();
  await expect(page.locator('#pipe-stage-badge')).toContainText('2 OF 7');
  await expect(page.locator('#pipe-stage-takeaway')).not.toBeEmpty();
  const firstBit = page.locator('#bit-grid-container button').first();
  const before = await page.locator('#live-register-hex').innerText();
  await firstBit.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#live-register-hex')).not.toHaveText(before);
  await expect(page.locator('#bit-grid-container button').first()).toBeFocused();
  await page.locator('#torus-theta-slider').fill('80');
  await expect(page.locator('#torus-theta-val')).toHaveText('80°');
  await page.locator('#falcon-btn-1024').click();
  await expect(page.locator('#falcon-gen-size')).toHaveText('3,089 Bytes');
  await page.locator('#ttp-float-input').fill('2.71828');
  await expect(page.locator('#ttp-recon-val')).toContainText('2.7182800');
  await page.locator('#faq-accordion-container button').first().click();
  await expect(page.locator('#faq-body-0')).toBeHidden();
  await page.locator('[aria-controls="prompt-module-body"]').click();
  await expect(page.locator('#prompt-select option')).toHaveCount(5);
  await page.locator('#prompt-select').selectOption({ label: '02_pseudo_fpga_form_modes.md' });
  await expect(page.locator('#prompt-markdown-viewer')).toHaveValue(/Pseudo-FPGA/);
  await page.locator('#digital-seed-briefing summary').click();
  await expect(page.getByRole('heading', { name: 'The Master Seed Concept' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explore the Geometric Engine' })).toHaveAttribute('href', 'Geometric_Engine/Geometric_Engine_Tutorial.html');
  await page.locator('#auth-button').click();
  await expect(page.locator('#main-content')).toBeHidden();
  await page.locator('#gate-auth-button').click();
  await expect(page.locator('#cube-canvas-container canvas')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('unverified account stays gated and banned account redirects', async ({ page }) => {
  await mockFirebase(page, 'error');
  await page.goto('/');
  await page.locator('#gate-auth-button').click();
  await expect(page.locator('#gate-status')).toContainText('Could not verify');
  await expect(page.locator('#main-content')).toBeHidden();
  await page.evaluate(() => { window.__accountStatus = 'banned'; });
  // The first click signs out the unverified user; the next retries sign-in.
  await page.locator('#auth-button').click();
  await page.locator('#gate-auth-button').click();
  await expect(page).toHaveURL(/access-denied\.html$/);
});

test('prompt module starts minimized and lists prompts/ through the GitHub API', async ({ page }) => {
  await mockFirebase(page);
  const apiRequests = [];
  const files = [...promptFiles(), 'README.md'];
  const raw = name => `https://raw.githubusercontent.com/BioChainAI/SHD-CCP/main/prompts/${name}`;
  await page.route(PROMPTS_API, route => {
    apiRequests.push(route.request().url());
    return route.fulfill({ json: [
      ...files.map(name => ({ name, type: 'file', download_url: raw(name), html_url: `https://github.com/BioChainAI/SHD-CCP/blob/main/prompts/${name}` })),
      { name: 'drafts', type: 'dir', download_url: null },
    ] });
  });
  await page.route('https://raw.githubusercontent.com/BioChainAI/SHD-CCP/main/prompts/*', route => route.fulfill({
    contentType: 'text/plain; charset=utf-8',
    body: fs.readFileSync(path.join(PROMPTS_DIR, path.basename(new URL(route.request().url()).pathname)), 'utf8'),
  }));
  await signIn(page);
  await expect(page.locator('#prompt-module-body')).toBeHidden();
  await expect(page.locator('#github-folder-url')).toHaveValue(PROMPTS_API);
  expect(apiRequests).toEqual([]);
  await page.locator('[aria-controls="prompt-module-body"]').click();
  await expect(page.locator('[aria-controls="prompt-module-body"]')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#prompt-select option')).toHaveText(promptFiles());
  await expect(page.locator('#github-scan-status')).toContainText('Found 5 prompts at api.github.com');
  await expect(page.locator('#prompt-markdown-viewer')).toHaveValue(fs.readFileSync(path.join(PROMPTS_DIR, promptFiles()[0]), 'utf8'));
  await expect(page.locator('#view-prompt-github')).toHaveAttribute('href', `https://github.com/BioChainAI/SHD-CCP/blob/main/prompts/${promptFiles()[0]}`);
  await page.locator('#prompt-select').selectOption({ label: '05_master_shd_ccp_protocol_bundle.md' });
  await expect(page.locator('#prompt-markdown-viewer')).toHaveValue(/Master Protocol Bundle/);
  await expect(page.locator('#active-prompt-filename')).toHaveText('05_master_shd_ccp_protocol_bundle.md');
  await expect(page.locator('#view-prompt-github')).toHaveAttribute('href', /prompts\/05_master_shd_ccp_protocol_bundle\.md$/);
  await expect(page.getByRole('button', { name: /Copy Raw Prompt/ })).toBeVisible();
  expect(apiRequests).toHaveLength(1);
});

test('an unavailable GitHub API falls back to the site copy of prompts/', async ({ page }) => {
  await mockFirebase(page);
  await page.route(PROMPTS_API, route => route.fulfill({ status: 403, json: { message: 'API rate limit exceeded' } }));
  await page.route('**/prompt-manifest.json', route => route.fulfill({
    json: [{ name: 'example.md', download_url: '/example.md' }],
  }));
  await page.route('**/example.md', route => route.fulfill({
    contentType: 'text/plain', body: '# Example prompt\nUnicode: Θ — inert <script>text</script>',
  }));
  await page.route('**/missing-manifest.json', route => route.fulfill({ status: 404, body: 'Not found' }));
  await signIn(page);
  await page.locator('[aria-controls="prompt-module-body"]').click();
  await expect(page.locator('#github-scan-status')).toContainText("HTTP 403). Showing this site's copy of prompts/ (5 files)");
  await expect(page.locator('#prompt-select option')).toHaveText(promptFiles());
  await expect(page.locator('#prompt-markdown-viewer')).toHaveValue(/SHD-CCP Core Bootloader/);
  await expect(page.locator('#view-prompt-github')).toHaveAttribute('href', `https://github.com/BioChainAI/SHD-CCP/blob/main/prompts/${promptFiles()[0]}`);
  await page.locator('#github-folder-url').fill('/prompt-manifest.json');
  await page.getByRole('button', { name: 'Scan', exact: true }).click();
  await expect(page.locator('#prompt-markdown-viewer')).toHaveValue(/Unicode: Θ — inert <script>/);
  await page.locator('#github-folder-url').fill('/missing-manifest.json');
  await page.getByRole('button', { name: 'Scan', exact: true }).click();
  await expect(page.locator('#github-scan-status')).toContainText("HTTP 404). Showing this site's copy");
  await expect(page.locator('#prompt-select option')).toHaveCount(5);
});

test('prompts/index.json lists exactly the Markdown prompts in prompts/', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(PROMPTS_DIR, 'index.json'), 'utf8'));
  expect(manifest.map(entry => entry.name)).toEqual(promptFiles());
  for (const entry of manifest) {
    expect(entry.download_url).toBe(entry.name);
    expect(entry.html_url).toBe(`https://github.com/BioChainAI/SHD-CCP/blob/main/prompts/${entry.name}`);
  }
});

test('KaTeX typesets static and dynamic formulas with no raw dollar signs', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await mockFirebase(page);
  await signIn(page);
  expect(await page.locator('#interactive-explainer .katex').count()).toBeGreaterThan(50);
  await expect(page.locator('#mod-ascii h3 annotation', { hasText: '\\mathbb{Z}_4^3' })).toHaveCount(1);
  await expect(page.locator('#mod-cube h3 annotation', { hasText: '\\mathbb{Z}_4^3' })).toHaveCount(1);
  await expect(page.locator('#mod-torus annotation', { hasText: 'T^2 = S^1 \\times S^1' })).toHaveCount(1);
  await expect(page.locator('#mod-alu h2 annotation')).toHaveText('O(1)');
  expect(await rawMathText(page)).toEqual([]);
  await exerciseDynamicMath(page);
  await expect(page.locator('#cym-delta-t annotation')).toHaveText(/\\Delta T = \d+/);
  await page.getByRole('button', { name: /STEP 03/ }).click();
  await expect(page.locator('#pipe-stage-desc annotation').first()).toHaveText('4 \\times 4 \\times 4 = 64');
  expect(await rawMathText(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('without KaTeX the formulas fall back to readable Unicode', async ({ page }) => {
  await mockFirebase(page);
  await page.route('**/assets/vendor/katex/*.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await signIn(page);
  await expect(page.locator('#interactive-explainer .katex')).toHaveCount(0);
  await expect(page.locator('#mod-ascii')).toContainText('64-Bit Cubic Register (ℤ₄³ Topological Invariants)');
  await expect(page.locator('#mod-cube')).toContainText('3D 4 × 4 × 4 Voxel Lattice (ℤ₄³)');
  await expect(page.locator('#mod-torus')).toContainText('X(Θ,Φ) = (R + r cos Φ) cos Θ');
  await exerciseDynamicMath(page);
  await expect(page.locator('#cym-delta-t')).toContainText(/ΔT = \d+/);
  expect(await rawMathText(page)).toEqual([]);
});

test('a module link opens the guide as a guest at that module', async ({ page }) => {
  await mockFirebase(page);
  await page.goto('/#mod-ttp');
  await expect(page.locator('#user-status')).toHaveText('Guest browsing');
  await expect(page.locator('#mod-ttp')).toBeInViewport();
  await page.locator('#exit-guest-button').click();
  await expect(page.locator('#main-content')).toBeHidden();
  await page.locator('header a[href="#interactive-explainer"]').click();
  await expect(page.locator('#interactive-explainer')).toBeVisible();
});

test('ecosystem bar, footer and module sources link to the BioChainAI repositories', async ({ page }) => {
  await mockFirebase(page);
  await page.goto('/');
  await expect(page.locator('#ecosystem-bar a')).toHaveCount(9);
  await expect(page.locator('#ecosystem-bar a').first()).toHaveAttribute('href', 'https://github.com/BioChainAI/SHD-CCP');
  await expect(page.locator('#site-footer')).toBeVisible();
  await page.locator('#guest-auth-button').click();
  await expect(page.locator('#interactive-explainer aside.module-sources:visible')).toHaveCount(8);
  await page.locator('[aria-controls="prompt-module-body"]').click();
  await expect(page.locator('#interactive-explainer aside.module-sources:visible')).toHaveCount(9);
  for (const id of ['mod-pipeline', 'mod-ascii', 'mod-cube', 'mod-torus', 'mod-alu', 'mod-cymatic', 'mod-ttp', 'mod-faq', 'mod-prompts']) {
    await expect(page.locator(`#${id} aside.module-sources a`).first()).toBeVisible();
  }
  await expect(page.locator('#mod-torus .launch-link')).toHaveAttribute('href', 'genesis/');
  const external = await page.locator('#ecosystem-bar a, #site-footer a, .module-sources a, .launch-link')
    .evaluateAll(links => links.map(link => link.getAttribute('href')).filter(href => /^https?:/.test(href)));
  expect(external.length).toBeGreaterThan(30);
  for (const href of external) expect(href).toMatch(/^https:\/\/(github\.com\/BioChainAI\/|biochainai\.github\.io\/)/);
});

test('3D canvases fill their containers on desktop and mobile, with auto-rotate off', async ({ page }) => {
  await mockFirebase(page);
  await signIn(page);
  await expect(page.locator('#cube-autorotate-btn')).toContainText('Auto-Rotate: OFF');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const id of ['cube-canvas-container', 'torus-canvas-container']) {
      await expect.poll(async () => page.locator(`#${id}`).evaluate(container => {
        const canvas = container.querySelector('canvas');
        return canvas.clientWidth === container.clientWidth && canvas.clientHeight === container.clientHeight
          && canvas.width > 0 && canvas.height > 0;
      })).toBe(true);
    }
  }
});

test('mobile layout, reduced motion, and no-Three fallback remain usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockFirebase(page);
  await page.route('**/assets/vendor/three.min.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await signIn(page);
  await expect(page.locator('#cube-canvas-container')).toContainText(/unavailable/i);
  await expect(page.locator('#bit-grid-container button')).toHaveCount(64);
  await page.locator('[aria-controls="prompt-module-body"]').click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await expect(page.locator('#torus-pump-btn')).toHaveAttribute('aria-pressed', 'false');
});
