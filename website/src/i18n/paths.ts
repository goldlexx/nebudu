export const siteOrigin = 'https://xn--90agb5a6ab.xn--p1ai';
export const defaultLanguage = 'ru';
export const languageRoots = { ru: '/', en: '/en/' } as const;
export type Language = keyof typeof languageRoots;
export type LocalizedPage = 'home' | 'privacy';

export const ruLandingPages = {
  smoke: '/ne-kuryu/',
  drink: '/ne-pyu/',
  tyaga: '/tyaga/',
  android: '/android/',
} as const;

export type LandingPageKey = keyof typeof ruLandingPages;

export const publicAnalyticsPaths = [
  ...Object.values(languageRoots),
  ...Object.values(ruLandingPages),
] as const;

export function languageForPath(path: string): Language {
  const match = Object.keys(languageRoots).find((key) => {
    const root = languageRoots[key as Language];
    return key !== defaultLanguage && (path === root.slice(0, -1) || path.startsWith(root));
  });
  return (match as Language | undefined) ?? defaultLanguage;
}

export function localeHref(language: Language, page: LocalizedPage = 'home', hash = '') {
  return `${languageRoots[language]}${page === 'privacy' ? 'privacy/' : ''}${hash}`;
}

export function alternateLanguage(language: Language): Language {
  return language === defaultLanguage ? 'en' : defaultLanguage;
}
