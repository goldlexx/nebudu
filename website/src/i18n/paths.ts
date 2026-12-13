export const siteOrigin = 'https://xn--90agb5a6ab.xn--p1ai';
export const defaultLanguage = 'ru';
export const languageRoots = { ru: '/', en: '/en/' } as const;
export type Language = keyof typeof languageRoots;

export const ruLandingPages = {
  smoke: '/ne-kuryu/',
  drink: '/ne-pyu/',
  tyaga: '/tyaga/',
  android: '/android/',
} as const;

export type LandingPageKey = keyof typeof ruLandingPages;
export type LocalizedPage = 'home' | 'privacy' | LandingPageKey;

export const landingPages = {
  ru: ruLandingPages,
  en: {
    smoke: '/en/quit-smoking/',
    drink: '/en/sober-day-counter/',
    tyaga: '/en/craving-support/',
    android: '/en/android/',
  },
} as const satisfies Record<Language, Record<LandingPageKey, string>>;

export function landingPageForPath(path: string) {
  const normalizedPath = path.endsWith('/') ? path : path + '/';
  const routes = landingPages[languageForPath(path)];
  return (Object.keys(routes) as LandingPageKey[]).find((page) => routes[page] === normalizedPath);
}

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
  const path = page === 'home' ? languageRoots[language]
    : page === 'privacy' ? languageRoots[language] + 'privacy/' : landingPages[language][page];
  return path + hash;
}

export function alternateLanguage(language: Language): Language {
  return language === defaultLanguage ? 'en' : defaultLanguage;
}
