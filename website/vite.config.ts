import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { getLocale, getMessage } from './src/i18n/locale';
import { alternateLanguage, defaultLanguage, landingPageForPath, landingPages, languageForPath, languageRoots, localeHref, siteOrigin, type LandingPageKey, type Language, type LocalizedPage } from './src/i18n/paths';
import { privacyRu } from './src/i18n/locales/ru/privacy';
import { privacyEn } from './src/i18n/locales/en/privacy';
import { englishLandingSeo } from './src/i18n/landingSeo';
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

function landingAlternateLinks(page: LandingPageKey) {
  const russian = siteOrigin + landingPages.ru[page];
  const english = siteOrigin + landingPages.en[page];
  return [
    '<link rel="alternate" hreflang="ru" href="' + russian + '" />',
    '<link rel="alternate" hreflang="en" href="' + english + '" />',
    '<link rel="alternate" hreflang="x-default" href="' + russian + '" />',
  ].join('\n    ');
}

function localizeRussianLanding(html: string, page: LandingPageKey) {
  return html.replace('</head>', landingAlternateLinks(page) + '\n  </head>');
}

function localizeEnglishLanding(html: string, page: LandingPageKey) {
  const title = getMessage('static.landing.' + page + 'Title', 'en')!;
  const notice = getMessage('static.landing.' + page + 'Notice', 'en')!;
  const seo = englishLandingSeo[page];
  const canonical = siteOrigin + landingPages.en[page];
  const socialImage = siteOrigin + '/og-card-en.png';
  const extraLink = page === 'android'
    ? '<a href="' + RUSTORE_APP_URL + '">' + escapeHtml(getMessage('AndroidSection.download', 'en')!) + '</a>.'
    : page === 'smoke' ? '<a href="' + TELEGRAM_SMOKE_BOT.url + '">' + TELEGRAM_SMOKE_BOT.handle + '</a>.'
    : '';
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'WebPage',
      '@id': canonical + '#webpage',
      url: canonical,
      name: title,
      description: seo.description,
      inLanguage: 'en',
      isPartOf: { '@id': siteOrigin + '/en/#website' },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: siteOrigin + '/en/' },
        { '@type': 'ListItem', position: 2, name: seo.breadcrumb, item: canonical },
      ],
    },
  ];
  if (page === 'android') {
    graph.push({
      '@type': 'SoftwareApplication',
      '@id': canonical + '#app',
      name: "I Won't.",
      url: canonical,
      description: seo.description,
      applicationCategory: 'LifestyleApplication',
      featureList: [
        'Offline quit smoking and alcohol-free day counters',
        'Home-screen widgets and local reminders',
        'A personal diary stored on the device',
        'A craving support timer and breathing exercise',
        'No ads, subscriptions or paid features',
      ],
      operatingSystem: 'Android 8.0 and later',
      installUrl: RUSTORE_APP_URL,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'RUB' },
    });
  }
  const jsonLd = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
    .replace(/</g, '\\u003c');
  const metadata = [
    '<meta name="description" content="' + escapeHtml(seo.description) + '" />',
    '<link rel="canonical" href="' + canonical + '" />',
    landingAlternateLinks(page),
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="' + getLocale('en').replace('-', '_') + '" />',
    '<meta property="og:locale:alternate" content="' + getLocale('ru').replace('-', '_') + '" />',
    '<meta property="og:site_name" content="I Won&#39;t." />',
    '<meta property="og:title" content="' + escapeHtml(title) + '" />',
    '<meta property="og:description" content="' + escapeHtml(seo.description) + '" />',
    '<meta property="og:url" content="' + canonical + '" />',
    '<meta property="og:image" content="' + socialImage + '" />',
    '<meta property="og:image:type" content="image/png" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="' + escapeHtml(seo.imageAlt) + '" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    '<meta name="twitter:title" content="' + escapeHtml(title) + '" />',
    '<meta name="twitter:description" content="' + escapeHtml(seo.description) + '" />',
    '<meta name="twitter:image" content="' + socialImage + '" />',
    '<meta name="twitter:image:alt" content="' + escapeHtml(seo.imageAlt) + '" />',
    '<script type="application/ld+json">' + jsonLd + '</script>',
  ].join('\n    ');
  return html
    .replace('{{track}}', page === 'drink' ? 'drink' : 'smoke')
    .replace('{{landingTitle}}', escapeHtml(title))
    .replace('{{landingNotice}}', escapeHtml(notice) + (extraLink ? ' ' + extraLink : ''))
    .replace('</title>', '</title>\n    ' + metadata);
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
        if (landing) return language === 'en' ? localizeEnglishLanding(html, landing) : localizeRussianLanding(html, landing);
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
        for (const [page, path] of Object.entries(landingPages.ru)) {
          const fileName = path.slice(1) + 'index.html';
          const asset = bundle[fileName];
          if (asset?.type === 'asset' && typeof asset.source === 'string') {
            asset.source = localizeRussianLanding(asset.source, page as LandingPageKey);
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
