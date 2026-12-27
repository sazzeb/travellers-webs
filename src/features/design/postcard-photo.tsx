'use client';

import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import { useVisitorPostcard } from './visitor-postcard';
import photos from './postcard-photos.json';
import { PhotoCredit } from './photo-credit';

export function PostcardPhoto({
  className = '',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  const card = useVisitorPostcard();
  const [failed, setFailed] = useState('');
  const code = card?.countryCode || 'PT';
  const photo = photos[code];
  const country = card?.countryCode ? card.country : 'Portugal';
  const available = (!card?.country || !!card.countryCode) && failed !== code;

  return (
    <div className={`visitor-postcard-photo ${className}`} style={style}>
      {card && (
        <Image
          key={code}
          fill
          unoptimized
          src={available ? `/images/postcards/${code}.webp` : '/images/coast.jpg'}
          alt={available ? `${photo.subject}, ${country}` : 'Coastal landscape'}
          title={available ? photo.subject : undefined}
          style={{
            objectFit: 'cover',
            filter: available ? `brightness(${photo.brightness}) saturate(1.12)` : undefined,
          }}
          onError={() => setFailed(code)}
        />
      )}
      {card && available && <PhotoCredit photo={photo} subject={photo.subject} />}
    </div>
  );
}
