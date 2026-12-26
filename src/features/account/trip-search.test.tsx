import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { filterKey, firstForm } from '../design/guest-search';
import { AccountTripSearch } from './trip-search';

vi.mock('../design/design-prototype', () => ({ PrototypeDialog: vi.fn() }));
vi.mock('../design/use-design-prototype', () => ({
  useDesignPrototype: () => ({ screen: source, variables, overlays: [] }),
}));

const source = JSON.parse(
  gunzipSync(readFileSync('public/design/screens/61-58378.json.gz')).toString(),
);
const variables = {
  ...JSON.parse(readFileSync('public/design/runtime.json', 'utf8')).variables,
  '61:5': 'Houston, Texas',
  '61:6': true,
  '61:156': true,
  '61:288': '2027-05-14',
  '61:289': true,
  departureISO: '2027-05-14',
  '61:292': '2027-05-17',
  '61:293': true,
  returnISO: '2027-05-17',
  '61:381': '2800',
  '61:382': true,
};

afterEach(() => sessionStorage.clear());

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
