import { cacheLife } from 'next/cache';

// Only public USD rates go upstream; no traveler, amount or payment data.
async function rates(today: string) {
  'use cache';
  cacheLife('hours');
  const response = await fetch('https://api.frankfurter.dev/v2/rates?base=USD&date=' + today, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Rates unavailable');
  const rows = await response.json();
  const currencies = new Set(Intl.supportedValuesOf('currency'));
  const earliest = new Date(Date.parse(today) - 7 * 86400000).toISOString().slice(0, 10);
  const result: Record<string, { rate: number; date: string }> = {};
  for (const { base, quote, rate, date } of rows) {
    if (
      base === 'USD' &&
      quote !== 'USD' &&
      currencies.has(quote) &&
      Number.isFinite(rate) &&
      rate > 0 &&
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      date >= earliest &&
      date <= today
    ) {
      result[quote] = { rate, date };
    }
  }
  if (!Object.keys(result).length) throw new Error('No recent rates');
  return result;
}

export async function GET() {
  const today = new Date().toISOString().slice(0, 10);
  try {
    return Response.json(await rates(today));
  } catch {
    return Response.json({}, { status: 503 });
  }
}
