'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useTravel } from '@/components/providers/travel-provider';
import { accountSections } from '@/data/account-sections';
import { Icon } from '@/components/ui/icon';
import { EmptyState, Modal, PageHeading } from '@/components/ui/primitives';
import { formatCurrency } from '@/lib/travel-state';
import { downloadJson } from '@/lib/download-json';
import { SavedPage } from '@/features/trips/saved-page';
import type { WorkspaceEntry } from '@/types/travel';

export function AccountWorkspace({ sectionId = 'overview' }: { sectionId?: string }) {
  const { state, update, ready, notify } = useTravel();
  const router = useRouter();
  const [compact, setCompact] = useState(false);
  const [editing, setEditing] = useState<WorkspaceEntry | 'new' | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [filter, setFilter] = useState('All');
  const [hidden, setHidden] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const section = accountSections.find((item) => item.id === sectionId);
  if (!ready)
    return (
      <div className="container section">
        <p role="status">Opening your workspace…</p>
      </div>
    );
  if (!state.profile)
    return (
      <div className="container">
        <PageHeading
          eyebrow="Your own little corner of the world"
          title="Make yourself at home."
          description="Enter the demo workspace to explore travel planning, budgeting, and your personal notebook."
        />
        <EmptyState
          title="Your plans belong together."
          description="Use the clearly labeled demo sign-in to try the account experience. No real credentials are required."
        >
          <Link href="/auth" className="button">
            Open demo sign-in <Icon name="arrow" />
          </Link>
        </EmptyState>
      </div>
    );
  const totalSpent = state.expenses.reduce((sum, item) => sum + item.amount, 0);
  const entries = state.entries.filter(
    (entry) =>
      entry.section === sectionId &&
      (filter === 'All' || (filter === 'Completed' ? entry.completed : !entry.completed)),
  );
  function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (sectionId === 'spending' && editing === 'new') {
      const amount = Number(data.get('amount'));
      if (!Number.isFinite(amount) || amount <= 0) {
        notify('Enter an amount greater than zero.');
        return;
      }
      update((s) => ({
        ...s,
        expenses: [
          ...s.expenses,
          {
            id: crypto.randomUUID(),
            title: String(data.get('title')).trim(),
            amount,
            category: String(data.get('category')),
            paid: true,
          },
        ],
      }));
    } else {
      const entry: WorkspaceEntry = {
        id: editing && editing !== 'new' ? editing.id : crypto.randomUUID(),
        section: sectionId,
        title: String(data.get('title')).trim(),
        detail: String(data.get('detail')).trim(),
        completed: editing && editing !== 'new' ? editing.completed : false,
      };
      update((s) => ({
        ...s,
        entries:
          editing === 'new'
            ? [...s.entries, entry]
            : s.entries.map((item) => (item.id === entry.id ? entry : item)),
      }));
    }
    setEditing(null);
    notify('Saved to your workspace.');
  }
  return (
    <div className={`account-layout ${compact ? 'compact' : ''}`}>
      <aside className="account-sidebar">
        <div className="account-identity">
          <span className="avatar">{state.profile.name.charAt(0).toUpperCase()}</span>
          {!compact && (
            <div>
              <strong>{state.profile.name}</strong>
              <small>Demo workspace</small>
            </div>
          )}
        </div>
        <button
          className="text-link sidebar-toggle"
          onClick={() => setCompact(!compact)}
          aria-label="Toggle account navigation"
        >
          <Icon name="menu" />
          {!compact && 'Your workspace'}
        </button>
        <nav aria-label="Account navigation">
          <Link href="/account" className={sectionId === 'overview' ? 'active' : ''}>
            <Icon name="compass" />
            {!compact && 'Overview'}
          </Link>
          {accountSections.map((item) => (
            <Link
              title={item.label}
              href={`/account/${item.id}`}
              className={sectionId === item.id ? 'active' : ''}
              key={item.id}
            >
              <Icon name={item.icon} />
              {!compact && item.label}
            </Link>
          ))}
        </nav>
        <button
          className="text-link mt-8"
          onClick={() => {
            update((s) => ({ ...s, profile: null }));
            router.push('/auth');
            notify('Signed out of the demo workspace.');
          }}
        >
          <Icon name="arrow" />
          {!compact && 'Sign out'}
        </button>
      </aside>
      <div className="account-main">
        <div className="breadcrumbs">
          <Link href="/account">Your workspace</Link>
          <span>/</span>
          <span>{section?.label ?? 'Overview'}</span>
        </div>
        <PageHeading
          eyebrow="A little more organized. A lot more possible."
          title={section?.title ?? `Good to see you, ${state.profile.name.split(' ')[0]}.`}
          description={
            section?.description ??
            'Your next adventure starts with a good idea. Keep all the little details here, and enjoy the possibilities.'
          }
          action={
            section && sectionId !== 'profile' ? (
              <button
                className="button"
                onClick={() => {
                  setSuggestion('');
                  setEditing('new');
                }}
              >
                <Icon name="plus" size={17} />
                {section.action}
              </button>
            ) : undefined
          }
        />
        {sectionId === 'overview' ? (
          <>
            <div className="grid-two">
              <div className="panel lilac">
                <p className="eyebrow">Your travel plans</p>
                <h2>{state.trips.length} adventures ahead.</h2>
                <p className="muted my-5">Big journeys and little weekends. Make room for both.</p>
                <Link href="/trips" className="button">
                  Open my trips <Icon name="arrow" />
                </Link>
              </div>
              <div className="panel">
                <p className="eyebrow">Your profile</p>
                <h3>{state.profile.name}</h3>
                <p className="muted my-4">{state.profile.email}</p>
                <Link className="text-link" href="/account/profile">
                  Make it yours →
                </Link>
              </div>
            </div>
            <div className="section">
              <h2 className="mb-7">A place for every little detail.</h2>
              <div className="grid-two">
                {accountSections.map((item) => (
                  <Link key={item.id} href={`/account/${item.id}`} className="selection-row">
                    <div className="flex items-center gap-4">
                      <Icon name={item.icon} />
                      <span>
                        <strong>{item.label}</strong>
                        <small>{item.action}</small>
                      </span>
                    </div>
                    <Icon name="arrow" />
                  </Link>
                ))}
              </div>
            </div>
          </>
        ) : sectionId === 'profile' ? (
          <ProfileForm />
        ) : (
          <>
            <div className="grid-two mb-8">
              <div className="panel lilac">
                <div className="flex justify-between">
                  <p className="eyebrow">
                    {sectionId === 'wallet' || sectionId === 'spending'
                      ? 'Recorded travel spending'
                      : 'A little progress'}
                  </p>
                  {sectionId === 'wallet' && (
                    <button className="text-link" onClick={() => setHidden(!hidden)}>
                      {hidden ? 'Show' : 'Hide'}
                    </button>
                  )}
                </div>
                <h2>
                  {sectionId === 'wallet' || sectionId === 'spending'
                    ? hidden
                      ? '••••'
                      : formatCurrency(totalSpent)
                    : `${state.entries.filter((item) => item.section === sectionId && item.completed).length} taken care of`}
                </h2>
                <p className="muted mt-4">
                  {sectionId === 'wallet'
                    ? 'A local planning ledger. No connected bank or payment account.'
                    : 'Small steps make the whole journey feel easier.'}
                </p>
              </div>
              <div className="panel">
                <p className="eyebrow">Your next little step</p>
                <h3>{section?.suggestions[0]}</h3>
                <p className="muted mt-4 mb-5">
                  Keep a note now. Give yourself one less thing to remember later.
                </p>
                <button
                  className="text-link"
                  onClick={() => {
                    setSuggestion(section?.suggestions[0] ?? '');
                    setEditing('new');
                  }}
                >
                  Add to your workspace <Icon name="arrow" />
                </button>
              </div>
            </div>
            {sectionId === 'plans' && (
              <Link className="button secondary mb-6" href="/trips">
                Open day-by-day trip itineraries →
              </Link>
            )}
            {sectionId === 'saved' && (
              <div className="embedded-saved">
                <SavedPage />
              </div>
            )}
            {sectionId === 'spending' ? (
              <div className="panel">
                <div className="section-heading">
                  <h3>Your expenses</h3>
                  <span className="muted">USD · {state.expenses.length} records</span>
                </div>
                {state.expenses.length ? (
                  state.expenses.map((expense) => (
                    <div className="ledger-row" key={expense.id}>
                      <span>
                        <strong>{expense.title}</strong>
                        <small>{expense.category}</small>
                      </span>
                      <strong>{formatCurrency(expense.amount)}</strong>
                      <button
                        className="icon-button"
                        aria-label={`Delete ${expense.title}`}
                        onClick={() => setDeleting(expense.id)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    title="A fresh page."
                    description="Add your first expense to see your travel spending here."
                  />
                )}
              </div>
            ) : (
              <section>
                <div className="section-heading">
                  <h3>Your {section?.label.toLowerCase()}</h3>
                  <div className="flex gap-2">
                    {['All', 'Open', 'Completed'].map((name) => (
                      <button
                        className={`chip ${filter === name ? 'selected' : ''}`}
                        key={name}
                        onClick={() => setFilter(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
                {entries.length ? (
                  <div className="grid-two">
                    {entries.map((entry) => (
                      <article className="panel" key={entry.id}>
                        <div className="flex justify-between gap-3">
                          <h3>{entry.title}</h3>
                          <input
                            aria-label={`Mark ${entry.title} completed`}
                            type="checkbox"
                            checked={entry.completed}
                            onChange={() =>
                              update((s) => ({
                                ...s,
                                entries: s.entries.map((item) =>
                                  item.id === entry.id
                                    ? { ...item, completed: !item.completed }
                                    : item,
                                ),
                              }))
                            }
                          />
                        </div>
                        <p className="muted my-5 whitespace-pre-wrap">
                          {entry.detail || 'A little idea, ready to grow.'}
                        </p>
                        <div className="flex justify-between">
                          <button className="text-link" onClick={() => setEditing(entry)}>
                            Edit details →
                          </button>
                          <button
                            className="icon-button"
                            aria-label={`Delete ${entry.title}`}
                            onClick={() => setDeleting(entry.id)}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Room for your next good idea."
                    description="Start a record below, or choose one of the suggested starting points."
                  />
                )}
              </section>
            )}
            <div className="grid-two mt-8">
              {section?.suggestions.map((idea) => (
                <button
                  className="selection-row"
                  key={idea}
                  onClick={() => {
                    setSuggestion(idea);
                    setEditing('new');
                  }}
                >
                  <span>{idea}</span>
                  <Icon name="plus" size={17} />
                </button>
              ))}
            </div>
          </>
        )}
        <p className="muted text-xs mt-10">
          Demo workspace · Saved only in this browser · No money moved, bookings made, or
          invitations sent.
        </p>
      </div>
      {editing && (
        <Modal
          title={editing === 'new' ? (section?.action ?? 'Add a note') : 'Edit your note'}
          onClose={() => setEditing(null)}
        >
          <form className="form-stack" onSubmit={saveEntry}>
            <label>
              {section?.fields[0]}
              <input
                name="title"
                required
                maxLength={100}
                defaultValue={editing === 'new' ? suggestion : editing.title}
              />
            </label>
            {sectionId === 'spending' ? (
              <>
                <label>
                  Amount (USD)
                  <input
                    name="amount"
                    type="number"
                    min="0.01"
                    max="1000000"
                    step="0.01"
                    required
                  />
                </label>
                <label>
                  Category
                  <select name="category">
                    {section?.suggestions.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <label>
                {section?.fields[1]}
                <textarea
                  name="detail"
                  maxLength={2000}
                  defaultValue={editing === 'new' ? '' : editing.detail}
                />
              </label>
            )}
            <button className="button">Save to workspace</button>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal title="Remove this record?" onClose={() => setDeleting(null)}>
          <p className="muted mb-6">
            This permanently removes the record from this browser’s workspace.
          </p>
          <div className="flex gap-3">
            <button className="button secondary" onClick={() => setDeleting(null)}>
              Keep it
            </button>
            <button
              className="button danger"
              onClick={() => {
                update((s) => ({
                  ...s,
                  entries: s.entries.filter((item) => item.id !== deleting),
                  expenses: s.expenses.filter((item) => item.id !== deleting),
                }));
                setDeleting(null);
                notify('Record removed.');
              }}
            >
              Remove record
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ProfileForm() {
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
