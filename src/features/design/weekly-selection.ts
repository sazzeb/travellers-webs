'use client';

import { useEffect, useState } from 'react';
import { useVisitorPostcard } from './visitor-postcard';
import {
  localRate,
  viewerCurrency,
  type CurrencyMap,
  type ExchangeRates,
  type Rate,
} from './stay-currency';

type Listing = { id: string; price: Rate };
export type LocalCard<T> = { item: T; price: Rate };
export type Pool = { expires: number; currencies: CurrencyMap };
const cardCount = 8;

export function shuffle<T>(items: T[]) {
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    const next = Math.floor(Math.random() * (i + 1));
    [order[i], order[next]] = [order[next], order[i]];
  }
  return order;
}

let pendingRates: Promise<ExchangeRates> | undefined;

export function exchangeRates() {
  pendingRates ??= fetch('/api/budget-rates', { signal: AbortSignal.timeout(12000) })
    .then((response) => {
      if (!response.ok) throw new Error('Rates unavailable');
      return response.json() as Promise<ExchangeRates>;
    })
    .finally(() => {
      pendingRates = undefined;
    });
  return pendingRates;
}

export function useWeeklySelection<T extends Listing, P extends Pool>(
  endpoint: string | null,
  select: (pool: P) => T[],
  pick: (eligible: LocalCard<T>[], count: number) => LocalCard<T>[] = (items, count) =>
    items.slice(0, count),
) {
  const visitor = useVisitorPostcard(!!endpoint);
  const [pool, setPool] = useState<{ items: T[]; countries: CurrencyMap } | null>(null);
  const [rates, setRates] = useState<ExchangeRates | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  if (!endpoint && pool) setPool(null);

  useEffect(() => {
    if (!endpoint) return;
    const url = endpoint;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    let expires = Infinity;
    async function loadRates() {
      try {
        const quotes = await exchangeRates();
        if (!signal.aborted) setRates(quotes);
      } catch {
        if (!signal.aborted) setRates((previous) => previous ?? {});
      }
    }
    function expire() {
      if (signal.aborted || expires === Infinity) return;
      clearTimeout(timer);
      expires = Infinity;
      setPool(null);
      void load();
    }
    function checkDate() {
      if (Date.now() >= expires) expire();
    }
    async function load() {
      try {
        const response = await fetch(url, { cache: 'no-store', signal });
        if (signal.aborted) return;
        if (response.status === 202) {
          timer = setTimeout(load, 1000 * (Number(response.headers.get('retry-after')) || 5));
          return;
        }
        if (!response.ok) throw new Error('Unavailable');
        const data: P = await response.json();
        if (signal.aborted) return;
        const remaining = data.expires * 1000 - Date.now();
        if (!(remaining > 0)) throw new Error('Expired');
        const items = select(data);
        expires = data.expires * 1000;
        setFailed(false);
        setPool({ items, countries: data.currencies });
        timer = setTimeout(expire, remaining);
      } catch {
        if (!signal.aborted) {
          setFailed(true);
          timer = setTimeout(load, 30000);
        }
      }
    }
    void load();
    void loadRates();
    const refresh = setInterval(loadRates, 3600000);
    document.addEventListener('visibilitychange', checkDate);
    window.addEventListener('pageshow', checkDate);
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearInterval(refresh);
      document.removeEventListener('visibilitychange', checkDate);
      window.removeEventListener('pageshow', checkDate);
    };
  }, [attempt, endpoint, select]);

  const currency =
    visitor && pool && viewerCurrency(pool.countries, visitor.countryCode, navigator.language);
  const cards =
    currency && rates && pool
      ? pick(
          pool.items.flatMap((item) => {
            const price = localRate(item.price, currency, rates);
            return price ? [{ item, price }] : [];
          }),
          cardCount,
        )
      : null;
  return {
    cards,
    failed: failed || Boolean(cards && cards.length < cardCount),
    retry: () => {
      setFailed(false);
      setPool(null);
      setAttempt((n) => n + 1);
    },
    discard: (id: string) =>
      setPool(
        (current) =>
          current && { ...current, items: current.items.filter((item) => item.id !== id) },
      ),
  };
}
