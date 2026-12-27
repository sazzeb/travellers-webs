import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DestinationPicker } from './destination-picker';
import { resolveActions } from './expressions';
import { destinationActions, selectedCities } from './destination-selection';
import { findBrief, locationStep, selectedGroups, singleCountry } from './trip-filter-selection';
import { TripBrief } from './trip-brief';
import { searchRequest } from './trip-search-request';
import type { DesignLayer, DesignVariables } from './types';

const source: DesignLayer = JSON.parse(
  gunzipSync(readFileSync('public/design/screens/61-58378.json.gz')).toString(),
);
const brief = findBrief(source)!;
const options = { countries: [], filters: {} };
const symbols = {
  region: 'a/ab/IDF_flag.svg',
  city: 'e/ea/Drapeau_des_armes_de_la_ville_de_Paris.svg',
};

function selections(...countries: string[]) {
  const vars: DesignVariables = JSON.parse(
    readFileSync('public/design/runtime.json', 'utf8'),
  ).variables;
  for (const code of countries) {
    const row = brief.children!.find((item) =>
      item.children?.some((child) => child.name === 'country-map-' + code),
    );
    const value = row?.bindings?.find((binding) => binding.field === 'VISIBLE')?.value;
    if (!value || typeof value !== 'object' || !('variable' in value)) throw Error(code);
    vars[value.variable] = true;
  }
  return resolveActions(
    destinationActions(
      'FR',
      'Île-de-France',
      [{ name: 'Paris', symbol: symbols.city }],
      symbols.region,
    ),
    vars,
  ).variables;
}

it('requires an origin and either typed details, multiple countries or a matching city', () => {
  const check = (vars: DesignVariables) => locationStep(selectedGroups(brief, vars), vars);
  expect(check({ ...selections('FR', 'IT'), '61:6': false }).issue).toContain('Leaving from');
  expect(check({ ...selections(), '61:1031': true }).issue).toContain('Going to');
  expect(check({ ...selections(), '61:11': true, '61:10': '  ' }).issue).toContain('Going to');
  expect(check({ ...selections(), '61:11': true, '61:10': 'Texas' }).issue).toBe('');
  expect(check(selections('FR', 'IT')).issue).toBe('');
  expect(check(selections('IT')).picker?.code).toBe('IT');
  expect(check({ ...selections('FR'), destinationCities: '[]' }).picker?.code).toBe('FR');
  expect(check(selections('FR')).issue).toBe('');
});

it('only submits the region and city for the one selected country', () => {
  const vars = selections('FR');
  expect(singleCountry(selectedGroups(brief, vars))).toEqual({ code: 'FR', name: 'France' });
  expect(searchRequest(source, vars, options).builder).toMatchObject({
    countries: ['FR'],
    regions: ['Île-de-France'],
    city: 'Paris',
  });
  for (const codes of [[], ['FR', 'IT'], ['FR', 'US'], ['IT']]) {
    const changed = selections(...codes);
    expect(singleCountry(selectedGroups(brief, changed))?.code).toBe(
      codes.length === 1 ? codes[0] : undefined,
    );
    const { builder } = searchRequest(source, changed, options);
    expect(builder.city).toBeUndefined();
    expect(builder.cities).toBeUndefined();
    expect(builder.regions).toBeUndefined();
  }
});

afterEach(() => vi.unstubAllGlobals());

function openPicker(regions: unknown[]) {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ country: 'FR', regions }));
  vi.stubGlobal('fetch', fetcher);
  const onConfirm = vi.fn();
  render(
    <DestinationPicker
      country={{ code: 'FR', name: 'France' }}
      dark={false}
      variables={{}}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />,
  );
  expect(fetcher).toHaveBeenCalledWith(
    '/api/platform/api/v1/trips/search/locations?country=FR',
    expect.anything(),
  );
  return onConfirm;
}

it('opens cities inside the selected region, supports search and confirms the city', async () => {
  const confirm = openPicker([
    {
      name: 'Île-de-France',
      symbol: { path: symbols.region, kind: 'flag' },
      cities: [{ name: 'Paris', listed: true, symbol: { path: symbols.city, kind: 'flag' } }],
    },
    { name: 'Brittany', cities: [{ name: 'Rennes', listed: true }] },
  ]);
  fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'ile' } });
  expect(
    screen.getByRole('button', { name: 'Île-de-France' }).querySelector('img'),
  ).toHaveAttribute('src', expect.stringContaining('/a/ab/IDF_flag.svg/120px-IDF_flag.svg.png'));
  expect(screen.queryByText('Brittany')).toBeNull();
  fireEvent.click(screen.getByText('Île-de-France'));
  expect(screen.queryByText('Rennes')).toBeNull();
  fireEvent.click(screen.getByText('Paris'));
  expect(
    screen.getByRole('button', { name: 'Paris', pressed: true }).querySelector('img'),
  ).toHaveAttribute('src', expect.stringContaining(symbols.city));
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText(/Continue/));
  expect(confirm).toHaveBeenCalledWith(
    'Île-de-France',
    [{ name: 'Paris', symbol: symbols.city }],
    symbols.region,
  );
});

it('keeps the region and city icons next to their names in the trip summary', () => {
  render(<TripBrief layer={brief} variables={selections('FR')} onAction={vi.fn()} />);
  for (const [name, file] of [
    ['Île-de-France', symbols.region],
    ['Paris', symbols.city],
  ]) {
    const icon = screen.getByText(name).closest('li')?.querySelector('img');
    expect(icon).toHaveAttribute('src', expect.stringContaining(file));
    expect(
      screen.getByRole('link', { name: 'Image source and license for ' + name }),
    ).toHaveAttribute('href', 'https://commons.wikimedia.org/wiki/File:' + file.split('/')[2]);
    expect(screen.getByRole('button', { name: 'Remove ' + name })).toBeEnabled();
  }
});

it('allows going back and choosing a different region without keeping a stale city', async () => {
  const confirm = openPicker([
    { name: 'Île-de-France', cities: [{ name: 'Paris', listed: true }] },
    { name: 'Brittany', cities: [] },
  ]);
  expect(screen.getByText(/Continue/)).toBeDisabled();
  fireEvent.click(await screen.findByText('Île-de-France'));
  fireEvent.click(screen.getByText('Paris'));
  fireEvent.click(screen.getByText(/Back/));
  fireEvent.click(screen.getByText('Brittany'));
  fireEvent.click(screen.getByText(/Continue/));
  expect(screen.getByText(/Continue/)).toBeDisabled();
  expect(confirm).not.toHaveBeenCalled();
});

it('offers cities directly when the country has no administrative divisions', async () => {
  const confirm = openPicker([{ name: '', cities: [{ name: 'Example', listed: true }] }]);
  fireEvent.click(await screen.findByText('Example'));
  fireEvent.click(screen.getByText(/Continue/));
  expect(confirm).toHaveBeenCalledWith('', [{ name: 'Example' }], undefined);
});

it('toggles cities independently across searches and submits every selected name', async () => {
  const confirm = openPicker([
    {
      name: 'Île-de-France',
      symbol: { path: symbols.region, kind: 'flag' },
      cities: [
        { name: 'Paris', listed: true, symbol: { path: symbols.city, kind: 'flag' } },
        { name: 'Versailles', listed: true },
        { name: 'Meaux', listed: true },
      ],
    },
  ]);
  fireEvent.click(await screen.findByText('Île-de-France'));
  fireEvent.click(screen.getByText('Paris'));
  fireEvent.click(screen.getByText('Meaux'));
  fireEvent.click(screen.getByText('Meaux'));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'versa' } });
  fireEvent.click(screen.getByText('Versailles'));
  expect(screen.getByText('2 selected')).toBeVisible();
  fireEvent.click(screen.getByText(/Continue/));
  const [area, cities, regionIcon] = confirm.mock.calls[0];
  const vars = resolveActions(
    destinationActions('FR', area, cities, regionIcon),
    selections('FR'),
  ).variables;
  const builder = searchRequest(source, vars, options).builder;
  expect(builder.cities).toEqual(['Paris', 'Versailles']);
  expect(builder.city).toBeUndefined();
  expect(builder.regions).toEqual(['Île-de-France']);
  const update = vi.fn();
  render(<TripBrief layer={brief} variables={vars} onAction={update} />);
  fireEvent.click(screen.getByLabelText('Remove Versailles'));
  const next = resolveActions(update.mock.calls[0][0], vars).variables;
  expect(selectedCities(next)).toEqual([{ name: 'Paris', symbol: symbols.city }]);
  expect(searchRequest(source, next, options).builder.city).toBe('Paris');
  fireEvent.click(screen.getByLabelText('Remove Île-de-France'));
  expect(selectedCities(resolveActions(update.mock.calls[1][0], vars).variables)).toEqual([]);
});

it('requires a new city after clearing all selected cities', async () => {
  const confirm = openPicker([
    {
      name: 'Brittany',
      cities: [
        { name: 'Rennes', listed: true },
        { name: 'Brest', listed: true },
      ],
    },
  ]);
  fireEvent.click(await screen.findByText('Brittany'));
  fireEvent.click(screen.getByText('Rennes'));
  fireEvent.click(screen.getByText('Brest'));
  fireEvent.click(screen.getByText('Clear cities'));
  fireEvent.click(screen.getByText(/Continue/));
  expect(screen.getByText(/Continue/)).toBeDisabled();
  expect(confirm).not.toHaveBeenCalled();
});

it('does not substitute a generic or neighboring flag when a symbol is unavailable', async () => {
  openPicker([
    { name: 'Brittany', cities: [], symbol: { path: 'b/be/Flag_of_Brittany.svg', kind: 'flag' } },
    { name: 'Other region', cities: [] },
  ]);
  const button = await screen.findByRole('button', { name: 'Brittany' });
  expect(screen.getByRole('button', { name: 'Other region' }).querySelector('img,svg')).toBeNull();
  const thumbnail = button.querySelector('img')!;
  fireEvent.error(thumbnail);
  expect(thumbnail.src).toContain('Special:FilePath/Flag_of_Brittany.svg');
  fireEvent.error(thumbnail);
  expect(button.querySelector('img,svg')).toBeNull();
  expect(button).toBeEnabled();
});
