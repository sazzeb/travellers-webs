'use client';

import { usePhotoFallback } from './use-photo-fallback';
import { useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';

export function AccommodationPhoto({ name, photos }: { name?: string; photos?: string[] }) {
  const { available, reject } = usePhotoFallback();
  const [active, setActive] = useState<string>();
  const [slide, setSlide] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const sources = [
    ...new Set(
      (photos ?? []).flatMap((photo) => {
        const url = typeof photo === 'string' ? photo.trim() : '';
        if (/^https:\/\//i.test(url) || url.startsWith('/')) return [url];
        return /^http:\/\//i.test(url) ? [url.slice(5)] : [];
      }),
    ),
  ].filter(available);
  const current = Math.max(0, sources.indexOf(active ?? ''));
  const preview = Math.min(sources.length, 5);
  function failedPhoto(url: string) {
    if (sources.length === 1 && dialog.current?.open) dialog.current.close();
    reject(url);
  }
  function open(url: string) {
    setActive(url);
    dialog.current?.showModal();
  }
  if (!sources.length)
    return (
      <figure className="gallery stay-illustration" id="gallery">
        <img src="/images/stay.jpg" alt="Illustrative accommodation photo" />
        <figcaption>Illustrative photo · not the listed property</figcaption>
      </figure>
    );
  const visible = Math.min(slide, sources.length - 1);
  return (
    <>
      <div
        className="gallery stay-gallery"
        id="gallery"
        data-count={preview}
        aria-label="Property photos"
        onScroll={(e) =>
          setSlide(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))
        }
      >
        {sources.map((url, index) => (
          <button
            key={url}
            type="button"
            aria-label={'View photo ' + (index + 1) + ' of ' + sources.length}
            onClick={() => open(url)}
          >
            <img
              src={url}
              alt={(name || 'Accommodation') + ', photo ' + (index + 1)}
              onError={() => failedPhoto(url)}
            />
            {index === preview - 1 && (
              <span className="flex photos">
                <Icon name="grid" />
                {sources.length === 1 ? 'View photo' : 'All ' + sources.length + ' photos'}
              </span>
            )}
          </button>
        ))}
      </div>
      <button id="photoCount" onClick={() => open(sources[visible])}>
        <Icon name="grid" />
        {visible + 1} / {sources.length}
      </button>
      <div id="thumbs">
        {sources.map((url, i) => (
          <i key={url} className={i === visible ? 'lit' : ''} />
        ))}
      </div>
      <dialog
        className="stay-lightbox"
        ref={dialog}
        onClose={() => setActive(undefined)}
        aria-label="Property photo viewer"
      >
        {active && (
          <>
            <div className="row">
              <strong>{name || 'Property photos'}</strong>
              <button onClick={() => dialog.current?.close()}>Close</button>
            </div>
            <img
              src={sources[current]}
              alt={'Property photo ' + (current + 1)}
              onError={() => failedPhoto(sources[current])}
            />
            <div className="row">
              <button disabled={!current} onClick={() => setActive(sources[current - 1])}>
                Previous
              </button>
              <span aria-live="polite">
                {current + 1} / {sources.length}
              </span>
              <button
                disabled={current + 1 === sources.length}
                onClick={() => setActive(sources[current + 1])}
              >
                Next
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
