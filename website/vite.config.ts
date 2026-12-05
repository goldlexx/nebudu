import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { getCurrentLanguage, getLocale, getMessage, type Language } from './src/i18n/locale';
import { privacyRu } from './src/i18n/locales/ru/privacy';

const privacyDocuments: Partial<Record<Language, string>> = { ru: privacyRu };

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]!);

function localizeHtml(html: string) {
  const language = getCurrentLanguage();
  return html.replace(/\{\{([\w.]+)\}\}/g, (_token, key: string) => {
    if (key === 'language') return escapeHtml(language);
    if (key === 'socialLocale') return escapeHtml(getLocale().replace('-', '_'));
    if (key === 'jsonBrand') {
      return JSON.stringify(getMessage('BrandMark.name')).slice(1, -1).replace(/</g, '\\u003c');
    }
    if (key === 'privacyBody') {
      // The privacy document is maintained as reviewed, repository-owned HTML.
      return privacyDocuments[language] ?? privacyRu;
    }
    const message = getMessage(key);
    if (message === undefined || /\{\w+\}/.test(message)) {
      throw new Error(`Invalid static translation key: ${key}`);
    }
    return escapeHtml(message);
  });
}

export default defineConfig({
  base: '/',
  plugins: [
    { name: 'localize-html', transformIndexHtml: { order: 'pre', handler: localizeHtml } },
    react(),
  ],
  build: {
    rollupOptions: {
      input: {
        main: './index.html',
        privacy: './privacy/index.html',
        notFound: './404.html',
      },
    },
  },
});
