import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { getLocale, getMessage } from './src/i18n/locale';
import { alternateLanguage, defaultLanguage, landingPageForPath, landingPages, languageForPath, languageRoots, localeHref, siteOrigin, type LandingPageKey, type Language, type LocalizedPage } from './src/i18n/paths';
import { privacyRu } from './src/i18n/locales/ru/privacy';
import { privacyEn } from './src/i18n/locales/en/privacy';
import { RUSTORE_APP_URL, TELEGRAM_SMOKE_BOT } from './src/content/siteContent';

const privacyDocuments = { ru: privacyRu, en: privacyEn } satisfies Record<Language, string>;
const socialImages = { ru: '/og-card.png', en: '/og-card-en.png' } satisfies Record<Language, string>;
const htmlEntries = { 'index.html': 'home', 'privacy/index.html': 'privacy' } as const;

const englishLandingEntry = 'landing-en.html';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]!);

function localizeHtml(html: string, language: Language, page: LocalizedPage) {
  const alternate = alternateLanguage(language);
  const title = getMessage(page === 'home' ? 'App.homeTitle' : 'static.privacyTitle', language);
  const canonical = siteOrigin + localeHref(language, page);
  const tokens: Record<string, string> = {
    language,
    socialLocale: getLocale(language).replace('-', '_'),
    alternateSocialLocale: getLocale(alternate).replace('-', '_'),
    canonical,
    homePath: localeHref(language),
    socialImage: siteOrigin + socialImages[language],
    switchHref: localeHref(alternate, page),
    switchLanguage: alternate,
    switchCode: alternate.toUpperCase(),
    switchName: getMessage(`LanguageSwitch.${alternate}`, language)!,
    switchLabel: getMessage('LanguageSwitch.label', language)!,
  };
  if (language === 'en') {
    html = html.replace(/<picture data-wordmark>[\s\S]*?<\/picture>/g, (picture) => picture
      .replace(/srcset="[^"]+"/, 'srcset="/brand/logo-en-dark.svg"')
      .replace(/src="[^"]+"/, 'src="/brand/logo-en-light.svg"'));
  }
  return html.replace(/\{\{([\w.]+)\}\}/g, (_token, key: string) => {
    if (key === 'privacyBody') return privacyDocuments[language];
    if (key === 'alternates') {
      return [...Object.keys(languageRoots), 'x-default'].map((tag) => {
        const path = localeHref(tag === 'x-default' ? defaultLanguage : tag as Language, page);
        return `<link rel="alternate" hreflang="${tag}" href="${siteOrigin}${path}" />`;
      }).join('\n    ');
    }
    if (key === 'jsonBrand') {
      return JSON.stringify(getMessage('BrandMark.name', language)).slice(1, -1).replace(/</g, '\\u003c');
    }
    if (key === 'jsonTitle') {
      return JSON.stringify(title).slice(1, -1).replace(/</g, '\\u003c');
    }
    const message = tokens[key] ?? getMessage(key, language);
    if (message === undefined || /\{\w+\}/.test(message)) {
      throw new Error(`Invalid static translation key: ${key}`);
    }
    return escapeHtml(message);
  });
}

function localizeEnglishLanding(html: string, page: LandingPageKey) {
  const title = getMessage('static.landing.' + page + 'Title', 'en')!;
  const notice = getMessage('static.landing.' + page + 'Notice', 'en')!;
  const extraLink = page === 'android'
    ? '<a href="' + RUSTORE_APP_URL + '">' + escapeHtml(getMessage('AndroidSection.download', 'en')!) + '</a>.'
    : page === 'smoke' ? '<a href="' + TELEGRAM_SMOKE_BOT.url + '">' + TELEGRAM_SMOKE_BOT.handle + '</a>.'
    : '';
  return html
    .replace('{{track}}', page === 'drink' ? 'drink' : 'smoke')
    .replace('{{landingTitle}}', escapeHtml(title))
    .replace('{{landingNotice}}', escapeHtml(notice) + (extraLink ? ' ' + extraLink : ''));
}

function localizedPages(): Plugin {
  return {
    name: 'localize-html',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const incoming = request as { url?: string; originalUrl?: string };
        const original = incoming.url ?? '/';
        const pathname = original.split('?')[0];
        const language = languageForPath(pathname);
        if (language === 'en' && landingPageForPath(pathname)) {
          incoming.originalUrl ??= original;
          incoming.url = '/' + englishLandingEntry;
          next();
          return;
        }
        const page = pathname.startsWith(localeHref(language, 'privacy')) ? 'privacy' : 'home';
        if (language !== defaultLanguage && pathname === localeHref(language, page)) {
          incoming.originalUrl ??= original;
          incoming.url = localeHref(defaultLanguage, page);
        }
        next();
      });
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (!context.server) return html;
        const pathname = (context.originalUrl ?? context.path).split('?')[0];
        const language = languageForPath(pathname);
        const landing = landingPageForPath(pathname);
        if (landing) return language === 'en' ? localizeEnglishLanding(html, landing) : html;
        return localizeHtml(html, language, pathname.includes('/privacy') ? 'privacy' : 'home');
      },
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        for (const [fileName, page] of Object.entries(htmlEntries)) {
          const asset = bundle[fileName];
          if (!asset || asset.type !== 'asset' || typeof asset.source !== 'string') continue;
          const source = asset.source;
          asset.source = localizeHtml(source, defaultLanguage, page);
          for (const language of Object.keys(languageRoots) as Language[]) {
            if (language === defaultLanguage) continue;
            this.emitFile({
              type: 'asset',
              fileName: `${localeHref(language, page).slice(1)}index.html`,
              source: localizeHtml(source, language, page),
            });
          }
        }
        const englishLanding = bundle[englishLandingEntry];
        if (englishLanding?.type === 'asset' && typeof englishLanding.source === 'string') {
          for (const [page, path] of Object.entries(landingPages.en)) {
            this.emitFile({
              type: 'asset',
              fileName: path.slice(1) + 'index.html',
              source: localizeEnglishLanding(englishLanding.source, page as LandingPageKey),
            });
          }
          delete bundle[englishLandingEntry];
        }
        const notFound = bundle['404.html'];
        if (notFound?.type === 'asset' && typeof notFound.source === 'string') {
          notFound.source = localizeHtml(notFound.source, defaultLanguage, 'home');
        }
      },
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [localizedPages(), react()],
  build: {
    rollupOptions: {
      input: {
        main: './index.html',
        englishLanding: './' + englishLandingEntry,
        privacy: './privacy/index.html',
        neKuryu: './ne-kuryu/index.html',
        nePyu: './ne-pyu/index.html',
        tyaga: './tyaga/index.html',
        android: './android/index.html',
        notFound: './404.html',
      },
    },
  },
});
