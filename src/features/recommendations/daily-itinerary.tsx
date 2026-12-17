import { detail } from './listing-values';
import type { Recommendation } from './types';

function Fields({ values }: { values: Record<string, unknown> }) {
  return (
    <dl>{Object.entries(values).map(([key, value]) => detail(key.replaceAll('_', ' '), value))}</dl>
  );
}

function exportRecommendations(matches: Recommendation[]) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(matches, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'travelwise-recommendations.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DailyItinerary({
  match,
  matches,
}: {
  match: Recommendation;
  matches: Recommendation[];
}) {
  return (
    <section className="rec-itinerary" aria-label="Daily itinerary">
      <h2>Daily itinerary · {match.destination}</h2>
      {match.itinerary?.length ? (
        match.itinerary.map(
          ({ day, date, stops, hotel_breaks, return_to_stay, ...fields }, index) => (
            <section className="rec-day" key={index}>
              <h3>
                Day {day}
                {date && (
                  <>
                    {' '}
                    · <time dateTime={date}>{date}</time>
                  </>
                )}
              </h3>
              <Fields values={fields} />
              {!!stops?.length && (
                <ol aria-label={`Day ${day} stops`}>
                  {stops.map(({ place, label, ...schedule }, i) => (
                    <li key={i}>
                      <h4>{[label, place?.name].filter(Boolean).join(' · ') || `Stop ${i + 1}`}</h4>
                      <Fields values={schedule} />
                      {place && (
                        <details>
                          <summary>Venue and booking details</summary>
                          <Fields values={place} />
                        </details>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              <Fields values={{ hotel_breaks, return_to_stay }} />
            </section>
          ),
        )
      ) : (
        <p>No daily itinerary was supplied for this recommendation.</p>
      )}
      <Fields
        values={{
          event: match.event,
          event_data_status: match.event_data_status,
          group_activity_idea: match.group_activity_idea,
          rainy_day_idea: match.rainy_day_idea,
        }}
      />
      <button type="button" className="rec-export" onClick={() => exportRecommendations(matches)}>
        Download all {matches.length} recommendations (JSON)
      </button>
    </section>
  );
}
