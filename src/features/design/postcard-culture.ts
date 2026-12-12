// Prefer an enduring local tradition over a claim that a festival is happening today.
const highlights = new Map([
  [
    'us/texas/dallas',
    'In Deep Ellum, colorful murals line the streets where Dallas blues musicians once played for dancers.',
  ],
  [
    'us/texas',
    'Listen for the accordion and bajo sexto playing together, the signature sound of Texas conjunto music.',
  ],
  [
    'us/florida',
    'The Florida Folk Festival brings fiddlers, storytellers, and craftspeople together along the banks of the Suwannee River.',
  ],
  [
    'us/louisiana/new orleans',
    'Brass bands set the rhythm for second line parades, inviting New Orleans neighbors to dance together.',
  ],
  [
    'pt/lisboa/lisboa',
    'During Lisbon’s June festivities, neighbors share grilled sardines as colorful garlands stretch across narrow streets.',
  ],
  [
    'jp/kyoto/kyoto',
    'Kyoto’s Gion Matsuri brings neighbors together to decorate towering floats with woven textiles and carefully carved ornaments.',
  ],
  [
    'fr/ile de france/paris',
    'Along the Seine, Parisian booksellers open their green boxes to share books, prints, and conversation.',
  ],
]);

type Locality = { city: string; region: string; countryCode: string; lat: number; lon: number };

function key(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-_]/g, ' ')
    .trim();
}

function wordCount(value: string) {
  return value.trim().split(/\s+/u).length;
}

export const generalCulture =
  'Ask a local which songs or celebrations bring neighbors together, and what those traditions mean to them.';

function invitation(place: Locality) {
  for (const name of [place.city, place.region]) {
    const sentence = `In ${name}, ask a neighbor which local celebration they love and what makes it special.`;
    if (name && wordCount(sentence) <= 18) return sentence;
  }
  return generalCulture;
}

type NearbyPage = { title: string; terms?: { description?: string[] } };

export async function postcardCulture(place: Locality): Promise<string> {
  const region = key(place.countryCode) + '/' + key(place.region);
  const highlight = highlights.get(region + '/' + key(place.city)) ?? highlights.get(region);
  if (highlight) return highlight;

  // Look for a real cultural institution near this visitor, not a namesake city elsewhere.
  const query = new URLSearchParams({
    action: 'query',
    generator: 'geosearch',
    ggscoord: place.lat.toFixed(2) + '|' + place.lon.toFixed(2),
    ggsradius: '10000',
    ggslimit: '30',
    prop: 'pageterms',
    wbptterms: 'description',
    format: 'json',
    formatversion: '2',
    origin: '*',
  });
  try {
    const response = await fetch('https://en.wikipedia.org/w/api.php?' + query, {
      signal: AbortSignal.timeout(3000),
      credentials: 'omit',
    });
    if (response.ok) {
      const data = await response.json();
      for (const page of (data.query?.pages ?? []) as NearbyPage[]) {
        const description = page.terms?.description?.[0] ?? '';
        if (
          !/^(?:an? )?(?:(?:art|history|folk|local|national|regional|music) )?(?:museum|art gallery)\b/i.test(
            description,
          )
        )
          continue;
        if (/former|defunct|closed/i.test(description)) continue;
        const title = page.title.replace(/\s*\([^()]*\)$/, '').trim();
        const sentence = `Discover ${title}, a nearby place to explore local culture and share discoveries with friends.`;
        if (title && wordCount(sentence) >= 14 && wordCount(sentence) <= 18) return sentence;
      }
    }
  } catch {
    /* An invitation is better than inventing a local event. */
  }
  return invitation(place);
}
