import { useRef, useState } from 'react';
import Link from 'next/link';
import { currentSearch } from '../recommendations/search-result';
import { plannerAmount } from './planner';
import { rights, update, useInbox, type Invite, type Sharing, type Post } from './invitations';
import { SectionCard } from './section-controls';

const names = {
  suggest: 'Suggestion',
  activity: 'Activity',
  search: 'Current searches',
  save: 'Saved',
};

function PostSummary({ post }: { post: Post }) {
  return (
    <p>
      <strong>{post.title}</strong>{' '}
      {[post.destination, post.day, post.at?.slice(0, 5)].filter(Boolean).join(' · ')}
    </p>
  );
}

export function SharedTrip({
  item,
  scope,
  hidden,
  sharing,
}: {
  item: Invite;
  scope: string;
  hidden: boolean;
  sharing: Sharing;
}) {
  const [busy, setBusy] = useState(false);
  const pending = useRef<{ amount: number; request_id: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const allowed = item.owner ? rights : item.permissions;
  const money = plannerAmount(hidden);
  const [result] = useState(() => currentSearch(scope)?.result);
  const stays = [...(result?.recommendations ?? []), ...(result?.alternatives ?? [])];
  const [index, setIndex] = useState(0);
  const stay = stays[index];
  async function add(
    entry:
      | Post
      | { kind: 'fund'; amount: number; request_id: string }
      | { kind: 'release'; allocation: string },
    form?: HTMLFormElement,
  ) {
    if (busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await update('contribute', { id: item.id, entry });
      if (entry.kind === 'fund') pending.current = null;
      form?.reset();
      setNotice(
        entry.kind === 'release'
          ? 'Returned to the original wallet.'
          : entry.kind === 'fund'
            ? 'Funds reserved.'
            : 'Added to the shared trip.',
      );
      await sharing.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="shared-trip">
      <p>
        {[item.start, item.end !== item.start && item.end].filter(Boolean).join(' – ') ||
          'Dates not set'}{' '}
        · {item.owner ? 'Organizer' : 'Invited by ' + item.contact}
      </p>
      {!allowed.length && <small>You have access to trip basics only.</small>}
      {item.stay && <p>Stay · {item.stay}</p>}
      {!!item.itinerary?.length && (
        <details>
          <summary>Shared itinerary</summary>
          {item.itinerary.map((day, i) => (
            <div key={i}>
              <strong>{day.date}</strong>
              {day.stops.map((stop, j) => (
                <p key={j}>
                  {stop.info} · {stop.name}
                </p>
              ))}
            </div>
          ))}
        </details>
      )}
      {(allowed.includes('search') || allowed.includes('save')) && (
        <section>
          <strong>Share a search result</strong>
          {stay ? (
            <>
              <label>
                Stay from Current searches
                <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
                  {stays.map((s, i) => (
                    <option key={s.id} value={i}>
                      {s.destination} · {s.accommodation?.name}
                    </option>
                  ))}
                </select>
              </label>
              <small>Only the city and accommodation name are shared.</small>
              <div className="invite-actions">
                {(['search', 'save'] as const).map(
                  (kind) =>
                    allowed.includes(kind) && (
                      <button
                        key={kind}
                        className="account-control"
                        disabled={busy}
                        onClick={() =>
                          add({
                            kind,
                            title: stay.accommodation?.name || stay.destination,
                            destination: stay.destination,
                          })
                        }
                      >
                        {kind === 'save' ? 'Save search' : 'Add to Current searches'}
                      </button>
                    ),
                )}
              </div>
            </>
          ) : (
            <Link href="/account/trips?tab=search">Run a search first →</Link>
          )}
        </section>
      )}
      {(['activity', 'suggest'] as const).map(
        (kind) =>
          allowed.includes(kind) && (
            <form
              key={kind}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const title = String(data.get('title')).trim();
                void add(
                  kind === 'activity'
                    ? { kind, title, day: String(data.get('day')), at: String(data.get('at')) }
                    : { kind, title },
                  e.currentTarget,
                );
              }}
            >
              <label>
                {names[kind]}
                <input name="title" required maxLength={200} pattern={String.raw`.*\S.*`} />
              </label>
              {kind === 'activity' && (
                <>
                  <label>
                    Date
                    <input
                      type="date"
                      required
                      min={item.start || undefined}
                      max={item.end || undefined}
                      defaultValue={item.start || ''}
                      name="day"
                    />
                  </label>
                  <label>
                    Local time
                    <input type="time" required name="at" />
                  </label>
                </>
              )}
              <button disabled={busy} className="account-control">
                {kind === 'activity' ? 'Add activity' : 'Make suggestion'}
              </button>
            </form>
          ),
      )}
      {item.posts?.map((post, i) => (
        <section key={i}>
          <small>{names[post.kind]}</small>
          <PostSummary post={post} />
          {post.kind === 'search' && allowed.includes('save') && (
            <button
              className="account-control"
              disabled={busy}
              onClick={() => add({ ...post, kind: 'save' })}
            >
              Save shared search
            </button>
          )}
        </section>
      ))}
      {(allowed.includes('fund') || allowed.includes('balances') || !!item.funds?.length) && (
        <section>
          <strong>Trip funds {sharing.inbox?.mode === 'test' ? '· Test mode' : ''}</strong>
          {item.total !== undefined && <p>Reserved for the group · {money(item.total)}</p>}
          <small>
            Reservations reduce available wallet funds until released. You or a manager can return
            them only to the original wallet.
          </small>
          {allowed.includes('fund') &&
            (sharing.inbox?.mode === 'off' ? (
              <p>Funding unavailable.</p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const amount = Math.round(
                    Number(new FormData(e.currentTarget).get('amount')) * 100,
                  );
                  if (
                    confirm(
                      'Reserve USD ' +
                        (amount / 100).toFixed(2) +
                        ' from your own wallet for ' +
                        item.destination +
                        '?',
                    )
                  ) {
                    if (pending.current?.amount !== amount)
                      pending.current = { amount, request_id: crypto.randomUUID() };
                    void add({ kind: 'fund', ...pending.current }, e.currentTarget);
                  }
                }}
              >
                <label>
                  Amount from my wallet (USD)
                  <input type="number" name="amount" required step=".01" min=".01" max="5000" />
                </label>
                <button className="tw-btn" disabled={busy}>
                  Add funds
                </button>
                <Link href="/account/wallet">Open wallet →</Link>
              </form>
            ))}
          {item.funds?.map((f) => (
            <div key={f.id} className="tw-between">
              <span>
                {f.mine ? 'You' : 'Group member'} · {money(f.amount)}
              </span>
              <button
                className="account-control"
                disabled={busy}
                onClick={() => {
                  if (confirm('Release this reservation to its original wallet?'))
                    void add({ kind: 'release', allocation: f.id });
                }}
              >
                Release
              </button>
            </div>
          ))}
        </section>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function SharedEntries({ kind, query }: { kind: Post['kind']; query: string }) {
  const { inbox } = useInbox();
  const spaces = new Map(
    inbox?.invitations.filter((i) => i.status === 'approved').map((i) => [i.space, i]),
  );
  const entries = [...spaces.values()].flatMap((i) =>
    (i.posts ?? [])
      .filter(
        (p) =>
          p.kind === kind &&
          [p.title, p.destination, i.destination]
            .join(' ')
            .toLowerCase()
            .includes(query.toLowerCase()),
      )
      .map((p) => ({ p, trip: i.destination })),
  );
  if (!entries.length) return null;
  return (
    <SectionCard
      title={
        kind === 'save'
          ? 'Shared saved searches'
          : kind === 'activity'
            ? 'Shared activities'
            : 'Shared current searches'
      }
      action={<Link href="/account/friends">Manage in Friends →</Link>}
    >
      {entries.map(({ p, trip }, i) => (
        <div key={i} className="account-row">
          <div>
            <small>{trip}</small>
            <PostSummary post={p} />
          </div>
        </div>
      ))}
    </SectionCard>
  );
}
