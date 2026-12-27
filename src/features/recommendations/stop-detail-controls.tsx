import { web } from './venue-links';
import { useId, useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';

const drawings = {
  ticket: 'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4ZM14 5v2m0 4v2m0 4v2',
  route:
    'M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm8-12a3 3 0 1 1 6 0 3 3 0 1 1-6 0ZM8 18h9a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h9',
  down: 'm6 9 6 6 6-6',
  timer: 'M10 2h4m-2 12 3-3m5 3a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  external: 'M5 19 19 5M8 5h11v11',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-9v.1',
  minus: 'M5 12h14',
  flag: 'M4 22V4c5-6 10 5 16-1v11c-6 6-11-5-16 1',
  edit: 'm4 16-1 5 5-1L21 7q2-2-2-5-1-1-3 1ZM14 5l5 5',
};

export function DetailIcon({ name }: { name: keyof typeof drawings }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={drawings[name]} />
    </svg>
  );
}

export function StopDisclosure({
  venue = false,
  children,
}: {
  venue?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const [state, setState] = useState<'initial' | 'open' | 'closed'>('initial');
  const open = state === 'open';
  return (
    <>
      <button
        type="button"
        className="twHead"
        data-venue-toggle={venue || undefined}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setState(open ? 'closed' : 'open')}
      >
        <DetailIcon name={venue ? 'ticket' : 'route'} />
        {venue ? 'Venue and booking details' : 'Travel & schedule'}
        <DetailIcon name="down" />
      </button>
      <div className="twPane" id={id} inert={!open} aria-hidden={!open}>
        <div>
          <div className="twInner">{state !== 'initial' && children}</div>
        </div>
      </div>
    </>
  );
}

export function VenueLink({
  url,
  children,
  action = false,
}: {
  url: unknown;
  children: ReactNode;
  action?: boolean;
}) {
  const href = web(url);
  if (!href) return null;
  return (
    <a href={href} className={action ? 'cta' : undefined} target="_blank" rel="noopener noreferrer">
      {children}
      {action ? <Icon name="arrow" /> : <DetailIcon name="external" />}
    </a>
  );
}
