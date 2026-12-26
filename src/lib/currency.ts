const DEFAULT_CURRENCY = 'USD';
const CURRENCY_LOCALE = 'en-US';
const formatters = new Map<string, Intl.NumberFormat>();

export function currencyFormatter(
  currency: string,
  maximumFractionDigits?: number,
): Intl.NumberFormat {
  const key = `${currency}:${maximumFractionDigits ?? 'default'}`;
  const cachedFormatter = formatters.get(key);
  if (cachedFormatter) return cachedFormatter;

  const formatter = new Intl.NumberFormat(CURRENCY_LOCALE, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits,
  });

  formatters.set(key, formatter);
  return formatter;
}

export const usd = currencyFormatter(DEFAULT_CURRENCY);
export const wholeDollars = currencyFormatter(DEFAULT_CURRENCY, 0);

export function formatCurrency(amount: number, currency = DEFAULT_CURRENCY): string {
  return currencyFormatter(currency, 0).format(amount);
}
