export const CURRENCIES = ['USD', 'EUR', 'GBP', 'RUB', 'CAD', 'AUD', 'CHF', 'CNY', 'INR', 'PLN', 'KZT'] as const;
export type Currency = typeof CURRENCIES[number];

export function isCurrency(value: unknown): value is Currency {
  return CURRENCIES.some((currency) => currency === value);
}

export function expenseCurrencyLabel(currency: Currency) {
  return currency === 'RUB' ? '₽' : currency;
}
