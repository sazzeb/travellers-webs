'use client';

import { useRef, useState } from 'react';

export function AccommodationPhoto({ name, photos }: { name?: string; photos?: string[] }) {
  const [failed, setFailed] = useState<string[]>([]);
  const [active, setActive] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const sources = [
    ...new Set(
      (photos ?? []).flatMap((photo) => {
        const url = typeof photo === 'string' ? photo.trim() : '';
        if (/^https:\/\//i.test(url) || url.startsWith('/')) return [url];
        return /^http:\/\//i.test(url) ? [url.slice(5)] : [];
      }),
    ),
  ].filter((url) => !failed.includes(url));
  const preview = sources.slice(0, 5);
  const current = Math.max(0, sources.indexOf(active ?? ''));
  function failedPhoto(url: string) {
    if (sources.length === 1 && dialog.current?.open) dialog.current.close();
    setFailed((previous) => [...previous, url]);
  }
  if (!sources.length)
    return (
      <figure className="stay-gallery stay-illustration">
        <img src="/images/stay.jpg" alt="Illustrative accommodation photo" />
        <figcaption>Illustrative photo · not the listed property</figcaption>
      </figure>
    );
  return (
    <>
      <div className="stay-gallery" data-count={preview.length} aria-label="Property photos">
        {preview.map((url, index) => (
          <button
            key={url}
            type="button"
            aria-label={`View photo ${index + 1} of ${sources.length}`}
            onClick={() => {
              setActive(url);
              dialog.current?.showModal();
            }}
          >
            <img
              src={url}
              alt={`${name || 'Accommodation'}, photo ${index + 1}`}
              onError={() => failedPhoto(url)}
            />
            {index === preview.length - 1 && (
              <span>
                {sources.length} {sources.length === 1 ? 'photo' : 'photos'}
              </span>
            )}
          </button>
        ))}
      </div>
      <dialog
        className="stay-lightbox"
        ref={dialog}
        onClose={() => setActive(undefined)}
        aria-label="Property photo viewer"
      >
        {active ? (
          <>
            <header>
              <strong>{name || 'Property photos'}</strong>
              <button onClick={() => dialog.current?.close()}>Close</button>
            </header>
            <img
              src={sources[current]}
              alt={`Property photo ${current + 1}`}
              onError={() => failedPhoto(sources[current])}
            />
            <footer>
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
            </footer>
          </>
        ) : null}
      </dialog>
    </>
  );
}
