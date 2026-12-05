import { defaultLanguage, languageForPath, type Language } from './paths.ts';
import { en } from './locales/en/messages.ts';
import { ru } from './locales/ru/messages.ts';

export type MessageKey = keyof typeof ru;
export type Dictionary = Partial<Record<MessageKey, string>>;
type ParametersIn<Message extends string> =
  Message extends `${string}{${infer Name}}${infer Rest}` ? Name | ParametersIn<Rest> : never;
type Values<Key extends MessageKey, Value> = Record<ParametersIn<(typeof ru)[Key]>, Value>;
type Arguments<Key extends MessageKey, Value> =
  [ParametersIn<(typeof ru)[Key]>] extends [never] ? [] : [Values<Key, Value>];

declare const __PRERENDER_PATH__: string;

const languages = {
  ru: { locale: 'ru-RU', dictionary: ru },
  en: { locale: 'en-GB', dictionary: en },
} satisfies Record<Language, {
  locale: string;
  dictionary: Dictionary;
}>;
export { defaultLanguage };

export function getCurrentLanguage(): Language {
  const browser = (globalThis as { window?: { location: { pathname: string } } }).window;
  if (browser) return languageForPath(browser.location.pathname);
  return typeof __PRERENDER_PATH__ === 'string' ? languageForPath(__PRERENDER_PATH__) : defaultLanguage;
}

export function getLocale(language = getCurrentLanguage()) {
  return languages[language].locale;
}

export function getDictionary(language = getCurrentLanguage()): Dictionary {
  return languages[language].dictionary;
}

export function getMessage(key: string, language = getCurrentLanguage()) {
  if (!Object.hasOwn(ru, key)) return undefined;
  const validKey = key as MessageKey;
  return getDictionary(language)[validKey] || ru[validKey];
}

const placeholder = /\{(\w+)\}/g;
const parameterNames = (value: string) => new Set(Array.from(value.matchAll(placeholder), (match) => match[1]));

export function createTranslator(dictionary: Dictionary, locale = getLocale()) {
  const numbers = new Intl.NumberFormat(locale, { useGrouping: false });

  function message<Key extends MessageKey>(key: Key) {
    const original = ru[key];
    const translated = dictionary[key];
    if (!translated || translated === original) return original;
    const expected = parameterNames(original);
    const actual = parameterNames(translated);
    return actual.size === expected.size && [...actual].every((name) => expected.has(name))
      ? translated : original;
  }

  function parts<Key extends MessageKey, Value>(
    key: Key,
    ...args: Arguments<Key, Value>
  ): (string | Value)[] {
    const values: Record<string, Value> | undefined = args[0];
    return message(key).split(placeholder).map((part, index) => {
      if (index % 2 === 0) return part;
      const value = values?.[part];
      return typeof value === 'number' ? numbers.format(value) : value ?? '';
    });
  }

  function translate<Key extends MessageKey>(key: Key, ...args: Arguments<Key, string | number>) {
    return parts<Key, string | number>(key, ...args).join('');
  }

  return { translate, parts };
}

export const { translate: t, parts: messageParts } = createTranslator(getDictionary());
