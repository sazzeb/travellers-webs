import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function ExplorerFrame({ children }: { children: ReactNode }) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [failed, setFailed] = useState(false);
  if (failed) return <p role="alert">Could not load the Explorer. Reload to try again.</p>;
  return (
    <>
      <iframe
        title="TravelWise Explorer: accommodation, daily planner and activity maps"
        src="/search/recommendations/frame"
        style={{ display: 'block', width: '100%', height: 'calc(100dvh - 86px)', border: 0 }}
        onLoad={(event) => {
          const target = event.currentTarget.contentDocument?.body;
          if (!target?.classList.contains('web')) return setFailed(true);
          // In-frame anchors scroll without adding history entries between the result and its filters.
          target.onclick = (e) => {
            const anchor = (e.target as Element).closest('a[href^="#"]');
            const dest =
              anchor && target.ownerDocument.getElementById(anchor.getAttribute('href')!.slice(1));
            if (dest) {
              e.preventDefault();
              dest.scrollIntoView();
            }
          };
          setBody(target);
        }}
      />
      {body && createPortal(children, body)}
    </>
  );
}
