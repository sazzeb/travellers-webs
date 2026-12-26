// Shared by the visible trip brief and the TravelWise API boundary.
type TripBasics = {
  departure_from?: unknown;
  countries?: unknown;
  city?: unknown;
  cities?: unknown;
  start_date?: unknown;
  end_date?: unknown;
  party?: unknown;
  selections?: { ACCOMMODATION?: { 'Stay type'?: unknown } };
};

export function selected(value: unknown) {
  return (
    typeof value === 'string' &&
    !!value.trim() &&
    !/^(your choice|search a city, region or country|choose .+|select .+)$/i.test(value.trim())
  );
}

function hasChoice(values: unknown) {
  return Array.isArray(values) && values.some(selected);
}

function dateValue(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const time = Date.parse(value);
  if (Number.isFinite(time) && new Date(time).toISOString().startsWith(value)) return time;
}

export function missingTripBasics(builder: TripBasics = {}) {
  const missing: string[] = [];
  if (!selected(builder.departure_from)) missing.push('origin');
  if (!hasChoice(builder.countries) && !selected(builder.city) && !hasChoice(builder.cities))
    missing.push('destination');
  const start = dateValue(builder.start_date);
  const end = dateValue(builder.end_date);
  if (start === undefined || start < Date.UTC(2000, 0, 1) || start >= Date.UTC(2101, 0, 1))
    missing.push('departure date');
  if (end === undefined) missing.push('return date');
  if (start !== undefined && end !== undefined && (end < start || end - start > 60 * 86400000))
    missing.push('a return date 0–60 days after departure');
  if (!selected(builder.party)) missing.push('party type');
  if (!hasChoice(builder.selections?.ACCOMMODATION?.['Stay type'])) missing.push('stay type');
  return missing;
}
