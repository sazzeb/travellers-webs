'use client';
import { useEffect, useState } from 'react';
import { useTravel } from '@/components/providers/travel-provider';
import { searchSteps } from '@/data/search-steps';
import { destinations } from '@/data/catalog';
import { ContentCard } from '@/components/travel/content-card';
import { TripDialog } from '@/components/travel/trip-dialog';
import { Icon } from '@/components/ui/icon';
import { PageHeading } from '@/components/ui/primitives';
import { toggleId } from '@/lib/travel-state';

export function TripSearch() {
  const { state, update, ready } = useTravel();
  const [step, setStep] = useState(0);
  const [compact, setCompact] = useState(false);
  const [results, setResults] = useState(false);
  const [create, setCreate] = useState(false);
  const brief = state.brief;
  const current = searchSteps[step];
  const setField = (key: string, value: string) =>
    update((s) => ({ ...s, brief: { ...s.brief, [key]: value } }));
  useEffect(() => {
    if (!ready) return;
    const destination = new URLSearchParams(window.location.search).get('destination');
    if (destination) update((s) => ({ ...s, brief: { ...s.brief, Destination: destination } }));
  }, [ready, update]);
  const field = (label: string, type = 'text', placeholder = '') => (
    <label key={label}>
      {label}
      <input
        type={type}
        value={brief[label] ?? ''}
        placeholder={placeholder}
        min={type === 'number' ? '1' : undefined}
        onChange={(e) => setField(label, e.target.value)}
      />
    </label>
  );
  return (
    <div className="container">
      <PageHeading
        eyebrow="A trip shaped around you"
        title="Find your kind of somewhere."
        description="Start with the basics or jump to a preference. Every step is optional. Your brief stays with you."
      />
      <div className={`search-workspace ${compact ? 'compact' : ''}`}>
        <aside className="step-sidebar">
          <button
            className="text-link mb-5"
            onClick={() => setCompact(!compact)}
            aria-label="Toggle search steps"
          >
            <Icon name="menu" />
            {!compact && 'Your preferences'}
          </button>
          <nav aria-label="Trip search steps">
            {searchSteps.map((item, index) => (
              <button
                key={item.title}
                title={item.title}
                aria-current={step === index ? 'step' : undefined}
                className={step === index ? 'active' : ''}
                onClick={() => {
                  setStep(index);
                  setResults(false);
                }}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                {!compact && item.title}
              </button>
            ))}
          </nav>
        </aside>
        <section className="panel search-form" aria-label={current.title}>
          <div className="flex justify-between items-center mb-5">
            <p className="eyebrow mb-0">Your next adventure</p>
            <span className="muted text-xs">{String(step + 1).padStart(2, '0')} / 20</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${((step + 1) / 20) * 100}%` }} />
          </div>
          <h2 className="mt-8">{current.title}</h2>
          <p className="muted mt-4 mb-8">{current.description}</p>
          <div className="form-stack" key={step}>
            {step === 0 && (
              <>
                {field('Origin', 'text', 'Your city or nearest airport')}
                {field('Destination', 'text', 'Barcelona, Lisbon, somewhere new…')}
                <div className="flex gap-2 flex-wrap">
                  {destinations.map((item) => (
                    <button
                      key={item.id}
                      className={`chip ${brief.Destination === item.city ? 'selected' : ''}`}
                      onClick={() => setField('Destination', item.city)}
                    >
                      {item.city}
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 1 && (
              <>
                <div className="form-grid">
                  {field('Departure', 'date')}
                  {field('Return', 'date')}
                </div>
                {brief.Return && brief.Departure && brief.Return < brief.Departure && (
                  <p role="alert" className="error-text">
                    Choose a return date after your departure.
                  </p>
                )}
                {field('Nights', 'number', '3')}
                <label className="flex-row items-center">
                  <input
                    type="checkbox"
                    checked={brief.Flexible === 'Yes'}
                    onChange={(e) => setField('Flexible', e.target.checked ? 'Yes' : 'No')}
                  />
                  My dates are flexible
                </label>
              </>
            )}
            {step === 2 && (
              <>
                {field('Adults', 'number', '2')}
                {field('Children', 'number', '0')}
              </>
            )}
            {step === 3 && (
              <>
                {field('Budget', 'number', '1500')}
                <label>
                  Currency
                  <select
                    value={brief.Currency ?? 'USD'}
                    onChange={(e) => setField('Currency', e.target.value)}
                  >
                    {['USD', 'EUR', 'GBP', 'JPY'].map((currency) => (
                      <option key={currency}>{currency}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {current.options && (
              <div className="option-grid">
                {current.options.map((option) => (
                  <button
                    className={`option-card ${(brief[current.title] ?? '').split('|').includes(option) ? 'selected' : ''}`}
                    aria-pressed={(brief[current.title] ?? '').split('|').includes(option)}
                    key={option}
                    onClick={() =>
                      setField(
                        current.title,
                        toggleId(
                          (brief[current.title] ?? '').split('|').filter(Boolean),
                          option,
                        ).join('|'),
                      )
                    }
                  >
                    <Icon
                      name={
                        (brief[current.title] ?? '').split('|').includes(option) ? 'check' : 'plus'
                      }
                    />
                    {option}
                  </button>
                ))}
              </div>
            )}
            {step === 17 && (
              <>
                <label>
                  Must-haves
                  <textarea
                    value={brief['Must-haves'] ?? ''}
                    onChange={(e) => setField('Must-haves', e.target.value)}
                    placeholder="An ocean view, a favorite museum…"
                  />
                </label>
                <label>
                  Prefer to avoid
                  <textarea
                    value={brief.Exclusions ?? ''}
                    onChange={(e) => setField('Exclusions', e.target.value)}
                    placeholder="Long transfers, crowded attractions…"
                  />
                </label>
              </>
            )}
            {step === 19 && (
              <>
                {Object.entries(brief)
                  .filter(([, value]) => value)
                  .map(([key, value]) => (
                    <div className="review-row" key={key}>
                      <strong>{key}</strong>
                      <span>{value.replaceAll('|', ', ')}</span>
                    </div>
                  ))}
                {!Object.keys(brief).length && (
                  <p className="muted">
                    An open mind is a great starting point. Explore our editorial picks below.
                  </p>
                )}
                <button className="button" onClick={() => setResults(true)}>
                  Explore matching inspiration <Icon name="arrow" />
                </button>
              </>
            )}
          </div>
          <div className="step-actions">
            <button
              className="button secondary"
              disabled={step === 0}
              onClick={() => setStep(step - 1)}
            >
              Back
            </button>
            {step < 19 && (
              <button className="button" onClick={() => setStep(step + 1)}>
                Continue <Icon name="arrow" />
              </button>
            )}
          </div>
        </section>
        <aside className="trip-brief">
          <div className="brief-title">
            <Icon name="compass" />
            <h3>Your trip brief</h3>
            <p>A little more you, with every choice.</p>
          </div>
          <div className="brief-body">
            {Object.entries(brief)
              .filter(([, value]) => value)
              .slice(0, 9)
              .map(([key, value]) => (
                <div key={key}>
                  <p className="eyebrow">{key}</p>
                  <p>{value.replaceAll('|', ' · ')}</p>
                </div>
              ))}
            {!Object.keys(brief).length && (
              <p className="muted">
                Your possibilities will collect here. Start wherever feels right.
              </p>
            )}
            <button className="button secondary w-full mt-5" onClick={() => setStep(19)}>
              Review my brief
            </button>
            <button className="text-link mt-5" onClick={() => update((s) => ({ ...s, brief: {} }))}>
              Clear preferences
            </button>
          </div>
        </aside>
      </div>
      {results && (
        <section className="section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A starting point for your adventure</p>
              <h2>Some places to fall for.</h2>
              <p className="muted mt-3">
                Editorial suggestions from our demo collection, not live search results.
              </p>
            </div>
            <button className="button" onClick={() => setCreate(true)}>
              Start a trip
            </button>
          </div>
          <div className="card-grid">
            {[...destinations]
              .sort(
                (a, b) =>
                  Number(b.city.toLowerCase().includes((brief.Destination ?? ' ').toLowerCase())) -
                  Number(a.city.toLowerCase().includes((brief.Destination ?? ' ').toLowerCase())),
              )
              .map((item) => (
                <ContentCard key={item.id} item={item} />
              ))}
          </div>
        </section>
      )}
      {create && <TripDialog destination={brief.Destination} onClose={() => setCreate(false)} />}
    </div>
  );
}
