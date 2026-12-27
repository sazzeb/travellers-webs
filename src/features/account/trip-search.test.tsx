import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { filterKey, firstForm } from '../design/guest-search';
import { AccountTripSearch } from './trip-search';

vi.mock('../design/design-prototype', () => ({ PrototypeDialog: vi.fn() }));
vi.mock('../design/use-design-prototype', () => ({
  useDesignPrototype: () => ({ screen: source, variables: activeVariables, overlays: [] }),
}));

const source = JSON.parse(
  gunzipSync(readFileSync('public/design/screens/61-58378.json.gz')).toString(),
);
const variables = {
  ...JSON.parse(readFileSync('public/design/runtime.json', 'utf8')).variables,
  '61:5': 'Houston, Texas',
  '61:6': true,
  '61:156': true,
  destinationCountry: 'FR',
  destinationRegion: 'Île-de-France',
  destinationCities: JSON.stringify([{ name: 'Paris' }]),
  '61:288': '2027-05-14',
  '61:289': true,
  departureISO: '2027-05-14',
  '61:292': '2027-05-17',
  '61:293': true,
  returnISO: '2027-05-17',
  '61:381': '2800',
  '61:382': true,
};

let activeVariables = variables;
afterEach(() => {
  activeVariables = variables;
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it('keeps incomplete drafts on the first filter across sidebar, mobile and review shortcuts', () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  activeVariables = { ...variables, originInitialized: true, '61:156': false };
  sessionStorage.setItem(
    filterKey,
    JSON.stringify({ scope: 'me', screen: firstForm, step: 19, fields: {} }),
  );
  render(<AccountTripSearch scope="me" dark={false} onResult={vi.fn()} />);
  const jump = screen.getByLabelText('Jump to a filter');
  expect(jump).toHaveValue('0');
  fireEvent.click(screen.getByRole('button', { name: 'Shopping' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Going to');
  fireEvent.change(jump, { target: { value: '2' } });
  expect(jump).toHaveValue('0');
  fireEvent.click(screen.getByRole('button', { name: 'Your trip brief' }));
  expect(jump).toHaveValue('0');
});

it('applies the four trip basics separately without replacing the current travel party', () => {
  const fields = { 'Travel party': { 'Party type': ['Couple'], Adults: ['2'] } };
  sessionStorage.setItem(
    filterKey,
    JSON.stringify({ scope: 'me', screen: firstForm, step: 4, fields }),
  );
  const tripBasics = {
    Accommodation: { 'Stay type': ['Hotel', 'Houseboat'] },
    Transportation: { 'Getting around': ['Bike'] },
    'Travel party': { 'Party type': ['Family'], Children: ['2'] },
    Activities: { 'Earliest start': ['10:45'] },
    'Budget & currency': { Currency: ['EUR'] },
    Shopping: { 'Store or market': ['Local markets'] },
  };
  render(<AccountTripSearch scope="me" dark={false} tripBasics={tripBasics} onResult={vi.fn()} />);
  expect(screen.queryByText('Houseboat')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Apply saved trip basics' }));
  expect(screen.getByRole('button', { name: 'Houseboat' })).toHaveAttribute('aria-pressed', 'true');
  expect(JSON.parse(sessionStorage.getItem(filterKey)!).fields).toEqual({
    ...fields,
    Accommodation: tripBasics.Accommodation,
    Transportation: tripBasics.Transportation,
    Activities: tripBasics.Activities,
  });
});

it('applies saved interests on request without replacing current choices or changing preferences', () => {
  const fields = {
    Shopping: { 'Store or market': ['Local markets'], 'Purchase budget': ['Under $25'] },
  };
  sessionStorage.setItem(
    filterKey,
    JSON.stringify({ scope: 'me', screen: firstForm, step: 7, fields }),
  );
  const interests = {
    Shopping: {
      'Store or market': ['Local markets', 'Record shops'],
      'Purchase budget': ['Under $50'],
    },
  };
  render(<AccountTripSearch scope="me" dark={false} interests={interests} onResult={vi.fn()} />);
  const button = (name: string) => screen.getByRole('button', { name });
  expect(screen.queryByText('Record shops')).toBeNull();
  fireEvent.click(button('Apply saved interests'));
  expect(button('Local markets')).toHaveAttribute('aria-pressed', 'true');
  expect(button('Under $25')).toHaveAttribute('aria-pressed', 'true');
  expect(button('Under $50')).toHaveAttribute('aria-pressed', 'false');
  expect(button('Record shops')).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(button('Record shops'));
  expect(button('Apply saved interests')).toBeEnabled();
  expect(interests.Shopping['Store or market']).toEqual(['Local markets', 'Record shops']);
});

it('reviews the saved brief by section and navigates to the selected filter', () => {
  const fields = {
    'Travel party': { 'Party type': ['Couple'] },
    Accommodation: { 'Stay type': ['Hotel'] },
    Shopping: { 'Store or market': ['Local markets', 'Farmers markets'] },
  };
  sessionStorage.setItem(
    filterKey,
    JSON.stringify({ scope: 'me', screen: firstForm, step: 19, fields }),
  );
  const { container } = render(<AccountTripSearch scope="me" dark={false} onResult={vi.fn()} />);
  container.querySelector('section')!.scrollIntoView = vi.fn();
  const button = (name: string) => screen.getByRole('button', { name });
  expect(button('Change Dates & duration')).toHaveTextContent('May 14, 2027 – May 17, 2027');
  expect(button('Change Budget & currency')).toHaveTextContent('$2,800');
  expect(screen.getByRole('status')).toHaveTextContent('Ready to search');
  expect(button('Search now')).toBeEnabled();
  expect(button('Trip basics 5')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getAllByRole('article')).toHaveLength(7);
  fireEvent.click(button('Interests & needs 1'));
  expect(screen.getAllByRole('article')).toHaveLength(12);
  expect(screen.getByText('Local markets, Farmers markets')).toBeVisible();
  fireEvent.click(button('Edit Shopping'));
  expect(button('Shopping')).toHaveAttribute('aria-current', 'step');
  fireEvent.click(button('Your trip brief'));
  fireEvent.click(button('Change Travel party'));
  expect(button('Couple')).toHaveAttribute('aria-pressed', 'true');
});
