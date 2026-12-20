import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it, vi } from 'vitest';
import { findBrief } from './trip-brief';
import { submitTrip } from './trip-search-request';
import type { DesignLayer } from './types';

it('posts the visible brief to the detailed planner and accepts an empty strict result', async () => {
  const screen: DesignLayer = JSON.parse(
    gunzipSync(readFileSync('public/design/screens/61-58378.json.gz')).toString(),
  );
  const vars = JSON.parse(readFileSync('public/design/runtime.json', 'utf8')).variables;
  const row = findBrief(screen)!.children!.find((r) =>
    r.children?.some((c) => c.text === 'Local markets'),
  )!;
  const binding = row.bindings!.find((b) => b.field === 'VISIBLE')!.value;
  if (typeof binding !== 'object' || !('variable' in binding))
    throw Error('Expected choice binding');
  vars[binding.variable] = true;
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        countries: [],
        filters: { SHOPPING: { 'Store or market': ['Local markets'] } },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ builder: { exact_matches_only: true }, recommendations: [] }),
    );
  vi.stubGlobal('fetch', fetcher);
  try {
    await submitTrip(screen, vars, new AbortController().signal);
    const [url, init] = fetcher.mock.calls[1];
    expect(url).toBe('/api/platform/api/v1/trips/search');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body).builder).toMatchObject({
      departure_from: 'Missouri City, Texas',
      exact_matches_only: true,
      selections: { SHOPPING: { 'Store or market': ['Local markets'] } },
    });
    expect(JSON.parse(init.body).builder.additional_preferences).toEqual({});
  } finally {
    vi.unstubAllGlobals();
  }
});
