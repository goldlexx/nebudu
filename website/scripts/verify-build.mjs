import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { languageRoots, localeHref, siteOrigin } from '../src/i18n/paths.ts';
import { getMessage } from '../src/i18n/locale.ts';

export async function verifyBuild() {
  const keys = Object.keys(languageRoots);
  const sitemap = await readFile('dist/sitemap.xml', 'utf8');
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
      for (const tag of [...keys, 'x-default']) {
        assert.ok(html.includes(`hreflang="${tag}" href="${siteOrigin}${localeHref(tag === 'x-default' ? 'ru' : tag, page)}"`), path);
      }
      const [, schema] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) ?? [];
      assert.ok(schema, path);
      assert.equal(JSON.parse(schema).inLanguage, language, path);
      assert.equal(JSON.parse(schema).url, canonical, path);
      const [, image] = html.match(/property="og:image" content="[^\/]+\/\/[^/]+(\/[^"]+)"/) ?? [];
      assert.ok(image, path);
      await readFile('dist' + image);
      assert.doesNotMatch(html, /\{\{[\w.]+\}\}/, path);
      if (page === 'home') assert.ok(html.includes('id="homeTitle"') && html.includes('id="recoveryGrid"'), path);
      if (language === 'en') {
        assert.doesNotMatch(
          html.replace(/Не буду\.|НЕ КУРЮ|НЕ ПЬЮ|небуду\.рф|Русский/g, ''),
          /\p{Script=Cyrillic}/u, path,
        );
      }
    }
  }
  const [ru, en] = await Promise.all(['dist/privacy/index.html', 'dist/en/privacy/index.html']
    .map(file => readFile(file, 'utf8')));
  const article = html => html.match(/<article\b[\s\S]*?<\/article>/)?.[0];
  const elementOrder = html => [...article(html).matchAll(/<(h[1-3]|p|li)(?:\s|>)/g)].map(match => match[1]);
  const externalLinks = html => [...article(html).matchAll(/href="((?:https:|mailto:)[^"]+)"/g)].map(match => match[1]);
  assert.equal(elementOrder(ru).length, 33);
  assert.deepEqual(elementOrder(ru), elementOrder(en));
  assert.deepEqual(externalLinks(ru), externalLinks(en));
  console.log('Verified prerender, localized metadata, sitemap, social images and privacy structure for all four pages.');
}
