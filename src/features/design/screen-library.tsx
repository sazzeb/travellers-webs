'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { DesignScreen } from './types';

import './screen-library.scss';

export function ScreenLibrary() {
  const [screens, setScreens] = useState<DesignScreen[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState('61:111154');
  const [error, setError] = useState('');
  const [limit, setLimit] = useState(60);
  useEffect(() => {
    fetch('/design/manifest.json')
      .then((r) => r.json())
      .then(setScreens)
      .catch(() => setError('The screen index could not be loaded.'));
  }, []);
  const pages = useMemo(
    () => [...new Map(screens.map((s) => [s.pageId, s.page])).entries()],
    [screens],
  );
  const matches = useMemo(
    () =>
      screens.filter(
        (s) =>
          (!page || s.pageId === page) &&
          `${s.name} ${s.id} ${s.section}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [screens, page, query],
  );
  return (
    <div className="screen-library mx-auto max-w-7xl px-6 py-12">
      <Link href="/">← Open TravelWise prototype</Link>
      <h1 className="mt-6 text-3xl font-bold">Original Figma screens</h1>
      <p className="mt-3">
        Review the supplied design’s pages, themes, and interaction states. Names and IDs come
        directly from the file.
      </p>
      <div className="my-8 flex flex-wrap gap-4">
        <label>
          Figma page
          <select
            value={page}
            onChange={(event) => {
              setPage(event.target.value);
              setLimit(60);
            }}
          >
            <option value="">All pages</option>
            {pages.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Find a screen
          <input
            value={query}
            placeholder="Screen name or node ID"
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(60);
            }}
          />
        </label>
      </div>
      <p role="status">{error || `${matches.length.toLocaleString()} matching screens`}</p>
      <ul className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {matches.slice(0, limit).map((screen) => (
          <li key={screen.id}>
            <Link
              href={`/prototype?screen=${encodeURIComponent(screen.id)}&review=1`}
              className="block h-full rounded-xl border border-slate-200 p-5 hover:border-violet-500"
            >
              <strong>{screen.name}</strong>
              <span className="mt-3 block text-sm text-slate-500">
                {screen.id} · {screen.width} × {screen.height}
              </span>
              {screen.section && (
                <span className="mt-2 block text-xs text-slate-500">{screen.section}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      {matches.length > limit && (
        <button
          className="mt-8 rounded-lg bg-violet-700 px-5 py-3 text-white"
          onClick={() => setLimit((value) => value + 60)}
        >
          Show more screens
        </button>
      )}
    </div>
  );
}
