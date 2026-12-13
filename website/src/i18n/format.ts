import { createTranslator, defaultLanguage, getDictionary, getLocale, type Dictionary } from './locale.ts';
import type { Currency } from '../model/currency.ts';

const currencyMarks: Partial<Record<Currency, string>> = { USD: '$', CAD: 'CA$', AUD: 'A$', CNY: 'CN¥' };

const russianPlurals = new Intl.PluralRules(getLocale(defaultLanguage));
const dayForms = {
  zero: 'format.dayZero',
  one: 'format.dayOne',
  two: 'format.dayTwo',
  few: 'format.dayFew',
  many: 'format.dayMany',
  other: 'format.dayOther',
} as const satisfies Record<Intl.LDMLPluralRule, string>;

export function createFormatters(locale: string, dictionary: Dictionary) {
  const { translate } = createTranslator(dictionary, locale);
  const number = new Intl.NumberFormat(locale);
  const counter = new Intl.NumberFormat(locale, { useGrouping: false });
  const twoDigits = new Intl.NumberFormat(locale, { useGrouping: false, minimumIntegerDigits: 2 });
  const plurals = new Intl.PluralRules(locale);

  return {
    number: number.format,
    count: counter.format,
    date(value: Date | string, options: Intl.DateTimeFormatOptions) {
      return new Intl.DateTimeFormat(locale, options).format(typeof value === 'string' ? new Date(value) : value);
    },
    money(amount: number, currency: Currency = 'RUB') {
      const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
      if (locale === 'ru-RU' && currency === 'RUB') {
        return translate('format.rubles', { value: number.format(safe) });
      }
      return new Intl.NumberFormat(locale, {
        style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0,
      }).formatToParts(safe).map((part) =>
        part.type === 'currency' ? currencyMarks[currency] ?? part.value : part.value,
      ).join('');
    },
    pieces(count: number) {
      const safe = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
      const key = plurals.select(safe) === 'one' ? 'format.piecesOne' : 'format.pieces';
      return translate(key, { value: number.format(safe) });
    },
    daysWord(days: number) {
      const value = Number.isFinite(days) ? Math.floor(Math.abs(days)) : 0;
      const translated = dictionary[dayForms[plurals.select(value)]] || dictionary[dayForms.other];
      return translated || translate(dayForms[russianPlurals.select(value)]);
    },
    elapsed(days: number, daysWord: string, hours: number, minutes: number) {
      return translate('format.elapsed', {
        days: counter.format(days), daysWord, hours: counter.format(hours), minutes: counter.format(minutes),
      });
    },
    timer(seconds: number) {
      const safe = Math.max(0, Math.floor(seconds));
      return translate('format.timer', {
        minutes: twoDigits.format(Math.floor(safe / 60)), seconds: twoDigits.format(safe % 60),
      });
    },
  };
}

export const format = createFormatters(getLocale(), getDictionary());
