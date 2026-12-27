import { useState } from 'react';
import { Icon } from '@/components/ui/icon';
import type { Companion } from './planner';
import type { PanelProps } from './section-props';
import { SectionCard, SettingsRow, createSettingsDialog } from './section-controls';
import { Access, Invitations } from './invitation-access';
import { useInbox, type Sharing, type Right } from './invitations';

function CompanionForm({
  data,
  edit,
  index,
}: Pick<PanelProps, 'data' | 'edit'> & { index?: number }) {
  const [error, setError] = useState('');
  const existing = index === undefined ? undefined : data.friends[index];
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const name = String(fields.get('name')).trim();
        const email = String(fields.get('email')).trim();
        if (
          data.friends.some(
            (friend, i) => i !== index && friend.email.toLowerCase() === email.toLowerCase(),
          )
        ) {
          event.stopPropagation();
          setError('A companion with this email already exists.');
          return;
        }
        const friends = [...data.friends];
        if (index === undefined) friends.unshift({ name, email });
        else friends[index] = { name, email };
        edit({ friends });
      }}
    >
      <label>
        Companion name
        <input
          name="name"
          required
          maxLength={70}
          pattern={String.raw`.*\S.*`}
          defaultValue={existing?.name}
        />
      </label>
      <label>
        Companion email
        <input
          type="email"
          name="email"
          required
          maxLength={254}
          pattern={String.raw`.+@.+\..+`}
          defaultValue={existing?.email}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="tw-btn">{existing ? 'Save changes' : 'Add companion'}</button>
    </form>
  );
}

function Invitation({
  friend,
  currentTrips,
  trip,
  account,
  sharing,
}: Pick<PanelProps, 'currentTrips' | 'trip' | 'account'> & {
  friend: Companion;
  sharing: Sharing;
}) {
  const [permissions, setCustom] = useState<Right[]>(sharing.inbox?.defaults ?? []);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  if (sent) return <p role="status">Invitation sent to {friend.email}.</p>;
  if (!currentTrips.length) return <p>Save an upcoming trip to invite {friend.name}.</p>;
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const id = new FormData(event.currentTarget).get('trip');
        const selected = currentTrips.find((item) => item.id === id);
        if (!selected) return;
        setBusy(true);
        setError('');
        try {
          const response = await fetch('/api/platform/api/v1/trips/invitations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: friend.name,
              email: friend.email,
              trip: selected.id,
              permissions,
              stay: selected.name,
              itinerary: selected.days
                .filter((d) => d.date)
                .map((d) => ({
                  date: d.date,
                  stops: d.stops.map(({ name, info }) => ({ name, info })),
                })),
              destination: selected.destination,
              start: selected.days[0]?.date || undefined,
              end: selected.days.at(-1)?.date || undefined,
            }),
          });
          if (response.ok) {
            setSent(true);
            void sharing.refresh();
          } else if (response.status === 409)
            setError('This companion already has an active invitation for this trip.');
          else if (response.status === 429)
            setError('Too many invitations. Please try again later.');
          else if (response.status === 422)
            setError(
              'Check the companion’s name, email and trip dates. You cannot invite yourself.',
            );
          else if (response.status === 401) setError('Sign in again to send an invitation.');
          else setError('Could not confirm delivery. Please try again later.');
        } catch {
          setError('Could not confirm delivery. Check your connection.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <p>
        Invite {friend.name} at {friend.email}.
      </p>
      <label>
        Trip
        <select name="trip" required defaultValue={trip?.id} disabled={busy}>
          {currentTrips.map((item) => (
            <option key={item.id} value={item.id}>
              {[
                item.destination,
                item.name,
                item.days[0]?.date,
                item.days.length > 1 && item.days.at(-1)?.date,
              ]
                .filter(Boolean)
                .join(' · ')}
            </option>
          ))}
        </select>
      </label>
      <Access value={permissions} change={setCustom} />
      <small>
        A private copy of the stay name and itinerary is stored for access changes. Only approved
        companions see the details you allow. The email includes the destination, dates and your
        reply address ({account.email}).
      </small>
      {error && <p role="alert">{error}</p>}
      <button className="tw-btn" disabled={busy}>
        {busy ? 'Sending…' : 'Send invitation'}
      </button>
    </form>
  );
}

export function Companions(props: PanelProps) {
  const { data, edit } = props;
  const sharing = useInbox();
  return (
    <>
      <SectionCard
        title="Travel companions"
        action={createSettingsDialog(
          '+ Add',
          'Add companion',
          <CompanionForm data={data} edit={edit} />,
        )}
      >
        {data.friends.map((friend, i) => (
          <SettingsRow
            key={friend.email || i}
            title={friend.name}
            info={friend.email || 'No email added'}
            icon="user"
          >
            {friend.email &&
              createSettingsDialog(
                'Invite to trip',
                'Invite to trip',
                sharing.inbox ? (
                  <Invitation {...props} friend={friend} sharing={sharing} />
                ) : sharing.error ? (
                  <button className="account-control" onClick={() => void sharing.refresh()}>
                    Retry loading permissions
                  </button>
                ) : (
                  <p>Loading permissions…</p>
                ),
                false,
              )}
            {createSettingsDialog(
              friend.email ? 'Edit' : 'Add email',
              'Edit companion',
              <CompanionForm data={data} edit={edit} index={i} />,
            )}
            <button
              aria-label={'Remove ' + friend.name}
              onClick={() => edit({ friends: data.friends.filter((_, j) => j !== i) })}
            >
              <Icon name="trash" />
            </button>
          </SettingsRow>
        ))}
      </SectionCard>
      <Invitations sharing={sharing} scope={props.account.scope ?? ''} hidden={data.hidden} />
    </>
  );
}
