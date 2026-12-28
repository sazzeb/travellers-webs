import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fireEvent, render, screen } from '@testing-library/react';
import sharp from 'sharp';
import { expect, it, vi } from 'vitest';
import { DesignLayer } from './design-layer';
import { LandmarkBanner } from './landmark-banner';
import { countryLandmark } from './landmarks';
import photos from './postcard-photos.json';
import type { DesignLayer as Layer } from './types';
import { noLocation } from './visitor-conditions';
import { useVisitorPostcard } from './visitor-postcard';

vi.mock('./visitor-postcard', () => ({ useVisitorPostcard: vi.fn() }));

const visitor = vi.mocked(useVisitorPostcard);

it('has a distinct, credited, at least 2x banner and a local backup for every visitor country', async () => {
  const codes = Object.keys(photos) as (keyof typeof photos)[];
  const files = new Set<string>();
  for (const code of codes) {
    const site = countryLandmark(code);
    expect(site.name).toBeTruthy();
    expect(site.location).toBeTruthy();
    expect(site.photo.author).toBeTruthy();
    expect(site.photo.license).toBeTruthy();
    files.add(site.photo.file);
    const image = await sharp('public' + site.src).metadata();
    expect(image.width, code).toBeGreaterThanOrEqual(1456);
    expect(image.height, code).toBeGreaterThanOrEqual(828);
    expect((await sharp('public' + site.fallback).metadata()).format).toBe('webp');
  }
  expect(files.size).toBe(codes.length);
});

it.each(['7-996', '7-3221'])('replaces only the photograph and its labels on homepage %s', (id) => {
  const data = gunzipSync(readFileSync(`public/design/screens/${id}.json.gz`));
  const page: Layer = JSON.parse(data.toString());
  const hero = page.children![0].children!.find((item) => item.name === 'Find your kind of trip.')!;
  visitor.mockReturnValue({ ...noLocation, countryCode: 'US' });
  const { container } = render(<DesignLayer layer={hero} variables={{}} onAction={vi.fn()} />);
  expect(container.querySelector('[data-design-name="Find your"]')).not.toBeNull();
  expect(container.querySelector('[data-design-name="Left seam"]')).not.toBeNull();
  expect(container.querySelectorAll('[data-design-name^="Contour "]')).toHaveLength(6);
  expect(container.innerHTML).not.toMatch(/Eixample|Spain|41\.39°/);
  expect(screen.getByRole('img')).toHaveAttribute(
    'src',
    expect.stringMatching(/\/images\/landmarks\/US\.webp$/),
  );
  expect(screen.getByText('United States')).toBeVisible();
  expect(screen.getByText('Mount Rushmore, South Dakota')).toBeVisible();
  expect(screen.getByText('Chris Bischoff · Unsplash')).toBeInTheDocument();
});

it('does not guess while locating, and switches photo, credit and labels together', () => {
  visitor.mockReturnValue(undefined);
  const banner = () => <LandmarkBanner style={{}} />;
  const { rerender } = render(banner());
  expect(screen.queryByRole('img')).toBeNull();

  visitor.mockReturnValue(noLocation);
  rerender(banner());
  expect(screen.getByText('The Alhambra, Granada')).toBeVisible();

  visitor.mockReturnValue({ ...noLocation, countryCode: 'FR' });
  rerender(banner());
  expect(screen.queryByText('Spain')).toBeNull();
  expect(screen.getByText('Eiffel Tower, Paris')).toBeVisible();
  const photo = screen.getByRole('img');
  expect(photo).toHaveAttribute('src', expect.stringMatching(/\/images\/landmarks\/FR\.webp$/));
  fireEvent.error(photo);
  expect(screen.getByRole('img')).toHaveAttribute(
    'src',
    expect.stringMatching(/\/images\/field-guides\/FR\.webp$/),
  );
  fireEvent.error(screen.getByRole('img'));
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.queryByText('Eiffel Tower, Paris')).toBeNull();

  visitor.mockReturnValue({ ...noLocation, countryCode: 'JP' });
  rerender(banner());
  expect(screen.getByRole('img')).toHaveAttribute(
    'src',
    expect.stringMatching(/\/images\/landmarks\/JP\.webp$/),
  );
  expect(screen.getByText('Mount Fuji')).toBeVisible();
  expect(screen.queryByText('France')).toBeNull();
});

it('credits the displayed photograph when the backup is from a different photographer', () => {
  visitor.mockReturnValue({ ...noLocation, countryCode: 'PN' });
  render(<LandmarkBanner style={{}} />);
  expect(screen.getByText('Balou46 · Wikimedia Commons')).toBeInTheDocument();
  fireEvent.error(screen.getByRole('img'));
  expect(screen.queryByText('Balou46 · Wikimedia Commons')).toBeNull();
  expect(screen.getByText('Adamstown')).toBeVisible();
  expect(screen.getByText(countryLandmark('PN').fallbackPhoto.subject)).toBeInTheDocument();
});
