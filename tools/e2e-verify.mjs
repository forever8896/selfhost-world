import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const SCREENSHOT_DIR = path.join(ROOT, '.qa-screenshots');
const PORT = Number(process.env.E2E_PORT || 4191);
const BASE_URL = `http://127.0.0.1:${PORT}`;

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = async () => {
      try {
        const res = await fetch(url);
        if (res.ok) return resolve();
      } catch {
        // retry
      }
      if (Date.now() - start > timeoutMs) {
        return reject(new Error(`Server did not respond at ${url} within ${timeoutMs}ms`));
      }
      setTimeout(attempt, 250);
    };
    attempt();
  });
}

async function run() {
  const server = spawn('node', [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  });

  let browser;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    await waitForServer(BASE_URL);

    // Verify public OG social preview image is served cleanly
    const ogRes = await fetch(`${BASE_URL}/og-image.png`);
    if (!ogRes.ok) {
      throw new Error(`Expected ${BASE_URL}/og-image.png to return HTTP 200, got ${ogRes.status}`);
    }

    browser = await chromium.launch({
      executablePath: '/usr/bin/google-chrome',
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    page.on('pageerror', (err) => pageErrors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore font CDN offline/blocked errors if any, fail on any app error
        if (!text.includes('fonts.googleapis.com') && !text.includes('fonts.gstatic.com')) {
          consoleErrors.push(`console.error: ${text}`);
        }
      }
    });

    const routes = [
      { hash: '#/', name: 'home-desktop-light' },
      { hash: '#/interface', name: 'interface-desktop-light' },
      { hash: '#/playbook/offline-meeting-transcripts', name: 'playbook-desktop-light' },
      { hash: '#/library', name: 'library-desktop-light' },
      { hash: '#/model/qwen3-32b', name: 'model-desktop-light' },
      { hash: '#/hardware', name: 'hardware-desktop-light' },
      { hash: '#/compare', name: 'compare-desktop-light' },
      { hash: '#/guides', name: 'guides-desktop-light' },
      { hash: '#/guide/quantization-explained', name: 'guide-desktop-light' },
      { hash: '#/glossary', name: 'glossary-desktop-light' },
    ];

    const waitForRouteReady = async () => {
      await page.waitForTimeout(100);
      await page.waitForFunction(
        () => {
          const main = document.querySelector('main');
          const txt = (main?.textContent || '').trim();
          return Boolean(main?.querySelector('h1')) && txt.length > 40 && !txt.startsWith('Loading');
        },
        { timeout: 10000 }
      );
      await page.waitForTimeout(200);
    };

    for (const r of routes) {
      await page.goto(`${BASE_URL}/${r.hash}`, { waitUntil: 'networkidle' });
      await waitForRouteReady();
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        textLen: document.body.innerText.trim().length,
      }));
      if (overflow.textLen < 80) {
        throw new Error(`Route ${r.hash} rendered too little content (${overflow.textLen} chars)`);
      }
      if (overflow.scrollWidth > overflow.innerWidth) {
        throw new Error(
          `Desktop horizontal overflow on ${r.hash}: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`
        );
      }
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${r.name}.png`), fullPage: false });
    }

    // Verify 404 route handles gracefully
    await page.goto(`${BASE_URL}/#/model/does-not-exist-xyz`, { waitUntil: 'networkidle' });
    await waitForRouteReady();
    const notFoundText = await page.evaluate(() => document.body.innerText.toLowerCase());
    if (!notFoundText.includes('not found') && !notFoundText.includes('no entry')) {
      throw new Error('Unknown model route did not display a clean not-found message');
    }

    // Test full zero-scroll 4-stage ritual on Home
    await page.goto(`${BASE_URL}/#/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);

    // Stage 1: zero-scroll check on 1440x900 desktop before starting ritual
    const stage1Height = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }));
    if (stage1Height.scrollHeight > stage1Height.innerHeight + 8) {
      throw new Error(
        `Stage 1 should fit in one viewport without scroll: scrollHeight=${stage1Height.scrollHeight} > innerHeight=${stage1Height.innerHeight}`
      );
    }

    // Click Copy hardware check -> unlocks Stage 2 (Paste)
    await page.getByRole('button', { name: /Copy hardware check/i }).first().click();
    await page.waitForTimeout(250);
    const probeArea = page.locator('#exact-probe-input').first();
    await probeArea.waitFor({ state: 'visible', timeout: 5000 });
    await probeArea.fill('Linux | NVIDIA GeForce RTX 4090, 24564 MiB | 64 GB RAM | 16 cores');
    await page.getByRole('button', { name: 'Apply typed text' }).click();
    await page.waitForTimeout(600);
    const afterProbeText = await page.evaluate(() => document.body.innerText);
    if (!afterProbeText.includes('RTX 4090') || !afterProbeText.includes('Verified Exact Hardware Receipt')) {
      throw new Error('Applying Linux RTX 4090 probe output did not render Verified Exact Hardware Receipt');
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'probe-receipt-desktop.png'), fullPage: false });

    // Stage 3: verify model search inside Customize models + pick Everyday AI -> Stage 4 Install
    const customizeBtn = page.getByRole('button', { name: /Customize models/i }).first();
    await customizeBtn.waitFor({ state: 'visible', timeout: 5000 });
    await customizeBtn.click();
    await page.waitForTimeout(200);
    const searchInput = page.locator('input[type="search"], input[placeholder*="Search"]').first();
    await searchInput.waitFor({ state: 'visible', timeout: 5000 });
    await searchInput.fill('DeepSeek');
    await page.waitForTimeout(250);
    const filteredText = await page.evaluate(() => document.body.innerText);
    if (!filteredText.includes('DeepSeek')) {
      throw new Error('Search for "DeepSeek" did not show DeepSeek models');
    }
    await searchInput.fill('');
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: /Everyday AI/i }).first().click();
    await page.waitForTimeout(350);
    const stage4Visible = await page.locator('#stage-install').isVisible();
    if (!stage4Visible) {
      throw new Error('Selecting Everyday AI did not unlock Stage 4 (#stage-install)');
    }

    // Dark mode toggle test (scroll back to top first so dark hero screenshot is un-scrolled!)
    await page.evaluate(() => window.scrollTo(0, 0));
    const themeBtn = page.locator('button[aria-label*="theme" i], button[aria-label*="dark" i], button[aria-label*="mode" i]').first();
    await themeBtn.click();
    await page.waitForTimeout(250);
    const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    if (!isDark) {
      throw new Error('Clicking theme toggle did not activate .dark class on <html>');
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'home-desktop-dark.png'), fullPage: false });

    await page.goto(`${BASE_URL}/#/model/qwen3-32b`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'model-desktop-dark.png'), fullPage: false });

    // Switch back to light for mobile screenshots (and also capture mobile dark)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);

    const mobileRoutes = [
      { hash: '#/', name: 'home-mobile-dark' },
      { hash: '#/interface', name: 'interface-mobile-dark' },
      { hash: '#/model/qwen3-32b', name: 'model-mobile-dark' },
    ];
    for (const r of mobileRoutes) {
      await page.goto(`${BASE_URL}/${r.hash}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(250);
      const ov = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      if (ov.scrollWidth > ov.innerWidth) {
        throw new Error(
          `Mobile horizontal overflow on ${r.hash}: scrollWidth=${ov.scrollWidth} > innerWidth=${ov.innerWidth}`
        );
      }
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${r.name}.png`), fullPage: false });
    }

    // Mobile light mode
    await themeBtn.click();
    await page.waitForTimeout(250);
    await page.goto(`${BASE_URL}/#/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'home-mobile-light.png'), fullPage: false });
    await page.goto(`${BASE_URL}/#/hardware`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    const hwOv = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    if (hwOv.scrollWidth > hwOv.innerWidth) {
      throw new Error(
        `Mobile horizontal overflow on #/hardware: scrollWidth=${hwOv.scrollWidth} > innerWidth=${hwOv.innerWidth}`
      );
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'hardware-mobile-light.png'), fullPage: false });

    // Mobile 390x844 light-mode overflow checks across secondary routes
    const mobileLightRoutes = [
      { hash: '#/library', name: 'library-mobile-light' },
      { hash: '#/guides', name: 'guides-mobile-light' },
      { hash: '#/compare', name: 'compare-mobile-light' },
      { hash: '#/interface', name: null },
      { hash: '#/glossary', name: null },
    ];
    for (const r of mobileLightRoutes) {
      await page.goto(`${BASE_URL}/${r.hash}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(250);
      const ov = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      if (ov.scrollWidth > ov.innerWidth) {
        throw new Error(
          `Mobile light-mode horizontal overflow on ${r.hash}: scrollWidth=${ov.scrollWidth} > innerWidth=${ov.innerWidth}`
        );
      }
      if (r.name) {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${r.name}.png`), fullPage: false });
      }
    }

    // Verify #/hardware on CPU-only does not show "0 GB" next to "CPU pool" (Task 02 check)
    await page.goto(`${BASE_URL}/#/hardware`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    const cpuOnlyBtn = page.locator('button').filter({ hasText: /CPU[- ]only/i }).first();
    if ((await cpuOnlyBtn.count()) > 0) {
      await cpuOnlyBtn.click();
      await page.waitForTimeout(250);
      const hwBodyText = await page.evaluate(() => document.body.innerText);
      if (/0\s*GB\s*(?:·|\||\/|-|–|\s)*CPU\s*pool/i.test(hwBodyText) || /CPU\s*pool\s*(?:·|\||\/|-|–|:|\s)*0\s*GB/i.test(hwBodyText)) {
        throw new Error(
          'Task 02 check failed on #/hardware: CPU-only preset displays "0 GB" next to "CPU pool"'
        );
      }
    }

    // Verify shared URL hydration opens Stack Cart with Qwen3 8B and LM Studio selected (Task 01 check)
    await page.goto(
      `${BASE_URL}/#/?stack=qwen3-8b,nomic-embed-text-v1-5&ui=lm-studio&hw=apple-m4-pro-24gb`,
      { waitUntil: 'networkidle' }
    );
    await page.waitForTimeout(350);
    const hydratedText = await page.evaluate(() => document.body.innerText);
    const cartOpen =
      (await page.locator('[role="dialog"]').filter({ hasText: /Stack Cart/i }).count()) > 0 ||
      /Stack Cart/i.test(hydratedText);
    if (!cartOpen || !/Qwen3\s*8B/i.test(hydratedText) || !/LM\s*Studio/i.test(hydratedText)) {
      throw new Error(
        'Task 01 check failed: shared URL hydration did not open Stack Cart with Qwen3 8B and LM Studio selected'
      );
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);

    // Verify strict 0px mobile overflow after selecting the longest hardware preset (2× RTX 3090 · 48 GB)
    await page.goto(`${BASE_URL}/#/`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Change active device/ }).click();
    await page.locator('[role="dialog"] button').filter({ hasText: '2× RTX 3090' }).first().click();
    await page.getByRole('button', { name: 'Done' }).click();
    await page.waitForTimeout(150);
    const dualOv = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    if (dualOv.scrollWidth > dualOv.innerWidth) {
      throw new Error(
        `Mobile overflow with 2x RTX 3090 header pill: scrollWidth=${dualOv.scrollWidth} > innerWidth=${dualOv.innerWidth}`
      );
    }

    if (pageErrors.length > 0 || consoleErrors.length > 0) {
      throw new Error([...pageErrors, ...consoleErrors].join('\n'));
    }

    console.log('E2E_VERIFY_PASS: All routes, search, dark mode, desktop & mobile checks passed.');
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error('E2E_VERIFY_FAIL:', err);
  process.exit(1);
});
