import { useState } from 'react';
import { SectionCard, createSettingsDialog } from './section-controls';
import {
  labels,
  presets,
  tier,
  rights,
  update,
  useInbox,
  type Right,
  type Sharing,
  type Invite,
} from './invitations';
import { SharedTrip } from './shared-trip';

const required: Partial<Record<Right, Right>> = {
  manage: 'balances',
  activity: 'itinerary',
  save: 'saved',
};

export function Access({ value, change }: { value: Right[]; change: (value: Right[]) => void }) {
  function toggle(key: Right) {
    const access = new Set(value);
    if (access.delete(key)) {
      for (const right of rights) if (required[right] === key) access.delete(right);
    } else {
      access.add(key);
      const view = required[key];
      if (view) access.add(view);
    }
    change([...access]);
  }
  return (
    <div className="trip-access">
      <label>
        Access level
        <select value={tier(value)} onChange={(e) => change(presets[e.target.value])}>
          {Object.keys(presets).map((name) => (
            <option key={name}>{name}</option>
          ))}
          <option disabled>Custom</option>
        </select>
      </label>
      <small>
        All invitations show destination, dates and organizer email. Customize any level below.
      </small>
      {['Who can see your information', 'Trip planning', 'Trip funds'].map((label, index) => (
        <fieldset key={label}>
          <legend>{label}</legend>
          {[rights.slice(0, 4), rights.slice(4, 8), rights.slice(8)][index].map((key) => (
            <label key={key}>
              <input type="checkbox" checked={value.includes(key)} onChange={() => toggle(key)} />
              {labels[key]}
            </label>
          ))}
        </fieldset>
      ))}
      <small>
        Only this shared trip is included. Managers can return funds to contributors, never spend
        from their wallets or access their cards.
      </small>
    </div>
  );
}

function AccessEditor({
  initial,
  refresh,
  id,
}: {
  initial: Right[];
  refresh: Sharing['refresh'];
  id?: string;
}) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
          if (id) await update('decision', { id, action: 'edit', access: { permissions: value } });
          else await update('defaults', { permissions: value });
          setStatus('Permissions saved.');
          await refresh();
        } catch (err) {
          setStatus((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Access
        value={value}
        change={(next) => {
          setStatus('');
          setValue(next);
        }}
      />
      <button className="tw-btn" disabled={busy}>
        {id ? 'Save permissions' : 'Save defaults'}
      </button>
      {status && <p role="status">{status}</p>}
    </form>
  );
}

function InvitationRow({
  item,
  sharing,
  scope,
  hidden,
}: {
  item: Invite;
  sharing: Sharing;
  scope: string;
  hidden: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { owner, status, permissions, id } = item;
  function action(label: string, action: string) {
    return (
      <button
        className="account-control"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            await update('decision', { id, action });
            await sharing.refresh();
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {label}
      </button>
    );
  }
  return (
    <article className="trip-invite">
      <div className="tw-between">
        <strong>{item.destination}</strong>
        <span className={'status ' + status}>{status}</span>
      </div>
      <p>
        {owner ? 'To' : 'From'} {item.contact}
      </p>
      <small>{[item.start, item.end !== item.start && item.end].filter(Boolean).join(' – ')}</small>
      <details>
        <summary>{tier(permissions)} · Permissions</summary>
        <p>Trip dates, destination and organizer email</p>
        {permissions.map((r) => (
          <p key={r}>{labels[r]}</p>
        ))}
      </details>
      {status === 'accepted' && (
        <small>{owner ? 'Approve to activate access.' : 'Waiting for organizer approval.'}</small>
      )}
      <div className="invite-actions">
        {!owner && status === 'pending' && (
          <>
            {action('Accept', 'accept')}
            {action('Reject', 'reject')}
          </>
        )}
        {owner && status === 'accepted' && (
          <>
            {action('Approve', 'approve')}
            {action('Reject', 'reject')}
          </>
        )}
        {owner &&
          !['revoked', 'rejected'].includes(status) &&
          createSettingsDialog(
            'Edit access',
            'Edit access',
            <AccessEditor initial={permissions} refresh={sharing.refresh} id={id} />,
            false,
          )}
        {status === 'approved' &&
          createSettingsDialog(
            'Open shared trip',
            item.destination,
            <SharedTrip item={item} scope={scope} hidden={hidden} sharing={sharing} />,
            false,
          )}
        {((owner && status === 'pending') ||
          status === 'approved' ||
          (!owner && status === 'accepted')) &&
          action(
            owner ? (status === 'pending' ? 'Cancel invitation' : 'Revoke access') : 'Leave trip',
            'revoke',
          )}
      </div>
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

export function Invitations({
  sharing,
  scope,
  hidden,
  ownedOnly = false,
}: {
  sharing: Sharing;
  scope: string;
  hidden: boolean;
  ownedOnly?: boolean;
}) {
  const [filter, setFilter] = useState('all');
  const rows = sharing.inbox?.invitations.filter((r) => !ownedOnly || r.owner) ?? [];
  const visible = rows.filter((r) => filter === 'all' || r.status === filter);
  return (
    <SectionCard
      title={ownedOnly ? 'Access by invitation' : 'Trip invitations'}
      action={
        <button className="account-control" onClick={() => void sharing.refresh()}>
          Refresh
        </button>
      }
    >
      {sharing.error ? (
        <p role="alert">Could not load invitations. Refresh to retry.</p>
      ) : !sharing.inbox ? (
        <p>Loading invitations…</p>
      ) : (
        <>
          <div className="invite-actions filters">
            {['all', 'pending', 'accepted', 'approved', 'rejected', 'revoked'].map((s) => (
              <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>
                {s} ({s === 'all' ? rows.length : rows.filter((r) => r.status === s).length})
              </button>
            ))}
          </div>
          {!visible.length && <p>No {filter === 'all' ? '' : filter + ' '}invitations.</p>}
          {visible.map((item) => (
            <InvitationRow key={item.id} {...{ item, sharing, scope, hidden }} />
          ))}
        </>
      )}
    </SectionCard>
  );
}

export function TripPrivacy({ scope, hidden }: { scope: string; hidden: boolean }) {
  const sharing = useInbox();
  return (
    <>
      <SectionCard title="Default invitation access">
        <p>Applies to new invitations. Change existing access separately below.</p>
        {sharing.inbox && (
          <div className="tw-panel">
            <AccessEditor initial={sharing.inbox.defaults} refresh={sharing.refresh} />
          </div>
        )}
      </SectionCard>
      <Invitations sharing={sharing} scope={scope} hidden={hidden} ownedOnly />
    </>
  );
}
