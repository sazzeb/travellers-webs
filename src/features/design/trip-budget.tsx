import { useState } from 'react';
import type { DesignAction, DesignVariables } from './types';

const sliderLimit = 20000;
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function TripBudget({
  variables,
  onAction,
}: {
  variables: DesignVariables;
  onAction: (actions: DesignAction[]) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const entered = draft ?? (variables['61:382'] ? String(variables['61:381']) : '');
  const ceiling = entered ? Number(entered) : 1400;
  const adults =
    variables['61:340'] && variables['61:331'] !== 'Solo' ? Number(variables['61:339']) : 1;
  const details = ['USD', adults + (adults === 1 ? ' adult' : ' adults')];
  if (variables['61:289'] && variables['61:293']) {
    const nights =
      (Date.parse(String(variables.returnISO)) - Date.parse(String(variables.departureISO))) /
      86400000;
    if (Number.isFinite(nights) && nights >= 0)
      details.push(nights + (nights === 1 ? ' night' : ' nights'));
  }
  function update(value: string) {
    if (!/^\d*$/.test(value) || !Number.isSafeInteger(Number(value))) return;
    setDraft(value);
  }
  function listBudget() {
    onAction([
      { kind: 'SET_VARIABLE', variable: '61:381', value: String(ceiling) },
      { kind: 'SET_VARIABLE', variable: '61:382', value: true },
    ]);
    setDraft(null);
  }
  return (
    <section className="trip-budget" aria-label="Set a trip budget">
      <h2>Set a trip budget</h2>
      <p>Use a total, a per-person amount, or a custom range.</p>
      <div className="budget-summary">
        <strong>Total plan ceiling</strong>
        <output>{dollars.format(ceiling)}</output>
        <span>{details.join(' · ')}</span>
      </div>
      <input
        aria-label="Total plan ceiling in US dollars"
        type="range"
        min="0"
        max={sliderLimit}
        value={Math.min(ceiling, sliderLimit)}
        onChange={(event) => update(event.target.value)}
      />
      <div className="budget-scale">
        <span>$0</span>
        <span>$20,000+</span>
      </div>
      <label>
        Total trip budget · USD
        <input
          inputMode="numeric"
          type="text"
          value={entered}
          placeholder="Enter amount"
          onChange={(event) => update(event.target.value)}
        />
      </label>
      <button className="list-budget" type="button" onClick={listBudget}>
        Travel budget
      </button>
    </section>
  );
}
