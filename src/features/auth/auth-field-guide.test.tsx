import { readdirSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useVisitorPostcard } from '../design/visitor-postcard';
import { noLocation } from '../design/visitor-conditions';
import photos from '../design/postcard-photos.json';
import AuthFieldGuide from './auth-field-guide';
import guides from './field-guides.json';

vi.mock('../design/visitor-postcard', () => ({ useVisitorPostcard: vi.fn() }));

it('pairs every supported country with a distinct guide, image and credit', () => {
  const codes = Object.keys(photos).sort();
  expect(Object.keys(guides).sort()).toEqual(codes);
  expect(
    readdirSync('public/images/field-guides')
      .filter((name) => name.endsWith('.webp'))
      .sort(),
  ).toEqual(codes.map((code) => code + '.webp'));
  const entries = Object.values(guides);
  expect(new Set(entries.map((g) => g.lead + ' ' + g.title)).size).toBe(codes.length);
  const files = [...entries, ...Object.values(photos)].map((p) => p.file.replaceAll('_', ' '));
  expect(new Set(files).size).toBe(files.length);
  for (const guide of entries) {
    expect(
      guide.subject &&
        guide.place &&
        guide.detail &&
        guide.activity &&
        guide.author &&
        guide.license,
    ).toBeTruthy();
    if (guide.license.startsWith('CC '))
      expect(guide.url).toMatch(/^https:\/\/creativecommons\.org\//);
  }
});

it('updates the whole ticket as a unit without using the visitor’s city as the photo location', () => {
  const visitor = vi.mocked(useVisitorPostcard);
  visitor.mockReturnValue(undefined);
  const view = render(<AuthFieldGuide />);
  expect(screen.queryByRole('img')).toBeNull();
  visitor.mockReturnValue({ ...noLocation, city: 'Houston', countryCode: 'US' });
  view.rerender(<AuthFieldGuide />);
  expect(screen.getByText('New York, United States')).toBeVisible();
  expect(screen.getByRole('heading')).toHaveTextContent('A ferry ride to Liberty Island.');
  expect(screen.getByText('The Battery → Statue of Liberty')).toBeVisible();
  expect(screen.getByRole('img')).toHaveAttribute(
    'src',
    expect.stringContaining('/images/field-guides/US.webp'),
  );
  fireEvent.error(screen.getByRole('img'));
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.queryByLabelText('Photo credits')).toBeNull();
  visitor.mockReturnValue({ ...noLocation, countryCode: 'IN' });
  view.rerender(<AuthFieldGuide />);
  expect(screen.getByRole('img')).toHaveAttribute(
    'src',
    expect.stringContaining('/images/field-guides/IN.webp'),
  );
  expect(screen.getByRole('heading')).toHaveTextContent('Hawa Mahal');
  expect(screen.getByText('Pink City walk')).toBeVisible();
  expect(screen.queryByText('New York, United States')).toBeNull();
  visitor.mockReturnValue(noLocation);
  view.rerender(<AuthFieldGuide />);
  expect(screen.getByRole('img')).toHaveAttribute(
    'src',
    expect.stringContaining('/images/field-guides/JP.webp'),
  );
  expect(screen.getByText('Kyoto, Japan')).toBeVisible();
});
