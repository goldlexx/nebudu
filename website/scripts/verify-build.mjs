import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { landingPages, languageRoots, localeHref, ruLandingPages, siteOrigin } from '../src/i18n/paths.ts';
import { getMessage } from '../src/i18n/locale.ts';
import { RECOVERY_DATA } from '../src/content/siteContent.ts';

function parseJsonLdNodes(html, path) {
  const [, schema] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) ?? [];
  assert.ok(schema, `Missing JSON-LD on ${path}`);
  const parsed = JSON.parse(schema);
  return Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed];
}

export async function verifyBuild() {
  const keys = Object.keys(languageRoots);
  const sitemap = await readFile('dist/sitemap.xml', 'utf8');
  const seenTitles = new Set();

  for (const language of keys) {
    for (const page of ['home', 'privacy']) {
      const path = localeHref(language, page);
      const html = await readFile('dist' + path + 'index.html', 'utf8');
      const canonical = siteOrigin + path;
      const title = getMessage(page === 'home' ? 'App.homeTitle' : 'static.privacyTitle', language);
      const description = getMessage(page === 'home' ? 'static.homeDescription' : 'static.privacyDescription', language);
      assert.ok(html.includes(`<html lang="${language}" translate="no"`), path);
      assert.ok(html.includes(`<title>${title}</title>`), path);
      assert.ok(html.includes(`name="description" content="${description}"`), path);
      assert.ok(html.includes(`rel="canonical" href="${canonical}"`), path);
      assert.ok(html.includes(`property="og:url" content="${canonical}"`), path);
      assert.ok(html.includes(`name="twitter:title" content="${title}"`), path);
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
    const canonical = siteOrigin + path;
    assert.ok(html.includes('<html lang="ru" translate="no"'), path);
    if (landingPages.en[landingKey] !== '/en' + path) {
      assert.equal(existsSync('dist/en' + path + 'index.html'), false, `Unexpected EN clone for ${path}`);
    }
    const [, title] = html.match(/<title>([\s\S]*?)<\/title>/) ?? [];
    const [, description] = html.match(/<meta name="description" content="([^"]*)"/) ?? [];
    assert.ok(title && !seenTitles.has(title), `Duplicate or missing title on ${path}`);
    seenTitles.add(title);
    assert.ok(description && description.length <= 160, `Description missing or too long on ${path}`);
    assert.ok(html.includes(`rel="canonical" href="${canonical}"`), path);
    assert.ok(html.includes(`property="og:url" content="${canonical}"`), path);
    assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), path);
    assert.doesNotMatch(html, /hreflang=/, `Unexpected hreflang on RU landing ${path}`);
    const nodes = parseJsonLdNodes(html, path);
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
    const ruPath = localeHref('ru', page);
    const ruHtml = await readFile('dist' + ruPath + 'index.html', 'utf8');
    assert.ok(html.includes('<html lang="en" translate="no"'), path);
    assert.ok(html.includes('<h1') && html.includes('<table class="seo-table"'), path);
    assert.match(html, new RegExp('href="' + ruPath + '" hreflang="ru"', 'i'), path);
    assert.match(ruHtml, new RegExp('href="' + path + '" hreflang="en"', 'i'), ruPath);
    assert.ok(html.includes('<noscript>') && html.includes('</noscript>'), path);
    assert.doesNotMatch(html.replace(/Русский|небуду\.рф/g, ''), /\p{Script=Cyrillic}/u, path);
    assert.doesNotMatch(html, /\{\{[\w.]+\}\}/, path);
  }

  const indexNowKey = await readFile('dist/c6823a862b875edebf3c2b42c5e47fe5.txt', 'utf8');
  assert.equal(indexNowKey.trim(), 'c6823a862b875edebf3c2b42c5e47fe5', 'IndexNow key mismatch');

  const lastmodValues = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
  assert.equal(lastmodValues.length, 8, 'Expected 8 lastmod tags in sitemap.xml');
  for (const date of lastmodValues) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/, `Invalid sitemap lastmod date: ${date}`);
  }

  const [ru, en] = await Promise.all(['dist/privacy/index.html', 'dist/en/privacy/index.html']
    .map(file => readFile(file, 'utf8')));
  const article = html => html.match(/<article\b[\s\S]*?<\/article>/)?.[0];
  const elementOrder = html => [...article(html).matchAll(/<(h[1-3]|p|li)(?:\s|>)/g)].map(match => match[1]);
  const externalLinks = html => [...article(html).matchAll(/href="((?:https:|mailto:)[^"]+)"/g)].map(match => match[1]);
  assert.equal(elementOrder(ru).length, 33);
  assert.deepEqual(elementOrder(ru), elementOrder(en));
  assert.deepEqual(externalLinks(ru), externalLinks(en));
  console.log('Verified prerender, localized metadata, localized landing pages, sitemap, JSON-LD, IndexNow key and social images across all pages.');
}
