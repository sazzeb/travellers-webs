'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveActions } from './expressions';
import { linkNextFilterStep } from './filter-navigation';
import { themedFrame } from './route-screens';
import { findBrief, locationStep, selectedGroups, singleCountry } from './trip-filter-selection';
import { commitDesignTransition } from './transitions';
import type { DesignAction, DesignLayer, DesignRuntime, DesignVariables } from './types';

const cache = new Map<string, Promise<DesignLayer>>();

async function addSearchFooter(screen: DesignLayer): Promise<DesignLayer> {
  if (!screen.name.startsWith('Search Trip · ')) return screen;

  const home = await fetchScreen(
    screen.name.startsWith('Search Trip · Dark ·') ? '7:3221' : '7:996',
  );
  const footer = home.children?.find((layer) => layer.name === 'Footer');
  if (!footer) return screen;

  return {
    ...screen,
    style: { ...screen.style, height: screen.style.height + footer.style.height },
    children: [
      ...(screen.children ?? []),
      { ...footer, style: { ...footer.style, top: screen.style.height } },
    ],
  };
}

export function fetchScreen(id: string): Promise<DesignLayer> {
  if (!/^\d+:\d+$/.test(id)) return Promise.reject(new Error('Invalid screen identifier'));
  let result = cache.get(id);
  if (!result) {
    result = fetch(`/design/screens/${id.replace(':', '-')}.json.gz`, {
      signal: AbortSignal.timeout(15000),
    })
      .then((response) => {
        if (!response.ok) throw new Error(`The source screen ${id} could not be loaded.`);
        if (!response.body) throw new Error('Empty design payload');
        return new Response(
          response.body.pipeThrough(new DecompressionStream('gzip')),
        ).json() as Promise<DesignLayer>;
      })
      .then(linkNextFilterStep)
      .then(addSearchFooter);
    cache.set(id, result);
    if (cache.size > 64) cache.delete(cache.keys().next().value!);
    result.catch(() => cache.delete(id));
  }
  return result.then(async (screen) => {
    if (/^(Light|Dark) · Sign-in options$/.test(screen.name) && location.pathname !== '/auth') {
      location.assign('/auth');
      throw new Error('Opening sign-in…');
    }
    if (
      (location.pathname !== '/search' && screen.name.startsWith('Search Trip · ')) ||
      screen.name.endsWith(' · Protected · Search Trip')
    ) {
      const session = await fetch('/api/session', { cache: 'no-store' });
      if (session.status === 401) location.replace('/auth?screen=' + encodeURIComponent(id));
      if (!session.ok) throw new Error('Could not verify your sign-in.');
    }
    return screen;
  });
}

// History and bookmarked filter URLs don't pass through the form's click handlers.
async function checkSearchEntry(screen: DesignLayer, variables: DesignVariables) {
  if (
    location.pathname !== '/search' ||
    !screen.name.startsWith('Search Trip · ') ||
    screen.children?.some((child) => child.name === 'Origin & destination · Form')
  )
    return screen;
  const brief = findBrief(screen);
  if (!brief || !locationStep(selectedGroups(brief, variables), variables).issue) return screen;
  const first = await fetchScreen(screen.name.includes(' · Dark · ') ? '61:78122' : '61:58378');
  const url = new URL(location.href);
  url.searchParams.delete('screen');
  history.replaceState({ screen: first.id }, '', url);
  return first;
}

export function useDesignPrototype(
  initialScreen: string,
  scope: string,
  embedded = false,
  dark?: boolean,
) {
  const [screen, setScreen] = useState<DesignLayer>();
  const [overlays, setOverlays] = useState<DesignLayer[]>([]);
  const [variables, setVariables] = useState<DesignVariables>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reviewMode, setReviewMode] = useState(false);
  const runtime = useRef<DesignRuntime | undefined>(undefined);
  const currentVariables = useRef<DesignVariables>({});
  const navigationVersion = useRef(0);

  useEffect(() => {
    let disposed = false;
    const parameter =
      embedded || location.pathname === '/auth'
        ? null
        : new URLSearchParams(location.search).get('screen');
    const review = new URLSearchParams(location.search).get('review') === '1';
    const id = parameter && /^\d+:\d+$/.test(parameter) ? parameter : initialScreen;
    Promise.all([
      fetch('/design/runtime.json', { signal: AbortSignal.timeout(15000) }).then(
        (response) => response.json() as Promise<DesignRuntime>,
      ),
      fetchScreen(themedFrame(id, dark)),
    ])
      .then(async ([data, initial]) => {
        if (disposed) return;
        runtime.current = data;
        currentVariables.current = {
          ...data.variables,
          '61:5': '',
          '61:6': false,
          '61:7': false,
          '61:9': true,
          '7:206': '',
        };
        if ((embedded || location.pathname === '/search') && scope) {
          try {
            const snapshot = JSON.parse(
              sessionStorage.getItem('travelwise:trip-filters') ?? 'null',
            );
            if (snapshot?.scope === scope && themedFrame(snapshot.screen, dark) === initial.id)
              currentVariables.current = { ...currentVariables.current, ...snapshot.variables };
          } catch {
            /* Use a new search when tab storage is unavailable. */
          }
        }

        const entry = embedded
          ? initial
          : await checkSearchEntry(initial, currentVariables.current);
        if (disposed) return;
        setVariables(currentVariables.current);
        setReviewMode(review);
        setScreen(entry);
        setLoading(false);
      })
      .catch((cause) => {
        if (!disposed) {
          setError(String(cause));
          setLoading(false);
        }
      });
    return () => {
      disposed = true;
    };
  }, [initialScreen, scope, embedded, dark]);

  const closeOverlay = useCallback(() => setOverlays((items) => items.slice(0, -1)), []);
  const execute = useCallback(
    (actions: DesignAction[]) => {
      if (!runtime.current) return;
      const { variables: next, effects } = resolveActions(actions, currentVariables.current);
      if (screen && next.destinationCountry) {
        const brief = findBrief(screen);
        if (brief && singleCountry(selectedGroups(brief, next))?.code !== next.destinationCountry) {
          delete next.destinationCountry;
          delete next.destinationRegion;
          delete next.destinationCity;
          delete next.destinationCities;
          delete next.destinationRegionSymbol;
          delete next.destinationCitySymbol;
        }
      }
      currentVariables.current = next;
      setVariables(next);
      for (const effect of effects) {
        if (effect.kind === 'CLOSE') {
          closeOverlay();
          continue;
        }
        if (effect.kind === 'URL' && effect.url) {
          try {
            const url = new URL(effect.url);
            if (/^https?:$/.test(url.protocol))
              window.open(url.href, '_blank', 'noopener,noreferrer');
          } catch {
            /* Invalid source URL: no navigation. */
          }
          continue;
        }
        if (effect.kind !== 'INTERNAL_NODE' || !effect.target) continue;
        if (effect.navigation === 'SCROLL_TO') {
          const element = document.querySelector(`[data-design-id="${CSS.escape(effect.target)}"]`);
          element?.scrollIntoView({
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
          });
          continue;
        }
        const target = themedFrame(runtime.current.index[effect.target] ?? effect.target, dark);
        const version = ++navigationVersion.current;
        setLoading(true);
        fetchScreen(target)
          .then((nextScreen) => {
            if (version !== navigationVersion.current) return;
            setError('');
            setLoading(false);
            commitDesignTransition(effect, () => {
              if (version !== navigationVersion.current) return;
              if (effect.navigation === 'OVERLAY') setOverlays((items) => [...items, nextScreen]);
              else if (effect.navigation === 'SWAP')
                setOverlays((items) =>
                  items.length ? [...items.slice(0, -1), nextScreen] : [nextScreen],
                );
              else {
                setScreen(nextScreen);
                setOverlays([]);
                if (embedded) return;
                const url = new URL(location.href);
                url.searchParams.set('screen', target);
                history.pushState({ screen: target }, '', url);
                if (effect.resetScroll !== false) window.scrollTo({ top: 0, behavior: 'instant' });
              }
            });
          })
          .catch((cause) => {
            setError(String(cause));
            setLoading(false);
          });
      }
    },
    [closeOverlay, screen, embedded, dark],
  );

  useEffect(() => {
    if (embedded) return;
    const back = () => {
      const target = new URLSearchParams(location.search).get('screen') ?? initialScreen;
      ++navigationVersion.current;
      fetchScreen(themedFrame(target, dark))
        .then((next) => checkSearchEntry(next, currentVariables.current))
        .then((next) => {
          setScreen(next);
          setOverlays([]);
          setLoading(false);
        })
        .catch((cause) => setError(String(cause)));
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [initialScreen, scope, embedded, dark]);
  return { screen, overlays, variables, error, loading, execute, closeOverlay, reviewMode };
}
