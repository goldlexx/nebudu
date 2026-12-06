export const CURRENCIES = ['USD', 'EUR', 'GBP', 'RUB', 'CAD', 'AUD', 'CHF', 'CNY', 'INR', 'PLN', 'KZT'] as const;
export type Currency = typeof CURRENCIES[number];

type ExpenseLimits = { pack: number; weekly: number };
type ExpenseMode = 'demo' | 'personal';

// Generous per-pack (20 cigarettes) input ceilings, not prices or exchange rates.
// Retain previously accepted amounts; high-tax markets need additional headroom.
// Reference: WHO MPOWER retail prices; ASH Scotland January 2026; Australia retail reports 2026.
const limits: Record<Currency, Record<ExpenseMode, ExpenseLimits>> = {
  USD: { demo: { pack: 50, weekly: 500 }, personal: { pack: 250, weekly: 5000 } },
  EUR: { demo: { pack: 50, weekly: 450 }, personal: { pack: 225, weekly: 4500 } },
  GBP: { demo: { pack: 50, weekly: 400 }, personal: { pack: 200, weekly: 4000 } },
  RUB: { demo: { pack: 3000, weekly: 30000 }, personal: { pack: 9000, weekly: 150000 } },
  CAD: { demo: { pack: 75, weekly: 650 }, personal: { pack: 325, weekly: 6500 } },
  AUD: { demo: { pack: 120, weekly: 750 }, personal: { pack: 400, weekly: 7500 } },
  CHF: { demo: { pack: 42, weekly: 425 }, personal: { pack: 210, weekly: 4250 } },
  CNY: { demo: { pack: 350, weekly: 3500 }, personal: { pack: 1750, weekly: 35000 } },
  INR: { demo: { pack: 1500, weekly: 20000 }, personal: { pack: 7500, weekly: 100000 } },
  PLN: { demo: { pack: 160, weekly: 1750 }, personal: { pack: 800, weekly: 17500 } },
  KZT: { demo: { pack: 6000, weekly: 65000 }, personal: { pack: 9500, weekly: 180000 } },
};

export function expenseLimits(currency: Currency, mode: ExpenseMode) {
  return limits[currency][mode];
}

export function isCurrency(value: unknown): value is Currency {
  return CURRENCIES.some((currency) => currency === value);
}

export function expenseCurrencyLabel(currency: Currency) {
  return currency === 'RUB' ? '₽' : currency;
}
