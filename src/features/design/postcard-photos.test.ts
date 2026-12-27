import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import countryCodes from '../account/country-codes.json';
import photos from './postcard-photos.json';

it('has a distinct local postcard and source credit for each current country and territory', () => {
  // The account archive also recognizes the retired Netherlands Antilles and Serbia & Montenegro codes.
  const codes = Object.keys(countryCodes)
    .filter((code) => !['AN', 'CS'].includes(code))
    .sort();
  expect(Object.keys(photos).sort()).toEqual(codes);
  expect(
    readdirSync('public/images/postcards')
      .filter((file) => file.endsWith('.webp'))
      .sort(),
  ).toEqual(codes.map((code) => code + '.webp'));
  const entries = Object.values(photos);
  expect(new Set(entries.map((photo) => photo.file)).size).toBe(codes.length);
  for (const photo of entries) {
    expect(photo.subject).toBeTruthy();
    expect(photo.author).toBeTruthy();
    expect(photo.license).toBeTruthy();
    if (photo.license.startsWith('CC'))
      expect(photo.url).toMatch(/^https:\/\/creativecommons\.org\//);
  }
});
