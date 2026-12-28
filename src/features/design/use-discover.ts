'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  bindInterests,
  chooseInterests,
  endpoint,
  isDiscoverSection,
  type Interest,
  type InterestPool,
  type Selection,
} from './interest-layout';
import {
  localRate,
  rateText,
  viewerCurrency,
  type CurrencyMap,
  type ExchangeRates,
} from './stay-currency';
import { exchangeRates, shuffle } from './weekly-selection';
import { useVisitorPostcard } from './visitor-postcard';
import type { DesignLayer } from './types';

type Discovery = { selected: Selection; shopping: Interest[]; currencies: CurrencyMap };

export function useDiscover(screen?: DesignLayer) {
  const section = screen?.children?.find(isDiscoverSection);
  const active = !!section;
  const visitor = useVisitorPostcard(active);
  const [pool, setPool] = useState<Discovery>();
  if (!active && pool) setPool(undefined);
  const [rates, setRates] = useState<ExchangeRates>({});
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    let expires = Infinity;
    const quotes = () =>
      void exchangeRates()
        .then((value) => {
          if (!signal.aborted) setRates(value);
        })
        .catch(() => {});
    async function load() {
      if (signal.aborted) return;
      if (expires !== Infinity) setPool(undefined);
      expires = Infinity;
      clearTimeout(timer);
      try {
        const response = await fetch(endpoint, { cache: 'no-store', signal });
        if (signal.aborted) return;
        if (response.status === 202) {
          timer = setTimeout(load, 1000 * (Number(response.headers.get('Retry-After')) || 10));
          return;
        }
        if (!response.ok) throw new Error('Discover unavailable');
        const data: InterestPool & { currencies: CurrencyMap } = await response.json();
        if (signal.aborted) return;
        if (!(data.expires * 1000 > Date.now())) throw new Error('Expired discovery pool');
        const selected = chooseInterests(data);
        expires = data.expires * 1000;
        const shopping = shuffle(data.items.filter((item) => item.category === 'shopping')).slice(
          0,
          10,
        );
        setPool({ selected, shopping, currencies: data.currencies });
        timer = setTimeout(load, expires - Date.now());
      } catch {
        if (!signal.aborted) timer = setTimeout(load, 30000);
      }
    }
    function resume() {
      if (Date.now() >= expires) void load();
    }
    void load();
    quotes();
    const refresh = setInterval(quotes, 3600000);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', resume);
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearInterval(refresh);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', resume);
    };
  }, [active]);

  return useMemo(() => {
    if (!section || !screen)
      return { screen, shopping: undefined, overlay: (layer: DesignLayer) => layer };
    const selected = pool?.selected ?? {};
    const currency =
      visitor && pool && viewerCurrency(pool.currencies, visitor.countryCode, navigator.language);
    const amount = (item: Interest) => {
      if (!currency || !item.price || !['event', 'stay'].includes(item.category)) return '';
      const rate = localRate(item.price, currency, rates);
      return rate ? rateText(rate) : '';
    };
    const populated = bindInterests(section, selected);
    return {
      shopping: pool?.shopping,
      screen: {
        ...screen,
        children: screen.children?.map((child) => (child === section ? populated : child)),
      },
      overlay: (layer: DesignLayer) => bindInterests(layer, selected, amount),
    };
  }, [section, screen, pool, rates, visitor]);
}
