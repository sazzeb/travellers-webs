import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { filterKey as storageKey, firstForm } from '../design/guest-search';
import { Icon } from '@/components/ui/icon';
import { PrototypeDialog } from '../design/design-prototype';
import { DestinationPicker } from '../design/destination-picker';
import { destinationActions } from '../design/destination-selection';
import {
  findBrief,
  locationStep,
  searchBlockReason,
  selectedGroups,
  type TripFields,
} from '../design/trip-filter-selection';
import { submitTrip } from '../design/trip-search-request';
import { useDesignPrototype } from '../design/use-design-prototype';
import { themedFrame } from '../design/route-screens';
import type { DesignAction } from '../design/types';
import type { TripResult } from '../recommendations/search-result';
import steps from './trip-filters.json';
import { firstInterest, labels, icons } from './trip-steps';
import { applyPreferences, changeGroup } from './preference-fields';
import { countFields, disabledForParty } from '../design/travel-party';
import { TripReview } from './trip-review';
import { TripFilterForm } from './trip-filter-form';
import { buildTripReview } from './trip-review-fields';

import './trip-search.scss';

// These three original interactive forms use the same bindings as public Search Trip.
const filterFormIds: Record<number, string> = { 0: firstForm, 1: '61:58510', 3: '61:58957' };

type TripSearchProps = {
  scope: string;
  dark: boolean;
  interests?: TripFields;
  tripBasics?: TripFields;
  onResult: (result: TripResult) => void;
};

export function AccountTripSearch(props: TripSearchProps) {
  const [version, reset] = useState(0);
  return (
    <TripSearchBuilder
      {...props}
      key={version}
      reset={() => {
        try {
          sessionStorage.removeItem(storageKey);
        } catch {}
        reset((v) => v + 1);
      }}
    />
  );
}

function TripSearchBuilder({
  scope,
  dark,
  interests,
  tripBasics,
  reset,
  onResult,
}: TripSearchProps & { reset: () => void }) {
  const { screen, variables, execute, overlays, closeOverlay, error, loading } = useDesignPrototype(
    filterFormIds[0],
    scope,
    true,
    dark,
  );
  const [draft] = useState(() => {
    if (scope && typeof window !== 'undefined') {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
        if (saved?.scope === scope && saved.screen === filterFormIds[0] && saved.fields) {
          return {
            fields: saved.fields as TripFields,
            resume: saved.resume === true,
            step: Number.isInteger(saved.step) && labels[saved.step] ? Number(saved.step) : 0,
          };
        }
      } catch {
        /* Start a fresh brief when tab storage is unavailable. */
      }
    }
    return { step: 0, fields: {}, resume: false };
  });
  const [step, setStep] = useState(draft.step);
  const [fields, setFields] = useState<TripFields>(draft.fields);
  const [collapsed, setCollapsed] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const pendingSearch = useRef<AbortController | null>(null);
  const root = useRef<HTMLElement>(null);
  const resumed = useRef(false);
  const resume = useEffectEvent(() => void search());
  useEffect(() => () => pendingSearch.current?.abort(), []);
  // The first autosave replaces the one-use resume marker with a normal,
  // editable draft. A retry, refresh or Back must not post a second search.
  useEffect(() => {
    if (!screen || !draft.resume || resumed.current) return;
    const timer = window.setTimeout(() => {
      resumed.current = true;
      resume();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [screen, draft.resume]);
  useEffect(() => {
    if (!scope || !screen) return;
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ scope, screen: filterFormIds[0], step, variables, fields }),
      );
    } catch {
      /* In-memory search still works. */
    }
  }, [scope, screen, step, variables, fields]);
  const form = screen?.children?.find((layer) => layer.name.endsWith(' · Form'));
  const target = filterFormIds[step];
  const needsForm = target && form?.name !== labels[step] + ' · Form';
  useEffect(() => {
    if (screen && needsForm && !loading && !error)
      execute([{ kind: 'INTERNAL_NODE', target, navigation: 'NAVIGATE' }]);
  }, [screen, needsForm, loading, error, execute, target]);
  const tripBrief = screen && findBrief(screen);
  if (!screen || !tripBrief)
    return (
      <div role="status">
        {error || 'Loading trip filters…'}
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </div>
    );
  const groups = selectedGroups(tripBrief, variables, fields);
  const locations = locationStep(groups, variables);
  // A saved draft may predate the location requirement.
  if (step !== 0 && locations.issue) {
    setStep(0);
    return null;
  }
  const { country, choices, place, destinations } = buildTripReview(groups, variables);
  const searchBlocker = searchBlockReason(screen, variables, fields);
  function navigateToStep(index: number) {
    if (busy) return;
    setNotice('');
    setStep(index);
    root.current?.scrollIntoView({ block: 'start' });
  }
  function requestStep(index: number) {
    if (index !== 0 && locations.issue) {
      if (locations.picker) setPickerTarget(index);
      else setNotice(locations.issue);
      return;
    }
    navigateToStep(index);
  }
  function handleDesignActions(actions: DesignAction[]) {
    const nav = actions.find((a) => a.kind === 'INTERNAL_NODE' && a.navigation === 'NAVIGATE');
    if (nav?.target) {
      const target = themedFrame(nav.target, false);
      const next = Object.entries(filterFormIds).find(([, id]) => id === target);
      const index = next
        ? Number(next[0])
        : target === '61:58619'
          ? 2
          : target === '61:59236'
            ? 4
            : -1;
      if (index >= 0 && index !== step) {
        execute(actions.filter((a) => a !== nav));
        requestStep(index);
        return;
      }
    }
    execute(actions);
  }
  async function search() {
    if (!screen || searchBlocker || pendingSearch.current) return;
    const controller = new AbortController();
    pendingSearch.current = controller;
    setBusy(true);
    setNotice('');
    try {
      const result = await submitTrip(screen, variables, controller.signal, fields);
      if (!controller.signal.aborted) onResult(result);
    } catch (e) {
      if (!controller.signal.aborted)
        setNotice(e instanceof Error ? e.message : 'Search failed. Please retry.');
    } finally {
      pendingSearch.current = null;
      setBusy(false);
    }
  }
  const current = steps[step];
  const values = fields[labels[step]] ?? {};
  const party = values['Party type']?.[0];
  function updateFilterGroup(label: string, items: string[]) {
    setFields({ ...fields, [labels[step]]: changeGroup(values, label, items) });
  }
  return (
    <section className="account-builder" ref={root}>
      <div className="tw-between">
        <h2>Filter a Trip that suits your travel needs</h2>
        {(['tripBasics', 'interests'] as const).map((section) => {
          const saved = section === 'tripBasics' ? tripBasics : interests;
          if (!saved || !Object.keys(saved).length) return null;
          const merged = applyPreferences(fields, saved, section);
          const title = section === 'tripBasics' ? 'trip basics' : 'interests';
          return (
            <button
              key={section}
              type="button"
              className="account-control"
              disabled={busy || merged === fields}
              onClick={() => setFields(merged)}
            >
              {merged === fields ? 'No new ' + title + ' to apply' : 'Apply saved ' + title}
            </button>
          );
        })}
        <button
          disabled={busy}
          onClick={() => {
            if (confirm('Clear this search? Saved trips will not change.')) reset();
          }}
        >
          Reset
        </button>
      </div>
      <div className="tw-between account-brief">
        <div>
          <strong>
            {place('Leaving from') || place('Departure airports') || 'Origin'} →{' '}
            {place('Going to') ||
              destinations.join(', ') ||
              place('Region, city or neighborhood') ||
              'Destination'}
          </strong>
          <p>
            {choices.filter((x, i) => x.length && (i !== 0 || !locations.issue)).length} of 19
            sections filled · {searchBlocker ? 'Review requirements' : 'Ready to search'}
          </p>
        </div>
        <button className="account-control" onClick={() => requestStep(19)}>
          Your trip brief <Icon name="arrow" style={{ transform: 'rotate(-45deg)' }} />
        </button>
      </div>
      <div className="account-build-grid" data-mini={collapsed} data-original={!!target}>
        <nav aria-label="Trip filters">
          <div className="tw-between">
            <strong>Trip filters</strong>
            <button
              className="account-control"
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Show filter labels' : 'Collapse filter navigation'}
              onClick={() => setCollapsed(!collapsed)}
            >
              <Icon
                name={collapsed ? 'fold' : 'close'}
                style={{ transform: collapsed ? 'rotate(180deg)' : undefined }}
              />
            </button>
          </div>
          {labels.map((name, i) => (
            <div key={name}>
              {(i === 0 || i === firstInterest) && (
                <small>{i ? 'Interests and needs' : 'Trip basics'}</small>
              )}
              <button
                aria-label={name}
                title={name}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => requestStep(i)}
              >
                <Icon name={icons[i]} size={18} />
                <span>{name}</span>
                {!!choices[i]?.length && (i !== 0 || !locations.issue) && <b>✓</b>}
              </button>
            </div>
          ))}
        </nav>
        <div className="account-step">
          <select
            aria-label="Jump to a filter"
            value={step}
            onChange={(e) => requestStep(+e.target.value)}
          >
            {labels.map((name, i) => (
              <option key={name} value={i}>
                {i + 1} · {name}
              </option>
            ))}
          </select>
          {error && (
            <p role="alert">
              {error} <button onClick={() => location.reload()}>Retry</button>
            </p>
          )}
          {target ? (
            needsForm || !form ? (
              !error && <p role="status">Loading filter…</p>
            ) : (
              <TripFilterForm
                layer={form}
                variables={
                  step === 3
                    ? {
                        ...variables,
                        '61:331': fields['Travel party']?.['Party type']?.[0] ?? '',
                        '61:339': fields['Travel party']?.Adults?.[0] ?? '1',
                        '61:340': !!fields['Travel party']?.Adults?.length,
                      }
                    : variables
                }
                run={handleDesignActions}
              />
            )
          ) : (
            <>
              <small>
                {current
                  ? (step < firstInterest ? 'Trip basics' : 'Interests and needs') +
                    ' · ' +
                    (step + 1) +
                    ' of 19'
                  : 'Trip brief'}
              </small>
              <h2>{current?.title ?? 'Review your trip'}</h2>
              <p>{current?.info ?? 'Check your choices and edit any section.'}</p>
              {current ? (
                current.fields.map(({ label, kind, choices: presets }) => {
                  const selected = values[label] ?? [];
                  // Text fields already show their custom value in the input.
                  const options =
                    kind !== 'field' ? [...new Set([...presets, ...selected])] : presets;
                  const disabled = step === 2 && disabledForParty(label, party);
                  return (
                    <fieldset key={label} disabled={disabled}>
                      <legend>
                        {label} {kind === 'multi' && <span>Choose any</span>}
                      </legend>
                      {kind === 'field' && (
                        <input
                          aria-label={label}
                          type={
                            countFields.includes(label)
                              ? 'number'
                              : label.endsWith(' start')
                                ? 'time'
                                : 'text'
                          }
                          min={
                            countFields.includes(label)
                              ? ['Rooms', 'Adults'].includes(label)
                                ? 1
                                : 0
                              : undefined
                          }
                          placeholder={
                            countFields.includes(label) ? 'Enter a number' : 'Type your own choice'
                          }
                          value={selected[0] ?? ''}
                          onChange={(e) =>
                            updateFilterGroup(label, e.target.value.trim() ? [e.target.value] : [])
                          }
                        />
                      )}
                      <div>
                        {options.map((x) => (
                          <button
                            key={x}
                            aria-pressed={selected.includes(x)}
                            onClick={() =>
                              updateFilterGroup(
                                label,
                                selected.includes(x)
                                  ? selected.filter((v) => v !== x)
                                  : kind === 'multi'
                                    ? [...selected, x]
                                    : [x],
                              )
                            }
                          >
                            {x}
                          </button>
                        ))}
                      </div>
                      {label === 'Party type' && (
                        <p>
                          Select Family for children and infants. Solo uses one adult and one room.
                        </p>
                      )}
                    </fieldset>
                  );
                })
              ) : (
                <TripReview
                  choices={choices}
                  issue={searchBlocker}
                  go={requestStep}
                  from={place('Leaving from') || place('Departure airports') || 'Choose origin'}
                  to={
                    place('Going to') ||
                    destinations.join(', ') ||
                    place('Region, city or neighborhood') ||
                    Array.from(groups.get('Destinations')?.keys() ?? []).join(', ') ||
                    'Choose destination'
                  }
                />
              )}
              <div className="tw-between account-step-actions">
                <button onClick={() => requestStep(step - 1)}>
                  {current ? (
                    '←'
                  ) : (
                    <Icon name="arrow" size={17} style={{ transform: 'rotate(180deg)' }} />
                  )}{' '}
                  Back
                </button>
                {current ? (
                  <button className="tw-btn" onClick={() => requestStep(step + 1)}>
                    {step === 18 ? 'Review trip' : 'Continue'} <Icon name="arrow" />
                  </button>
                ) : busy ? (
                  <button onClick={() => pendingSearch.current?.abort()}>Cancel search</button>
                ) : (
                  <button className="tw-btn" disabled={!!searchBlocker} onClick={search}>
                    Search now <Icon name="search" />
                  </button>
                )}
              </div>
            </>
          )}
          {notice && (step !== 0 || locations.issue) && (
            <p role="alert">{step === 0 ? locations.issue : notice}</p>
          )}
        </div>
      </div>
      {country && pickerTarget !== null && (
        <DestinationPicker
          country={country}
          variables={variables}
          dark={dark}
          onClose={() => setPickerTarget(null)}
          onConfirm={(region, cities, symbol) => {
            execute(destinationActions(country.code, region, cities, symbol));
            setPickerTarget(null);
            navigateToStep(pickerTarget);
          }}
        />
      )}
      {overlays.map((layer, i) => (
        <PrototypeDialog
          key={layer.id + i}
          originForm={form}
          dark={dark}
          layer={layer}
          variables={variables}
          onAction={handleDesignActions}
          onClose={closeOverlay}
        />
      ))}
    </section>
  );
}
