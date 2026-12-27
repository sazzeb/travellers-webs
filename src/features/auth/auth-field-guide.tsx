'use client';

import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import { Icon } from '@/components/ui/icon';
import { PhotoCredit } from '../design/photo-credit';
import { useVisitorPostcard } from '../design/visitor-postcard';
import countryCodes from '../account/country-codes.json';
import guides from './field-guides.json';
import './auth-field-guide.scss';

const regions = new Intl.DisplayNames('en', { type: 'region' });

export default function AuthFieldGuide({ style }: { style?: CSSProperties }) {
  const visitor = useVisitorPostcard();
  const [failed, setFailed] = useState('');
  if (!visitor) return <div className="auth-guide" style={style} aria-busy="true" />;

  const code = visitor.countryCode || 'JP';
  const guide = guides[code];
  const country = regions.of(code) ?? visitor.country;
  const location = guide.place === country ? country : `${guide.place}, ${country}`;
  const stamp = country.length > 14 ? countryCodes[code] : country;

  return (
    <aside className="auth-guide" style={style} aria-label={`Field guide: ${location}`}>
      <div className="auth-guide-photo">
        {failed !== code ? (
          <>
            <Image
              key={code}
              src={`/images/field-guides/${code}.webp`}
              alt={`${guide.subject}, ${country}`}
              fill
              unoptimized
              style={{
                objectFit: 'cover',
                filter: `brightness(${guide.brightness}) saturate(1.08)`,
              }}
              onError={() => setFailed(code)}
            />
            <PhotoCredit photo={guide} subject={guide.subject} />
          </>
        ) : (
          <span className="auth-guide-fallback">{country}</span>
        )}
        <span className="auth-guide-location" data-right={'badgeRight' in guide || undefined}>
          <Icon name="pin" size={14} />
          {location}
        </span>
      </div>
      <div className="auth-guide-copy">
        <p>From the field guides</p>
        <h2 style={{ fontSize: `${Math.min(5.1, 114 / guide.lead.length)}cqw` }}>
          {guide.lead}{' '}
          <em style={{ fontSize: `${Math.min(8.55, 119 / (guide.title.length + 1))}cqw` }}>
            {guide.title}.
          </em>
        </h2>
        <div className="auth-guide-stamp" aria-hidden="true">
          <strong style={{ fontSize: `${Math.min(2.8, 17 / guide.place.length)}cqw` }}>
            {guide.place}
          </strong>
          <span style={{ fontSize: `${Math.min(1.5, 16 / stamp.length)}cqw` }}>{stamp}</span>
        </div>
        <div className="auth-guide-detail">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <circle cx="5" cy="6" r="2.5" />
            <circle cx="19" cy="18" r="2.5" />
            <path d="M7.5 6H16a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8.5" />
          </svg>
          <span>{guide.detail}</span>
          <small>{guide.activity}</small>
        </div>
      </div>
    </aside>
  );
}
