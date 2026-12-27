import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/ui/icon';

const sections = [
  ['stay', 'Stay'],
  ['planner', 'Activities & events'],
  ['xdaily', 'Timeline'],
  ['xatlas', 'Map'],
  ['xcompare', 'Compare'],
  ['xother', 'destinations'],
];

function jump(doc: Document, id: string) {
  const target = doc.getElementById(id);
  const win = doc.defaultView;
  if (!win || !target) return;
  win.scrollTo({
    top: id === 'stay' ? 0 : win.scrollY + target.getBoundingClientRect().top - 12,
    behavior: win.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}

export function ExplorerFrame({
  children,
  back,
  destinationCount,
  single = false,
}: {
  children: ReactNode;
  back?: { label: string; onClick: () => void };
  destinationCount?: number;
  single?: boolean;
}) {
  const embedded = destinationCount !== undefined;
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState('stay');
  useEffect(() => {
    const doc = body?.ownerDocument;
    const win = doc?.defaultView;
    if (!embedded || !doc || !win) return;
    function track() {
      let current = 'stay';
      for (const [id] of sections) {
        const section = doc?.getElementById(id);
        if (section && section.getBoundingClientRect().top <= 30) current = id;
      }
      setActive(current);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !doc?.querySelector('dialog[open]')) setExpanded(false);
    }
    win.addEventListener('scroll', track, { passive: true });
    win.addEventListener('keydown', escape);
    window.addEventListener('keydown', escape);
    return () => {
      win.removeEventListener('scroll', track);
      win.removeEventListener('keydown', escape);
      window.removeEventListener('keydown', escape);
    };
  }, [body, embedded]);

  if (failed) return <p role="alert">Could not load the Explorer. Reload to try again.</p>;
  const frame = (
    <>
      <iframe
        title="TravelWise Explorer: accommodation, daily planner and activity maps"
        src="/search/recommendations/frame"
        style={
          embedded
            ? undefined
            : { display: 'block', width: '100%', height: 'calc(100dvh - 86px)', border: 0 }
        }
        onLoad={(event) => {
          const target = event.currentTarget.contentDocument?.body;
          if (!target?.classList.contains('web')) return setFailed(true);
          // CSS variables don't cross the Explorer's document boundary.
          target.dataset.theme =
            event.currentTarget.closest<HTMLElement>('[data-theme]')?.dataset.theme ?? 'light';
          target.classList.toggle('account-explorer', embedded);
          // Keep section changes out of the browser history and inside the frame.
          target.onclick = (e) => {
            const anchor = (e.target as Element).closest('a[href^="#"]');
            const dest =
              anchor && target.ownerDocument.getElementById(anchor.getAttribute('href')!.slice(1));
            if (dest) {
              e.preventDefault();
              if (embedded) jump(target.ownerDocument, dest.id);
              else dest.scrollIntoView();
            }
          };
          setBody(target);
        }}
      />
      {body && createPortal(children, body)}
    </>
  );
  if (!embedded) return frame;
  return (
    <section
      className="account-explorer"
      aria-label="Current recommendation"
      data-expanded={expanded}
    >
      <div className="explorer-tool">
        {back ? (
          <button className="explorer-back" type="button" onClick={back.onClick}>
            <Icon name="arrow" />
            {back.label}
          </button>
        ) : (
          <strong>Current recommendation</strong>
        )}
        <button
          type="button"
          aria-label={expanded ? 'Close expanded view' : 'Expand recommendation'}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <Icon name={expanded ? 'shrink' : 'expand'} />
        </button>
      </div>
      <nav className="explorer-jumps" aria-label="Recommendation sections">
        {sections
          .filter(([id]) => !single || id !== 'xother')
          .map(([id, label]) => (
            <button
              type="button"
              key={id}
              aria-pressed={active === id}
              disabled={!body}
              onClick={(event) => {
                const panel = event.currentTarget.closest('section');
                if (panel && panel.getBoundingClientRect().bottom > window.innerHeight) {
                  panel.scrollIntoView({
                    block: 'start',
                    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                      ? 'instant'
                      : 'smooth',
                  });
                }
                if (body) jump(body.ownerDocument, id);
              }}
            >
              {id === 'xother'
                ? destinationCount === 1
                  ? '1 destination'
                  : destinationCount + ' destinations'
                : single && id === 'xcompare'
                  ? 'Trip scores'
                  : label}
            </button>
          ))}
      </nav>
      {frame}
    </section>
  );
}
