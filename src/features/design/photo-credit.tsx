import './postcard-photo.scss';

type Credit = {
  file: string;
  author: string;
  license: string;
  url: string;
  source?: { name: string; href: string };
};

export function PhotoCredit({ photo, subject }: { photo: Credit; subject: string }) {
  const source = photo.source ?? {
    name: 'Wikimedia Commons',
    href: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(photo.file.replaceAll(' ', '_'))}`,
  };
  return (
    <details key={photo.file} className="visitor-postcard-credit">
      <summary aria-label="Photo credits" title="Photo credits">
        ⓘ
      </summary>
      <span>
        <strong>{subject}</strong>
        <br />
        <a href={source.href} target="_blank" rel="noreferrer">
          {photo.author} · {source.name}
        </a>
        {' · '}
        {photo.url ? (
          <a href={photo.url} target="_blank" rel="noreferrer">
            {photo.license}
          </a>
        ) : (
          photo.license
        )}
        {' · Cropped and color adjusted'}
      </span>
    </details>
  );
}
