import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { filterKey as storageKey, firstForm } from '../design/guest-search';
import { Icon } from '@/components/ui/icon';
import { DesignLayer } from '../design/design-layer';
import { PrototypeDialog } from '../design/design-prototype';
import { DestinationPicker } from '../design/destination-picker';
import { destinationActions, selectedCities } from '../design/destination-selection';
import {
  findBrief,
  locationStep,
  searchBlockReason,
  selectedGroups,
  singleCountry,
  type TripFields,
} from '../design/trip-brief';
import { submitTrip } from '../design/trip-search-request';
import { useDesignPrototype } from '../design/use-design-prototype';
import type { DesignAction, DesignLayer as Layer } from '../design/types';
import type { TripResult } from '../recommendations/search-result';
import steps from './trip-filters.json';
import './trip-search.scss';
import { labels, icons, type ReviewField } from './trip-steps';
import { TripReview } from './trip-review';

// These three original interactive forms use the same bindings as public Search Trip.
const forms: Record<number, string> = { 0: firstForm, 1: '61:58510', 3: '61:58957' };
const numeric = ['Adults', 'Rooms', 'Children', 'Infants'];
const family = ['Children', 'Infants', 'Children’s ages at time of travel'];
type Props = { scope: string; dark: boolean; onResult: (result: TripResult) => void };
function OriginalForm({
  layer,
  variables,
  run,
}: {
  layer: Layer;
  variables: ReturnType<typeof useDesignPrototype>['variables'];
  run: (actions: DesignAction[]) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setScale(Math.min(1, entry.contentRect.width / layer.style.width)),
    );
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, [layer.style.width]);
  return (
    <div
      className="account-design-form"
      ref={container}
      style={{ height: layer.style.height * scale }}
    >
      <div
        className="design-canvas"
        style={{
          transform: 'scale(' + scale + ')',
          width: layer.style.width,
          height: layer.style.height,
        }}
      >
        <DesignLayer layer={layer} variables={variables} onAction={run} root />
      </div>
    </div>
  );
}

export function AccountTripSearch(props: Props) {
  const [version, reset] = useState(0);
  return (
    <Builder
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

function Builder({ scope, dark, reset, onResult }: Props & { reset: () => void }) {
  const { screen, variables, execute, overlays, closeOverlay, error, loading } = useDesignPrototype(
    forms[0],
    scope,
    true,
  );
  const [draft] = useState(() => {
    if (scope && typeof window !== 'undefined') {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
        if (saved?.scope === scope && saved.screen === forms[0] && saved.fields) {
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
  const pending = useRef<AbortController | null>(null);
  const root = useRef<HTMLElement>(null);
  const resumed = useRef(false);
  const resume = useEffectEvent(() => void search());
  useEffect(() => () => pending.current?.abort(), []);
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
        JSON.stringify({ scope, screen: forms[0], step, variables, fields }),
      );
    } catch {
      /* In-memory search still works. */
    }
  }, [scope, screen, step, variables, fields]);
  const form = screen?.children?.find((layer) => layer.name.endsWith(' · Form'));
  const target = forms[step];
  const needsForm = target && form?.name !== labels[step] + ' · Form';
  useEffect(() => {
    if (screen && needsForm && !loading && !error)
      execute([{ kind: 'INTERNAL_NODE', target, navigation: 'NAVIGATE' }]);
  }, [screen, needsForm, loading, error, execute, target]);
  const brief = screen && findBrief(screen);
  if (!screen || !brief)
    return (
      <div role="status">
        {error || 'Loading trip filters…'}
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </div>
    );
  const groups = selectedGroups(brief, variables, fields);
  const locations = locationStep(groups, variables);
  // A saved draft may predate the location requirement.
  if (step !== 0 && locations.issue) {
    setStep(0);
    return null;
  }
  const country = singleCountry(groups);
  const choices = steps.map(({ name }, i) => {
    const lines: ReviewField[] = [];
    for (const [key, group] of groups.get(name) ?? []) {
      if (group.choices.length)
        lines.push({ label: key, value: group.choices.map((x) => x.label).join(', ') });
    }
    if (i === 0) {
      const continents: string[] = [];
      for (const [continent, g] of groups.get('Destinations') ?? []) {
        if (g.choices.length)
          lines.push({ label: continent, value: g.choices.map((x) => x.label).join(' · ') });
        else if (g.continent) continents.push(continent);
      }
      if (continents.length) lines.push({ label: 'Continent', value: continents.join(', ') });
      if (country && country.code === variables.destinationCountry) {
        if (variables.destinationRegion)
          lines.push({ label: 'Region', value: String(variables.destinationRegion) });
        const cities = selectedCities(variables);
        if (cities.length)
          lines.push({ label: 'Cities', value: cities.map((x) => x.name).join(', ') });
      }
    }
    return lines;
  });
  const origin = groups.get(labels[0]);
  const place = (name: string) => origin?.get(name)?.choices.map(choice => choice.label).join(' · ');
  const destinations = Array.from(groups.get('Destinations')?.values() ?? []).flatMap((g) =>
    g.choices.map((x) => x.label),
  );
  const issue = searchBlockReason(screen, variables, fields);
  function navigate(index: number) {
    if (busy) return;
    setNotice('');
    setStep(index);
    root.current?.scrollIntoView({ block: 'start' });
  }
  function go(index: number) {
    if (index !== 0 && locations.issue) {
      if (locations.picker) setPickerTarget(index);
      else setNotice(locations.issue);
      return;
    }
    navigate(index);
  }
  function run(actions: DesignAction[]) {
    const nav = actions.find((a) => a.kind === 'INTERNAL_NODE' && a.navigation === 'NAVIGATE');
    if (nav?.target) {
      const next = Object.entries(forms).find(([, id]) => id === nav.target);
      const index = next
        ? Number(next[0])
        : nav.target === '61:58619'
          ? 2
          : nav.target === '61:59236'
            ? 4
            : -1;
      if (index >= 0 && index !== step) {
        execute(actions.filter((a) => a !== nav));
        go(index);
        return;
      }
    }
    execute(actions);
  }
  async function search() {
    if (!screen || issue || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setNotice('');
    try {
      const result = await submitTrip(screen, variables, controller.signal, fields);
      if (!controller.signal.aborted) onResult(result);
    } catch (e) {
      if (!controller.signal.aborted)
        setNotice(e instanceof Error ? e.message : 'Search failed. Please retry.');
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }
  const current = steps[step];
  const values = fields[labels[step]] ?? {};
  const party = values['Party type']?.[0];
  function change(label: string, items: string[]) {
    const next = { ...values, [label]: items };
    if (label === 'Party type') {
      if (items[0] !== 'Family') for (const key of family) delete next[key];
      if (items[0] === 'Solo') {
        next.Adults = ['1'];
        next.Rooms = ['1'];
        delete next['Rooms & beds'];
      } else if (party === 'Solo') {
        delete next.Adults;
        delete next.Rooms;
      }
    }
    setFields({ ...fields, [labels[step]]: next });
  }
  return (
    <section className="account-builder" ref={root}>
      <div className="tw-between">
        <h2>Filter a Trip that suits your travel needs</h2>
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
            {choices.filter((x, i) => x.length && (i !== 0 || !locations.issue)).length} of 19 sections filled ·{' '}
            {issue ? 'Review requirements' : 'Ready to search'}
          </p>
        </div>
        <button className="account-control" onClick={() => go(19)}>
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
              {(i === 0 || i === 7) && <small>{i ? 'Interests and needs' : 'Trip basics'}</small>}
              <button
                aria-label={name}
                title={name}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => go(i)}
              >
                <Icon name={icons[i]} size={18} />
                <span>{name}</span>
                {!!choices[i]?.length && (i !== 0 || !locations.issue) && <b>✓</b>}
              </button>
            </div>
          ))}
        </nav>
        <div className="account-step">
          <select aria-label="Jump to a filter" value={step} onChange={(e) => go(+e.target.value)}>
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
              <OriginalForm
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
                run={run}
              />
            )
          ) : (
            <>
              <small>
                {current
                  ? (step < 7 ? 'Trip basics' : 'Interests and needs') +
                    ' · ' +
                    (step + 1) +
                    ' of 19'
                  : 'Trip brief'}
              </small>
              <h2>{current?.title ?? 'Review your trip'}</h2>
              <p>{current?.info ?? 'Check your choices and edit any section.'}</p>
              {current ? (
                current.fields.map(({ label, kind, choices: options }) => {
                  const selected = values[label] ?? [];
                  const disabled =
                    step === 2 &&
                    (family.includes(label)
                      ? party !== 'Family'
                      : party === 'Solo' && ['Adults', 'Rooms', 'Rooms & beds'].includes(label));
                  return (
                    <fieldset key={label} disabled={disabled}>
                      <legend>
                        {label} {kind === 'multi' && <span>Choose any</span>}
                      </legend>
                      {kind === 'field' && (
                        <input
                          aria-label={label}
                          type={
                            numeric.includes(label)
                              ? 'number'
                              : label.endsWith(' start')
                                ? 'time'
                                : 'text'
                          }
                          min={
                            numeric.includes(label)
                              ? ['Rooms', 'Adults'].includes(label)
                                ? 1
                                : 0
                              : undefined
                          }
                          placeholder={
                            numeric.includes(label) ? 'Enter a number' : 'Type your own choice'
                          }
                          value={selected[0] ?? ''}
                          onChange={(e) =>
                            change(label, e.target.value.trim() ? [e.target.value] : [])
                          }
                        />
                      )}
                      <div>
                        {options.map((x) => (
                          <button
                            key={x}
                            aria-pressed={selected.includes(x)}
                            onClick={() =>
                              change(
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
                  issue={issue}
                  go={go}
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
                <button onClick={() => go(step - 1)}>
                  {current ? (
                    '←'
                  ) : (
                    <Icon name="arrow" size={17} style={{ transform: 'rotate(180deg)' }} />
                  )}{' '}
                  Back
                </button>
                {current ? (
                  <button className="tw-btn" onClick={() => go(step + 1)}>
                    {step === 18 ? 'Review trip' : 'Continue'} <Icon name="arrow" />
                  </button>
                ) : busy ? (
                  <button onClick={() => pending.current?.abort()}>Cancel search</button>
                ) : (
                  <button className="tw-btn" disabled={!!issue} onClick={search}>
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
            navigate(pickerTarget);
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
          onAction={run}
          onClose={closeOverlay}
        />
      ))}
    </section>
  );
}
