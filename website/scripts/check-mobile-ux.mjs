import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { SITE_URL, CHROME_CDP } = process.env;
const server = SITE_URL ? null : await preview({ preview: { host: '127.0.0.1' } });
const url = SITE_URL ?? server.resolvedUrls.local[0];
const sizes = [[320, 700], [360, 800], [375, 812], [390, 844], [430, 932], [768, 1024], [1440, 900]];
const smokeBot = 'https://t.me/ne_kuryu_progress_bot';
const drinkBot = 'https://t.me/happy_without_alcohol_bot';
let browser;

async function assertViewport(page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.equal(scrollWidth, clientWidth);
}

async function checkDemoAndDock(page, width) {
  const dock = page.locator('.dock');
  const headerHelp = page.locator('.site-header .btn-sos');
  await dock.waitFor({ state: 'hidden' });
  await headerHelp.waitFor();
  assert.equal(await page.evaluate(() => scrollY), 0);

  if (width <= 920) {
    const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.locator('.dot-wrap').evaluate((counter) => counter.scrollIntoView({ block: 'center' }));
    await dock.waitFor({ state: 'hidden' });
    const counter = await page.locator('.dot-wrap').boundingBox();
    const header = await page.locator('.site-header').boundingBox();
    const viewport = page.viewportSize();
    assert(counter.y >= header.y + header.height && counter.y + counter.height <= viewport.height);

    await page.locator('#tracker').evaluate((demo) => {
      window.scrollBy({ top: demo.getBoundingClientRect().bottom + 4 });
    });
    await dock.waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), scrollHeight);
    const panel = await dock.boundingBox();
    assert(Math.abs(panel.y + panel.height - viewport.height) <= 1);
    await dock.locator('.go').focus();
    await page.evaluate(() => scrollTo(0, 0));
    await dock.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.matches('.site-header .btn-sos'));
    assert.equal(await page.evaluate(() => scrollY), 0);
  } else {
    await page.locator('.manifest').evaluate((manifest) => manifest.scrollIntoView());
    await dock.waitFor({ state: 'hidden' });
    await headerHelp.waitFor();
    await page.evaluate(() => scrollTo(0, 0));
  }
}

async function checkHelp(page, width) {
  const help = page.locator('.site-header .btn-sos');
  const dialog = page.locator('#sosDialog');
  await help.focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  const body = dialog.locator('.d-body');
  const warning = dialog.locator('.d-emergency');
  const summary = dialog.getByText('Важная информация', { exact: true });
  const scroll = await body.boundingBox();
  const notice = await warning.boundingBox();
  assert.match(await warning.textContent(), /112/);
  assert(scroll.y + scroll.height <= notice.y + 0.5);
  if (width <= 430) {
    const heading = await summary.boundingBox();
    assert(heading.y + heading.height <= scroll.y + scroll.height,
      `The initial information row is clipped at ${width}px (row ends at ${heading.y + heading.height}, body ends at ${scroll.y + scroll.height})`);
  }
  await page.waitForFunction(() => document.activeElement?.id === 'closeSos');
  for (let index = 0; index < 5; index++) {
    await page.keyboard.press('Tab');
    if (await summary.evaluate((element) => element === document.activeElement)) break;
  }
  assert(await summary.evaluate((element) => element === document.activeElement));
  await page.keyboard.press('Enter');
  assert(await summary.evaluate((element) => element.closest('details').open));
  const expandedNotice = await warning.boundingBox();
  await body.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  assert.deepEqual(await warning.boundingBox(), expandedNotice);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert(await help.evaluate((element) => element === document.activeElement));
}

async function checkManifest(page, width) {
  const rows = await page.locator('.manifest li').evaluateAll((items) => {
    const rows = new Map();
    for (const item of items) {
      const top = Math.round(item.getBoundingClientRect().top);
      rows.set(top, (rows.get(top) ?? 0) + 1);
    }
    return [...rows.values()];
  });
  if (width <= 410) assert.deepEqual(rows, [2, 2, 1]);
  if (width === 430) {
    assert(rows.length <= 3 && rows.slice(0, -1).every((count) => count >= 2),
      `Unbalanced promise wrapping at ${width}px: ${rows.join('+')}`);
  }
  assert.equal(rows.reduce((total, row) => total + row, 0), 5);
}

async function checkDirections(page) {
  const stage = page.locator('#tracker .stage');
  const smoke = stage.getByRole('button', { name: 'НЕ КУРЮ', exact: true });
  const drink = stage.getByRole('button', { name: 'НЕ ПЬЮ', exact: true });
  const telegram = page.locator('.hero-telegram');
  assert.equal(await smoke.getAttribute('aria-pressed'), 'true');
  assert.equal(await telegram.getAttribute('href'), smokeBot);
  assert.match(await telegram.innerText(), /НЕ КУРЮ/);
  await drink.click();
  assert.equal(await drink.getAttribute('aria-pressed'), 'true');
  assert.match(await telegram.innerText(), /НЕ ПЬЮ/);
  await telegram.focus();
  await page.keyboard.press('Enter');
  const dialog = page.locator('.telegram-dialog');
  await dialog.waitFor();
  assert.equal(await dialog.getByRole('link').getAttribute('href'), drinkBot);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert(await telegram.evaluate((element) => element === document.activeElement));
  await smoke.focus();
  await page.keyboard.press('Space');
  assert.equal(await smoke.getAttribute('aria-pressed'), 'true');
  assert.equal(await telegram.getAttribute('href'), smokeBot);
  assert.match(await telegram.innerText(), /НЕ КУРЮ/);
}

try {
  browser = CHROME_CDP ? await chromium.connectOverCDP(CHROME_CDP) : await chromium.launch();
  for (const colorScheme of ['light', 'dark']) {
    const context = await browser.newContext({ colorScheme, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const response = await page.goto(url);
        assert.equal(response.status(), 200);
        await page.waitForFunction((theme) => document.documentElement.dataset.theme === theme, colorScheme);
        await assertViewport(page);
        await checkDemoAndDock(page, width);
        await checkHelp(page, width);
        await checkManifest(page, width);
        await checkDirections(page);
        await assertViewport(page);
        console.log(`Mobile UX ${width}×${height} ${colorScheme}: passed`);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  await server?.close();
}
