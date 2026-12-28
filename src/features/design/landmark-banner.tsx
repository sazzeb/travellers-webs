'use client';

import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import { countryLandmark } from './landmarks';
import { PhotoCredit } from './photo-credit';
import { useVisitorPostcard } from './visitor-postcard';
import './landmark-banner.scss';

function LandmarkPhoto({ landmark }: { landmark: ReturnType<typeof countryLandmark> }) {
  const [status, setStatus] = useState<'original' | 'fallback' | 'failed'>('original');
  const { name, location, country, src, fallback } = landmark;
  if (status === 'failed') return null;
  const photo = status === 'original' ? landmark.photo : landmark.fallbackPhoto;

  return (
    <>
      <Image
        fill
        unoptimized
        loading="eager"
        fetchPriority="high"
        src={status === 'original' ? src : fallback}
        alt={`${photo.subject}, ${country}`}
        style={{ objectFit: 'cover', filter: `brightness(${photo.brightness})` }}
        onError={() => setStatus(status === 'original' ? 'fallback' : 'failed')}
      />
      <figcaption>
        <span className={landmark.badgeRight ? 'badge-right' : undefined}>{country}</span>
        <strong>{name}</strong>
        <small>{location}</small>
      </figcaption>
      <PhotoCredit photo={photo} subject={photo.subject} />
    </>
  );
}

export function LandmarkBanner({ style }: { style: CSSProperties }) {
  const visitor = useVisitorPostcard();
  const code = visitor?.countryCode || 'ES';
  return (
    <figure className="landmark-banner" style={style} aria-busy={!visitor}>
      {visitor && <LandmarkPhoto key={code} landmark={countryLandmark(code)} />}
    </figure>
  );
}
