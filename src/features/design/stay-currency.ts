export type Rate = {
  currency: string;
  minimum: number;
  maximum: number | null;
  unit: 'night' | 'room' | 'ticket';
  label?: string | null;
  source_url?: string | null;
};

export type ExchangeRates = Record<string, { rate: number; date: string }>;
export type CurrencyMap = Record<string, string>;

export function viewerCurrency(countries: CurrencyMap, country: string, language: string) {
  if (countries[country]) return countries[country];
  try {
    const region = new Intl.Locale(language).maximize().region;
    if (region && countries[region]) return countries[region];
  } catch {
    // The browser did not supply a usable regional locale.
  }
  return 'USD';
}

function unitsPerDollar(rates: ExchangeRates, code: string) {
  if (code === 'USD') return 1;
  const quote = rates[code];
  if (!quote || !Number.isFinite(quote.rate) || quote.rate <= 0) return null;
  const age = Date.now() - Date.parse(quote.date);
  return age >= -86400000 && age < 8 * 86400000 ? quote.rate : null;
}

export function localRate(price: Rate, currency: string, rates: ExchangeRates): Rate | null {
  if (price.currency === currency) return price;
  const source = unitsPerDollar(rates, price.currency);
  const target = unitsPerDollar(rates, currency);
  if (!source || !target) return null;
  const factor = target / source;
  return {
    ...price,
    currency,
    minimum: price.minimum * factor,
    maximum: price.maximum === null ? null : price.maximum * factor,
  };
}

export function rateText({ currency, minimum, maximum }: Rate) {
  const money = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 0,
  });
  const amount = money.format(minimum);
  if (maximum === null) return 'From ' + amount;
  const upper = money.format(maximum);
  return upper === amount ? amount : amount + '–' + upper;
}
