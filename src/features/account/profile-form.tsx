import { Modal } from '@/components/ui/primitives';
import { downloadJson } from '@/lib/download-json';
import { useState } from 'react';
import { useTravel } from '@/components/providers/travel-provider';
export function ProfileForm() {
  const { state, update, notify } = useTravel();
  const [confirmClear, setConfirmClear] = useState(false);
  return (
    <div className="grid-two">
      <form
        className="panel form-stack"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          update((s) => ({
            ...s,
            profile: {
              name: String(data.get('name')).trim(),
              email: String(data.get('email')).trim(),
              pace: String(data.get('pace')),
              notifications: data.get('notifications') === 'on',
            },
          }));
          notify('Profile preferences saved.');
        }}
      >
        <h3>The basics</h3>
        <label>
          Your name
          <input name="name" required defaultValue={state.profile?.name} />
        </label>
        <label>
          Email for this demo profile
          <input name="email" type="email" required defaultValue={state.profile?.email} />
        </label>
        <label>
          Your travel pace
          <select name="pace" defaultValue={state.profile?.pace}>
            <option>Unhurried</option>
            <option>Balanced</option>
            <option>Adventurous</option>
          </select>
        </label>
        <label className="flex-row items-center">
          <input
            type="checkbox"
            name="notifications"
            defaultChecked={state.profile?.notifications}
          />
          Remember notification preference
        </label>
        <button className="button">Save preferences</button>
      </form>
      <div className="form-stack">
        <div className="panel">
          <h3>Your data, your choice.</h3>
          <p className="muted my-4">
            This demo stores your travel notebook in this browser. It has no server account, email
            delivery, or identity verification. Avoid entering sensitive information.
          </p>
          <button
            className="button secondary"
            onClick={() => {
              downloadJson(state, 'travelwise-workspace.json');
            }}
          >
            Export my workspace
          </button>
        </div>
        <div className="panel">
          <h3>A fresh start</h3>
          <p className="muted my-4">
            Clear your profile, saved places, trips, and workspace records on this device.
          </p>
          <button className="text-link" onClick={() => setConfirmClear(true)}>
            Clear local workspace →
          </button>
        </div>
      </div>
      {confirmClear && (
        <Modal title="Clear your entire workspace?" onClose={() => setConfirmClear(false)}>
          <p className="muted mb-6">
            Export your data first if you want to keep it. This action cannot be undone.
          </p>
          <button
            className="button danger"
            onClick={() => {
              update((s) => ({
                version: 1,
                theme: s.theme,
                profile: null,
                savedIds: [],
                trips: [],
                expenses: [],
                entries: [],
                brief: {},
              }));
              setConfirmClear(false);
              notify('Local workspace cleared.');
            }}
          >
            Clear all local data
          </button>
        </Modal>
      )}
    </div>
  );
}
