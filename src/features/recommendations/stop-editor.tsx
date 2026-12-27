import { useRef, useState } from 'react';
import { useBookingDraft } from '../booking/checkout';
import { minutes, stopName } from './itinerary';
import { MealLinks, VisitPrice, StopPhoto } from './stop-content';
import { StopForm } from './timeline-stop';
import type { ItineraryDay, Visit } from './types';

export function useStopEditor(days: ItineraryDay[], active: number, stops: Visit[]) {
  const { setDraft } = useBookingDraft();
  const suggestedMeals = days[active]?.meal_suggestions ?? [];
  const [editing, setEditing] = useState<number | null>(null);
  const [mealIndex, setMealIndex] = useState<number>();
  const [query, setQuery] = useState('');
  const modal = useRef<HTMLDialogElement>(null);

  function change(next: Visit[]) {
    setDraft(
      days.map((d, i) =>
        i === active
          ? {
              ...d,
              stops: [...next].sort(
                (a, b) => (minutes(a.start) ?? 1440) - (minutes(b.start) ?? 1440),
              ),
            }
          : d,
      ),
    );
    modal.current?.close();
  }
  function edit(index: number | null, meal?: Visit) {
    setQuery('');
    setMealIndex(meal ? suggestedMeals.indexOf(meal) : undefined);
    setEditing(index);
    modal.current?.showModal();
  }
  const editingMeal = mealIndex == null ? undefined : suggestedMeals[mealIndex];
  const target = editingMeal ?? (editing != null ? stops[editing] : undefined);

  function save(updated: Visit) {
    if (editingMeal) {
      setDraft(
        days.map((d, index) =>
          index !== active
            ? d
            : {
                ...d,
                meal_suggestions: d.meal_suggestions?.map((m, index) =>
                  index === mealIndex ? updated : m,
                ),
              },
        ),
      );
      modal.current?.close();
      return;
    }
    change(target ? stops.map((s, i) => (i === editing ? updated : s)) : [...stops, updated]);
  }
  return { edit, change, modal, editing, editingMeal, target, query, setQuery, save, stops };
}

export function StopEditor({
  editor,
  original,
}: {
  editor: ReturnType<typeof useStopEditor>;
  original: ItineraryDay[];
}) {
  const { change, modal, editing, editingMeal, target, query, setQuery, stops, save } = editor;
  const candidates = original
    .flatMap((d) => d.stops ?? [])
    .filter((s) => stopName(s).toLowerCase().includes(query.toLowerCase()));

  return (
    <dialog ref={modal} id="modal" aria-label="Plan activities">
      <div className="row">
        <h2>{editing === null ? 'Search activities' : target ? 'Edit stop' : 'Add a stop'}</h2>
        <button onClick={() => modal.current?.close()}>Close</button>
      </div>
      <div id="content">
        {editing === null ? (
          <>
            <p>Activities from this itinerary</p>
            <input
              id="query"
              type="search"
              aria-label="Find an activity"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {candidates.map((s, i) => (
              <div className="row result activity-option" key={i}>
                <StopPhoto stop={s} />
                <div>
                  {stopName(s)}
                  <MealLinks stop={s} />
                  <VisitPrice stop={s} />
                </div>
                <button className="pill" onClick={() => change([...stops, s])}>
                  Add
                </button>
              </div>
            ))}
            {!candidates.length && <p>No matching activities.</p>}
          </>
        ) : (
          <StopForm
            key={editingMeal ? stopName(editingMeal) : editing}
            target={target}
            remove={
              target && !editingMeal
                ? () => change(stops.filter((_, i) => i !== editing))
                : undefined
            }
            save={save}
          />
        )}
      </div>
    </dialog>
  );
}
