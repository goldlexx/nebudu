import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { landingPages } from '../src/i18n/paths.ts';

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

async function checkFooterAlignment(page, width) {
  if (width > 920) return;
  const groups = await page.locator('.footer-link-group').filter({ has: page.locator('.footer-telegram') }).evaluateAll(items => items.map(group => {
    const center = el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
    const icon = group.querySelector('.telegram-icon').getBoundingClientRect();
    const name = group.querySelector('.footer-telegram-name');
    const platform = group.querySelector('.footer-telegram-platform');
    const top = name.getBoundingClientRect().top;
    const bottom = platform.getBoundingClientRect().bottom;
    return {
      name: center(name) - center(group),
      platform: center(platform) - center(group),
      tracker: center(group.lastElementChild) - center(group),
      icon: icon.top + icon.height / 2 - (top + bottom) / 2,
    };
  }));
  assert.equal(groups.length, 2);
  for (const group of groups) for (const [part, offset] of Object.entries(group)) {
    assert(Math.abs(offset) <= 1, `Footer ${part} off-center at ${width}px: ${offset}`);
  }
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

const landingTitles = {
  smoke: 'Track your days without cigarettes',
  drink: 'Track your days without alcohol',
  tyaga: 'Craving support',
  android: 'Android app and widgets',
};

async function checkEnglishLanding(page, route, width, colorScheme) {
  const english = landingPages.en[route];
  const russian = landingPages.ru[route];
  const errors = [];
  page.on('pageerror', recordError);
  try {
    const response = await page.goto(new URL(english, url).href);
    assert.equal(response.status(), 200, english);
    assert.equal((await page.reload()).status(), 200, english);
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await page.waitForFunction((theme) => document.documentElement.dataset.theme === theme, colorScheme);
    assert.equal((await page.locator('h1').innerText()).trim(), landingTitles[route]);
    assert.doesNotMatch((await page.locator('body').innerText()).replaceAll('небуду.рф', ''), /\p{Script=Cyrillic}/u, english);
    await assertViewport(page);
    for (const table of await page.locator('.seo-table-wrap').all()) {
      assert(await table.evaluate((element) => element.scrollWidth <= element.clientWidth), english);
    }
    assert.equal(await page.locator('.logo-link').getAttribute('href'), '/en/');
    assert.equal(await page.getByRole('link', { name: 'Privacy policy', exact: true }).getAttribute('href'), '/en/privacy/');
    assert.equal(await page.locator('.footer a[href="/en/#workspace"]').count(), 1);
    for (const path of Object.values(landingPages.en)) {
      assert.equal(await page.locator(`.footer a[href="${path}"]`).count(), 1);
    }

    if (width <= 920) {
      await page.locator('.dock').waitFor();
      assert.equal(await page.locator('.dock a').first().getAttribute('href'), '/en/');
      await page.locator('.section-strip').waitFor();
    }
    const help = width <= 920 ? page.locator('.dock .go') : page.locator('.site-header .btn-sos');
    await help.focus();
    await page.keyboard.press('Enter');
    const helpDialog = page.locator('dialog[open]');
    await helpDialog.waitFor();
    assert.match(await helpDialog.innerText(), /Breathe in for 4 seconds, out for 6/);
    assert(await helpDialog.evaluate((element) => element.scrollWidth <= element.clientWidth));
    await page.keyboard.press('Escape');
    await helpDialog.waitFor({ state: 'hidden' });
    assert(await help.evaluate((element) => element === document.activeElement));

    if (route === 'smoke' || route === 'drink') {
      assert.equal(await page.locator('.recovery-sources').count(), 1);
      assert.equal(await page.locator('.seo-table').first().locator('tbody tr').count(), 6);
      await page.locator('.recovery-sources summary').click();
      assert.equal(await page.locator('.recovery-sources a').count(), route === 'smoke' ? 3 : 4);
      assert.match(await page.locator('.dot-stats').innerText(), route === 'smoke' ? /\$112/ : /\$70/);
      const telegram = page.locator('.hero-telegram');
      if (route === 'smoke') {
        assert.equal(await telegram.getAttribute('href'), smokeBot);
      } else {
        await telegram.click();
        await helpDialog.waitFor();
        assert.equal(await helpDialog.locator('a').getAttribute('href'), drinkBot);
        assert.match(await helpDialog.innerText(), /stopping alcohol suddenly can be dangerous/);
        await page.keyboard.press('Escape');
      }
    }
    if (route === 'android') {
      assert.equal(await page.locator('.hero-ctas a').first().getAttribute('href'),
        'https://www.rustore.ru/catalog/app/ru.nebudu.app');
      await page.getByRole('button', { name: "I DON'T DRINK", exact: true }).click();
      assert.equal(await page.locator('#widgetTrackLabel').innerText(), "I DON'T DRINK");
      assert.match(await page.locator('#wSaved').innerText(), /\$70/);
    }
    if (route === 'tyaga') {
      assert.equal(await page.locator('.seo-table tbody tr').count(), 4);
      assert.match(await page.locator('.inline-sos-emergency').innerText(), /local emergency number.*EU — 112.*US — 911/);
      assert.equal(await page.locator('.inline-sos-card a').getAttribute('href'), '/en/#workspace/settings');
      if (width === 390 && colorScheme === 'light') {
        await checkEnglishExercises(page);
        const reason = 'More energy for walking';
        await page.locator('.inline-sos-card a').click();
        await page.locator('#reasonInput').fill(reason);
        await page.locator('#addReasonBtn').click();
        await page.getByText('Your reason was saved for this track.').waitFor();
        await page.goto(new URL(english, url).href);
        const reasonItem = page.locator('.inline-sos-card .reasons').getByText(reason);
        await reasonItem.waitFor();
      }
    }
    const faq = page.locator('.faq details').first();
    await faq.locator('summary').click();
    assert(await faq.locator('p').isVisible());
    await assertViewport(page);
    await page.locator('.locale-switch').click();
    assert.equal(new URL(page.url()).pathname, russian);
    assert.equal(await page.locator('html').getAttribute('lang'), 'ru');
    assert.match(await page.locator('h1').innerText(), /\p{Script=Cyrillic}/u);
    await page.locator('.locale-switch').click();
    assert.equal(new URL(page.url()).pathname, english);
    assert.deepEqual(errors, [], english);
  } finally {
    page.off('pageerror', recordError);
  }

  function recordError(error) {
    errors.push(error.message);
  }
}

async function checkEnglishExercises(page) {
  const timer = page.locator('#page-sosTimer');
  const breath = page.locator('#page-breathCircle');
  assert.equal(await timer.innerText(), '05:00');
  await page.locator('#page-startTimerBtn').click();
  await page.locator('#page-breathToggleBtn').click();
  assert.match(await breath.innerText(), /Breathe in/);
  await page.waitForFunction(() => document.querySelector('#page-sosTimer').textContent !== '05:00');
  await page.locator('#page-pauseTimerBtn').click();
  const paused = await timer.innerText();
  assert.equal(await page.locator('#page-startTimerBtn').innerText(), 'Resume');
  await page.waitForFunction(() => document.querySelector('#page-breathCircle').textContent === 'Breathe out');
  assert.equal(await timer.innerText(), paused);
  await page.locator('#page-startTimerBtn').click();
  await page.waitForFunction((time) => document.querySelector('#page-sosTimer').textContent !== time, paused);
  await page.locator('#page-resetTimerBtn').click();
  assert.equal(await timer.innerText(), '05:00');
  await page.locator('#page-breathToggleBtn').click();
  assert.equal(await breath.innerText(), 'Pause');
}

async function checkAuditScenarios(context) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // 1. Direct index.html routes + reload without hydration errors
  const indexRoutes = [
    ['/en/quit-smoking/index.html', 'en', 'Track your days without cigarettes'],
    ['/en/android/index.html', 'en', 'Android app and widgets'],
    ['/ne-kuryu/index.html', 'ru', 'Счётчик дней без сигарет'],
    ['/android/index.html', 'ru', 'Android-приложение и виджеты'],
  ];
  for (const [routePath, expectedLang, expectedH1] of indexRoutes) {
    await page.goto(new URL(routePath, url).href);
    assert.equal(await page.locator('html').getAttribute('lang'), expectedLang, routePath);
    assert.equal((await page.locator('h1').innerText()).trim(), expectedH1, routePath);
    await page.reload();
    assert.equal((await page.locator('h1').innerText()).trim(), expectedH1, `Reload ${routePath}`);
  }

  // 2. RU craving page diary link goes directly to #workspace/diary
  await page.goto(new URL('/tyaga/', url).href);
  assert.equal(await page.getByRole('link', { name: 'Перейти в дневник' }).getAttribute('href'), '/#workspace/diary');
  await page.getByRole('link', { name: 'Перейти в дневник' }).click();
  await page.waitForURL(/#workspace\/diary$/);
  assert.equal(await page.locator('#tab-diary').getAttribute('aria-selected'), 'true');

  // 3. Footer drink Telegram opens confirmation dialog in RU and EN
  for (const homePath of ['/', '/en/']) {
    await page.goto(new URL(homePath, url).href);
    await page.locator('.footer .footer-link-btn').click();
    const dlg = page.locator('.telegram-dialog[open]');
    await dlg.waitFor();
    assert.equal(await dlg.locator('a').getAttribute('href'), drinkBot);
    await page.keyboard.press('Escape');
    await dlg.waitFor({ state: 'hidden' });
  }

  // 4. Shared SOS timer across inline card, SOS dialog, and RU/EN switch
  await page.goto(new URL('/en/craving-support/', url).href);
  await page.locator('#page-startTimerBtn').click();
  await page.waitForFunction(() => document.querySelector('#page-sosTimer')?.textContent !== '05:00');
  await page.locator('.site-header .btn-sos').click();
  const sosDlg = page.locator('#sosDialog[open]');
  await sosDlg.waitFor();
  const dialogTime = await sosDlg.locator('#sosTimer').innerText();
  assert.notEqual(dialogTime, '05:00');
  await sosDlg.locator('#pauseTimerBtn').click();
  const pausedTime = await sosDlg.locator('#sosTimer').innerText();
  await page.keyboard.press('Escape');
  await sosDlg.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#page-sosTimer').innerText(), pausedTime);
  await page.locator('.locale-switch').click();
  await page.waitForURL(/\/tyaga\/$/);
  assert.equal(await page.locator('#page-sosTimer').innerText(), pausedTime);
  await page.locator('#page-resetTimerBtn').click();

  // 5. Track preservation across /ne-pyu/ -> personal space -> even with saved smoke data
  await page.goto(new URL('/#workspace', url).href);
  const startForm = page.locator('#personalStartForm');
  await startForm.locator('input[type=date]').fill('2026-12-01');
  await startForm.locator('input[type=time]').fill('09:00');
  await page.locator('#startCounterBtn').click();
  await page.locator('#personalActiveCounter').waitFor();
  await page.goto(new URL('/ne-pyu/', url).href);
  await page.getByRole('link', { name: 'Открыть на сайте' }).click();
  await page.waitForURL(/#workspace$/);
  await page.waitForFunction(() => document.documentElement.dataset.track === 'drink');
  assert.equal(await page.locator('#workspace .seg button[aria-pressed="true"]').innerText(), 'НЕ ПЬЮ');

  // 6. EN header at 921px & 944px stays single-line with no overflow
  for (const w of [921, 944]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(new URL('/en/quit-smoking/', url).href);
    const headerBox = await page.locator('.site-header').boundingBox();
    assert(headerBox.height <= 80, `Header wrapped at ${w}px: height=${headerBox.height}`);
    await assertViewport(page);
  }

  // 7. A full reset clears local context and analytics in both open tabs.
  await page.goto(new URL('/#workspace/settings', url).href);
  await page.locator('#toggleDeleteAllBtn').waitFor();
  const second = await context.newPage();
  try {
    await second.goto(new URL('/#workspace/settings', url).href);
    await second.locator('#toggleDeleteAllBtn').waitFor();
    await second.waitForFunction(() => !document.querySelector('#toggleDeleteAllBtn')?.disabled);
    const keys = ['nebudu.workspace-track-intent.v1', 'nebudu.context-track.v1', 'nebudu.demo-track.v1', 'nebudu.sos-timer.v1'];
    for (const tab of [page, second]) {
      await tab.evaluate((keys) => {
        for (const key of keys) sessionStorage.setItem(key, 'drink');
        localStorage.setItem('nebudu.analytics-consent.v1', 'allowed');
      }, keys);
    }
    await page.locator('#toggleDeleteAllBtn').click();
    await page.locator('#confirmDeleteAllBtn').click();
    for (const tab of [page, second]) {
      await tab.waitForFunction((keys) =>
        keys.every(key => sessionStorage.getItem(key) === null) &&
        localStorage.getItem('nebudu.analytics-consent.v1') === 'denied', keys);
    }
    await page.locator('#dataStatusMessage').waitFor();
    await page.reload();
    await page.waitForFunction(() => localStorage.getItem('nebudu.analytics-consent.v1') === 'denied');
  } finally {
    await second.close();
  }

  assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`);
  await page.close();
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
        await checkFooterAlignment(page, width);
        await checkDirections(page);
        if ([320, 390, 768, 1440].includes(width)) {
          for (const route of Object.keys(landingPages.en)) {
            await checkEnglishLanding(page, route, width, colorScheme);
          }
        }
        await assertViewport(page);
        console.log(`Mobile UX ${width}×${height} ${colorScheme}: passed`);
      }
      if (colorScheme === 'light') {
        await checkAuditScenarios(context);
        console.log('Audit scenarios (index.html, shared timer, track intent, RU diary, footer Telegram, EN header): passed');
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  await server?.close();
}
