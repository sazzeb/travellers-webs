import { selectedCities } from '../design/destination-selection';
import { selectedGroups, singleCountry } from '../design/trip-filter-selection';
import steps from './trip-filters.json';
import { labels, type ReviewField } from './trip-steps';

export function buildTripReview(
  groups: ReturnType<typeof selectedGroups>,
  variables: Parameters<typeof selectedCities>[0],
) {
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
  const place = (name: string) =>
    origin
      ?.get(name)
      ?.choices.map((choice) => choice.label)
      .join(' · ');
  const destinations = Array.from(groups.get('Destinations')?.values() ?? []).flatMap((g) =>
    g.choices.map((x) => x.label),
  );

  return { country, choices, place, destinations };
}
