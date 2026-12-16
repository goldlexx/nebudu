import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { landingPages, languageRoots, localeHref, ruLandingPages, siteOrigin } from '../src/i18n/paths.ts';
import { getMessage } from '../src/i18n/locale.ts';
import { RECOVERY_DATA } from '../src/content/siteContent.ts';
import { englishLandingSeo } from '../src/i18n/landingSeo.ts';

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}
function getHead(html, path) {
  const [, head] = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i) ?? [];
  assert.ok(head, `Missing document head on ${path}`);
  return head;
}

function parseJsonLdNodes(html, path) {
  const [, schema] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) ?? [];
  assert.ok(schema, `Missing JSON-LD on ${path}`);
  const parsed = JSON.parse(schema);
  return Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed];
}

export async function verifyBuild() {
  const keys = Object.keys(languageRoots);
  const sitemap = await readFile('dist/sitemap.xml', 'utf8');
  const robots = await readFile('dist/robots.txt', 'utf8');
  assert.match(robots, /User-agent:\s*\*/);
  assert.match(robots, /Allow:\s*\//);
  assert.ok(robots.includes(`Sitemap: ${siteOrigin}/sitemap.xml`), 'robots.txt must advertise the canonical sitemap');
  await readFile('dist/og-card-en.png');
  const seenTitles = new Set();

  for (const language of keys) {
    for (const page of ['home', 'privacy']) {
      const path = localeHref(language, page);
      const html = await readFile('dist' + path + 'index.html', 'utf8');
      const canonical = siteOrigin + path;
      const title = getMessage(page === 'home' ? 'App.homeTitle' : 'static.privacyTitle', language);
      const escapedTitle = escapeHtml(title);
      const description = getMessage(page === 'home' ? 'static.homeDescription' : 'static.privacyDescription', language);
      const escapedDescription = escapeHtml(description);
      assert.ok(html.includes(`<html lang="${language}" translate="no"`), path);
      if (page === 'privacy') assert.ok(html.includes('id="telegram-bots"'), `Missing Telegram privacy section on ${path}`);
      if (page === 'home') assert.doesNotMatch(html, /id="telegram-bots"/, `Telegram privacy section must stay off the homepage: ${path}`);
      assert.ok(html.includes(`<title>${escapedTitle}</title>`), path);
      assert.ok(html.includes(`name="description" content="${escapedDescription}"`), path);
      assert.ok(html.includes(`rel="canonical" href="${canonical}"`), path);
      assert.ok(html.includes(`property="og:url" content="${canonical}"`), path);
      assert.ok(html.includes(`name="twitter:title" content="${escapedTitle}"`), path);
      assert.ok(html.includes(`name="twitter:description" content="${escapedDescription}"`), path);
      assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), path);
      seenTitles.add(title);
      for (const tag of [...keys, 'x-default']) {
        assert.ok(html.includes(`hreflang="${tag}" href="${siteOrigin}${localeHref(tag === 'x-default' ? 'ru' : tag, page)}"`), path);
      }
      const nodes = parseJsonLdNodes(html, path);
      assert.ok(nodes.some((node) => node.url === canonical && node.inLanguage === language), `JSON-LD node missing for ${path}`);
      const [, image] = html.match(/property="og:image" content="[^\/]+\/\/[^/]+(\/[^"]+)"/) ?? [];
      assert.ok(image, path);
      await readFile('dist' + image);
      assert.doesNotMatch(html, /\{\{[\w.]+\}\}/, path);
      if (page === 'home') {
        assert.ok(html.includes('id="homeTitle"') && html.includes('id="recoveryGrid"') && html.includes('id="recoveryGridDrink"'), path);
        assert.ok(html.includes('property="og:locale:alternate"'), path);
        const smokeMatch = html.match(/id="recoveryGrid"[^>]*>([\s\S]*?)<\/ol>/);
        const drinkMatch = html.match(/id="recoveryGridDrink"[^>]*>([\s\S]*?)<\/ol>/);
        assert.equal((smokeMatch?.[1].match(/<li\b/g) ?? []).length, 6, `Smoke stages count on ${path}`);
        assert.equal((drinkMatch?.[1].match(/<li\b/g) ?? []).length, 6, `Drink stages count on ${path}`);
      }
      if (language === 'en') {
        assert.doesNotMatch(
          html.replace(/Не буду\.|НЕ КУРЮ|НЕ ПЬЮ|небуду\.рф|Русский/g, ''),
          /\p{Script=Cyrillic}/u, path,
        );
      }
    }
  }

  for (const [landingKey, path] of Object.entries(ruLandingPages)) {
    const html = await readFile('dist' + path + 'index.html', 'utf8');
    const head = getHead(html, path);
    const canonical = siteOrigin + path;
    const englishCanonical = siteOrigin + landingPages.en[landingKey];
    assert.ok(html.includes('<html lang="ru" translate="no"'), path);
    if (landingPages.en[landingKey] !== '/en' + path) {
      assert.equal(existsSync('dist/en' + path + 'index.html'), false, `Unexpected EN clone for ${path}`);
    }
    const [, title] = html.match(/<title>([\s\S]*?)<\/title>/) ?? [];
    const [, description] = html.match(/<meta name="description" content="([^"]*)"/) ?? [];
    assert.ok(title && !seenTitles.has(title), `Duplicate or missing title on ${path}`);
    seenTitles.add(title);
    assert.ok(description && description.length <= 160, `Description missing or too long on ${path}`);
    if (landingKey === 'smoke') assert.match(description, /Личные записи хранятся в браузере/);
    assert.ok(head.includes(`rel="canonical" href="${canonical}"`), path);
    assert.ok(head.includes(`property="og:url" content="${canonical}"`), path);
    assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), path);
    assert.ok(head.includes(`hreflang="ru" href="${canonical}"`), `Missing RU hreflang in head on ${path}`);
    assert.ok(head.includes(`hreflang="en" href="${englishCanonical}"`), `Missing EN hreflang in head on ${path}`);
    assert.ok(head.includes(`hreflang="x-default" href="${canonical}"`), `Missing x-default hreflang in head on ${path}`);
    const nodes = parseJsonLdNodes(head, path);
    assert.ok(nodes.some((node) => node.url === canonical && node.inLanguage === 'ru'), `WebPage JSON-LD missing for ${path}`);
    assert.ok(nodes.some((node) => node['@type'] === 'BreadcrumbList'), `BreadcrumbList JSON-LD missing for ${path}`);
    assert.ok(html.includes('<h1'), `Missing H1 on ${path}`);
    assert.ok(html.includes('<table class="seo-table"'), `Missing semantic table on ${path}`);
    assert.doesNotMatch(html, /\{\{[\w.]+\}\}/, path);

    if (landingKey === 'smoke' || landingKey === 'drink') {
      for (const stage of RECOVERY_DATA[landingKey]) {
        assert.ok(html.includes(stage.title), `Missing stage "${stage.title}" on ${path}`);
      }
      if (landingKey === 'drink') {
        assert.ok(html.includes(getMessage('siteContent.alcoholWarning', 'ru')), `Missing alcohol warning on ${path}`);
      }
    }
  }

  for (const [page, path] of Object.entries(landingPages.en)) {
    const html = await readFile('dist' + path + 'index.html', 'utf8');
    const head = getHead(html, path);
    const ruPath = localeHref('ru', page);
    const canonical = siteOrigin + path;
    const title = getMessage('static.landing.' + page + 'Title', 'en');
    const description = englishLandingSeo[page].description;
    const escapedTitle = escapeHtml(title);
    const image = siteOrigin + '/og-card-en.png';
    const ruHtml = await readFile('dist' + ruPath + 'index.html', 'utf8');
    const ruHead = getHead(ruHtml, ruPath);
    assert.ok(html.includes('<html lang="en" translate="no"'), path);
    assert.ok(title && !seenTitles.has(title), `Duplicate or missing English landing title on ${path}`);
    assert.ok(title.length <= 60, `English title is too long on ${path}: ${title}`);
    seenTitles.add(title);
    assert.ok(description.length >= 100 && description.length <= 160, `English meta description length is outside 100–160 characters on ${path}`);
    assert.match(title, page === 'smoke' ? /quit smoking/i : page === 'drink' ? /sober day counter/i : page === 'tyaga' ? /craving support/i : /android app/i, `Search intent missing from title on ${path}`);
    assert.ok(head.includes(`<title>${escapedTitle}</title>`), path);
    assert.ok(head.includes(`name="description" content="${description}"`), path);
    assert.ok(head.includes(`rel="canonical" href="${canonical}"`), path);
    assert.equal((head.match(/<link rel="canonical"/g) ?? []).length, 1, `Expected one canonical link on ${path}`);
    assert.doesNotMatch(head, /name="robots"[^>]*noindex/i, `English landing page must remain indexable: ${path}`);
    assert.ok(head.includes(`property="og:title" content="${escapedTitle}"`), path);
    assert.ok(head.includes(`property="og:description" content="${description}"`), path);
    assert.ok(head.includes(`property="og:url" content="${canonical}"`), path);
    assert.ok(head.includes(`property="og:image" content="${image}"`), path);
    assert.ok(head.includes(`property="og:image:alt" content="${escapeHtml(englishLandingSeo[page].imageAlt)}"`), path);
    assert.ok(head.includes(`name="twitter:image:alt" content="${escapeHtml(englishLandingSeo[page].imageAlt)}"`), path);
    assert.ok(head.includes('property="og:locale" content="en_GB"'), path);
    assert.ok(head.includes('property="og:locale:alternate" content="ru_RU"'), path);
    assert.ok(head.includes(`name="twitter:title" content="${escapedTitle}"`), path);
    assert.ok(head.includes(`name="twitter:description" content="${description}"`), path);
    assert.ok(head.includes(`name="twitter:image" content="${image}"`), path);
    assert.ok(head.includes(`hreflang="en" href="${canonical}"`), path);
    assert.ok(head.includes(`hreflang="ru" href="${siteOrigin + ruPath}"`), path);
    assert.ok(head.includes(`hreflang="x-default" href="${siteOrigin + ruPath}"`), path);
    assert.ok(ruHead.includes(`hreflang="en" href="${canonical}"`), ruPath);
    assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), path);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `Expected exactly one H1 on ${path}`);
    assert.ok(html.includes('<table class="seo-table"'), path);
    assert.match(html, new RegExp('href="' + ruPath + '" hreflang="ru"', 'i'), path);
    assert.match(ruHtml, new RegExp('href="' + path + '" hreflang="en"', 'i'), ruPath);
    assert.ok(html.includes('<noscript>') && html.includes('</noscript>'), path);
    const nodes = parseJsonLdNodes(head, path);
    assert.ok(nodes.some((node) => node.url === canonical && node.inLanguage === 'en' && node.isPartOf?.['@id'] === siteOrigin + '/en/#website'), `English WebPage JSON-LD missing localized website reference on ${path}`);
    assert.ok(nodes.some((node) => node['@type'] === 'BreadcrumbList'), `BreadcrumbList JSON-LD missing on ${path}`);
    if (page === 'android') {
      const app = nodes.find((node) => node['@type'] === 'SoftwareApplication');
      assert.ok(app?.installUrl, path);
      assert.equal(app.applicationCategory, 'LifestyleApplication', path);
      assert.ok(app.description && app.featureList?.length >= 4, path);
      assert.equal(app.offers?.price, '0', path);
    }
    assert.doesNotMatch(html.replace(/Русский|небуду\.рф/g, ''), /\p{Script=Cyrillic}/u, path);
    assert.doesNotMatch(html, /\{\{[\w.]+\}\}/, path);
  }

  const indexNowKey = await readFile('dist/c6823a862b875edebf3c2b42c5e47fe5.txt', 'utf8');
  assert.equal(indexNowKey.trim(), 'c6823a862b875edebf3c2b42c5e47fe5', 'IndexNow key mismatch');

  const lastmodValues = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
  assert.equal(lastmodValues.length, 12, 'Expected 12 lastmod tags in sitemap.xml');
  assert.equal((sitemap.match(/<loc>/g) ?? []).length, 12, 'Expected 12 canonical URLs in sitemap.xml');
  assert.ok(sitemap.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'), 'Missing XHTML namespace in sitemap.xml');
  const sitemapEntries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
  const canonicalUrls = new Set(sitemapEntries.map((entry) => entry.match(/<loc>([^<]+)<\/loc>/)?.[1]));
  assert.equal(canonicalUrls.size, 12, 'Expected 12 unique sitemap URLs');
  for (const page of ['home', 'privacy', ...Object.keys(landingPages.en)]) {
    const russianUrl = siteOrigin + localeHref('ru', page);
    const englishUrl = siteOrigin + localeHref('en', page);
    for (const canonical of [russianUrl, englishUrl]) {
      const entry = sitemapEntries.find((item) => item.includes(`<loc>${canonical}</loc>`));
      assert.ok(entry, `Missing sitemap entry: ${canonical}`);
      assert.equal((entry.match(/<xhtml:link\b/g) ?? []).length, 3, canonical);
      for (const [lang, target] of [['ru', russianUrl], ['en', englishUrl], ['x-default', russianUrl]]) {
        assert.ok(entry.includes(`<xhtml:link rel="alternate" hreflang="${lang}" href="${target}" />`), canonical);
      }
    }
  }
  for (const date of lastmodValues) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/, `Invalid sitemap lastmod date: ${date}`);
  }

  const [ru, en] = await Promise.all(['dist/privacy/index.html', 'dist/en/privacy/index.html']
    .map(file => readFile(file, 'utf8')));
  const article = html => html.match(/<article\b[\s\S]*?<\/article>/)?.[0];
  const elementOrder = html => [...article(html).matchAll(/<(h[1-3]|p|li)(?:\s|>)/g)].map(match => match[1]);
  const externalLinks = html => [...article(html).matchAll(/href="((?:https:|mailto:)[^"]+)"/g)].map(match => match[1]);
  assert.equal(elementOrder(ru).length, 41);
  assert.deepEqual(elementOrder(ru), elementOrder(en));
  assert.deepEqual(externalLinks(ru), externalLinks(en));
  assert.match(article(ru), /sessionStorage/);
  assert.match(article(en), /sessionStorage/);
  assert.match(article(ru), /Полный сброс/);
  assert.match(article(en), /A full website reset/);
  assert.doesNotMatch(article(ru), /\/delete\b/);
  assert.doesNotMatch(article(en), /\/delete\b/);
  assert.match(ru, /контактам, указанным в разделе 4/);
  assert.match(en, /contact details in Section 4/);
  assert.match(ru, /резервные копии Cloudflare D1 могут сохраняться/i);
  assert.match(en, /Cloudflare D1 backups may remain/i);
  assert.ok(externalLinks(ru).includes('https://t.me/happy_without_alcohol_bot'));
  console.log('Verified prerender, localized metadata, Telegram privacy section placement, localized landing pages, sitemap, JSON-LD, IndexNow key and social images across all pages.');
}
