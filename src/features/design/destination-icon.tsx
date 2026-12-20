import { useState } from 'react';

const labels = {
  flag: 'Flag',
  arms: 'Coat of arms',
  seal: 'Seal',
  logo: 'Logo',
  photo: 'Place photo',
};
export type PlaceSymbol = { path: string; kind: keyof typeof labels };

export function DestinationIcon({
  symbol,
  kind,
  credit,
}: {
  symbol: string;
  kind?: PlaceSymbol['kind'];
  credit?: string;
}) {
  const [attempt, setAttempt] = useState(0);
  // Only accept a Commons file path, including when restoring a saved search.
  const match = symbol.match(/^([a-f0-9]\/[a-f0-9]{2})\/([^/]+\.(?:svg|png|jpg|jpeg|gif|webp))$/i);
  if (!match || attempt > 1) return null;
  const [, folder, filename] = match;
  const file = encodeURIComponent(filename);
  const suffix = /\.svg$/i.test(filename) ? '.png' : '';
  const image = (
    // eslint-disable-next-line @next/next/no-img-element -- Commons serves pre-sized thumbnails.
    <img
      className="destination-symbol"
      src={
        attempt === 0
          ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${folder}/${file}/120px-${file}${suffix}`
          : `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=120`
      }
      loading="lazy"
      referrerPolicy="no-referrer"
      alt=""
      aria-hidden="true"
      title={[kind && labels[kind], filename.replaceAll('_', ' ')].filter(Boolean).join(' · ')}
      onError={() => setAttempt((value) => value + 1)}
    />
  );
  return credit ? (
    <a
      href={`https://commons.wikimedia.org/wiki/File:${file}`}
      target="_blank"
      rel="noreferrer"
      aria-label={`Image source and license for ${credit}`}
    >
      {image}
    </a>
  ) : (
    image
  );
}
