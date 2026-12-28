import type { DesignLayer as Layer } from './types';
import { rateText } from './stay-currency';
import { eventEndpoint, globalCards, type EventListing } from './weekly-events';
import { stayCity, stayEndpoint, type Stay } from './weekly-stays';
import { endpoint as interestEndpoint, type Interest } from './interest-layout';
import type { LocalCard } from './weekly-selection';

type Show = LocalCard<EventListing>;
type Lodging = LocalCard<Stay>;
type Planner = {
  inspired: Show[];
  trips: Lodging[];
  shopping: Interest[];
  calendar: Show[];
};

const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const dayLabel = (day: string) => shortDate.format(new Date(day + 'T00:00:00Z'));
const photo = (endpoint: string, item: { photo: string }) => endpoint + '?photo=' + item.photo;
const place = (city: string, country: string) => (city === country ? city : city + ', ' + country);

// The incoming pools have already been shuffled and filtered for expiry and usable rates.
export function plannerPicks(events: Show[], stays: Lodging[], shopping: Interest[]): Planner {
  const ordered = globalCards(events, events.length);
  const cities = new Set<string>();
  const inspired: Show[] = [];
  for (const card of ordered) {
    const city = card.item.city.trim().toLowerCase();
    if (!city || cities.has(city)) continue;
    cities.add(city);
    inspired.push(card);
    if (inspired.length === 3) break;
  }
  const remaining = ordered.filter((card) => !inspired.includes(card));
  const calendar = [...remaining, ...inspired]
    .slice(0, 13)
    .sort((a, b) =>
      (a.item.day + (a.item.time ?? '')).localeCompare(b.item.day + (b.item.time ?? '')),
    );
  return {
    inspired,
    calendar,
    trips: stays.slice(0, 5),
    shopping: shopping.filter((x) => x.category === 'shopping').slice(0, 10),
  };
}

function label(template: Layer, value: string, width = template.style.width): Layer {
  return {
    ...template,
    text: value,
    name: value,
    lines: undefined,
    style: {
      ...template.style,
      width,
      display: '-webkit-box',
      WebkitBoxOrient: 'vertical',
      WebkitLineClamp: 1,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    },
  };
}
function image(template: Layer, item: { name: string; photo: string }, endpoint: string): Layer {
  return { ...template, name: item.name, fills: [{ image: photo(endpoint, item) }] };
}
function linked(template: Layer, item: { name: string; url: string }, children: Layer[]): Layer {
  return {
    ...template,
    name: item.name,
    children,
    interactions: [{ event: 'ON_CLICK', actions: [{ kind: 'URL', url: item.url }] }],
  };
}

function inspiredCard(layer: Layer, { item, price }: Show) {
  const [picture, tag, city, caption, arrow] = layer.children!;
  const width = Math.min(360, Math.ceil(item.countryName.length * 7.5 + 26));
  return linked(layer, item, [
    {
      ...picture,
      name: item.name,
      fills: [],
      style: {
        ...picture.style,
        backgroundImage:
          'linear-gradient(transparent 25%,rgba(0,0,0,.85)),url("' +
          photo(eventEndpoint, item) +
          '")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      ...tag,
      name: item.countryName,
      style: { ...tag.style, width },
      children: [label(tag.children![0], item.countryName, width - 20)],
    },
    label(city, item.city, 344),
    label(caption, [dayLabel(item.day), rateText(price), item.name].join(' · '), 385),
    arrow,
  ]);
}

function summary(layer: Layer, title: string, description: string, thumbs: Layer[]): Layer {
  const [heading, subtitle, arrow] = layer.children!.slice(-3);
  return {
    ...layer,
    name: title,
    children: [...thumbs, label(heading, title), label(subtitle, description), arrow],
  };
}

function plannerSection(layer: Layer, { trips, calendar, shopping }: Planner): Layer {
  const [trip, shop, festival, ...other] = layer.children!;
  const stays = trips
    .slice(0, 3)
    .flatMap(({ item }, i) => [
      trip.children![i * 2],
      image(trip.children![i * 2 + 1], item, stayEndpoint),
    ]);
  const stores = shopping
    .slice(0, 3)
    .map((item, i) => image({ ...shop.children![i], children: undefined }, item, interestEndpoint));
  const dates = [...new Set(calendar.map((c) => c.item.day))].slice(0, 3).map((day, i) => {
    const chip = festival.children![i];
    const [binding, month] = chip.children!;
    return {
      ...chip,
      name: day,
      style: { ...chip.style, left: 21 + 54 * i, width: 48 },
      children: [binding, label(month, dayLabel(day).toUpperCase(), 48)],
    };
  });
  const tools = other.map((tool) => {
    const isTrip = tool.name.startsWith('Travel planner / Trips /');
    if (!isTrip && !tool.name.startsWith('Travel planner / Festival calendar /')) return tool;
    return {
      ...tool,
      interactions: (isTrip ? trip : festival).interactions,
      children: tool.children?.map((c) => {
        if (c.text === 'Browse by season') return label(c, 'Browse this week');
        if (c.text?.startsWith('Browse city itineraries'))
          return {
            ...c,
            text: 'Explore places to stay or return to your saved plans.',
            lines: undefined,
          };
        if (c.text?.startsWith('Pick a season'))
          return {
            ...c,
            text: 'See what’s happening around the world this week.',
            lines: undefined,
          };
        return c;
      }),
    };
  });
  return {
    ...layer,
    children: [
      summary(
        trip,
        trips.length ? trips.length + ' places to stay' : 'Places to stay',
        'Explore accommodations for your next trip.',
        stays,
      ),
      summary(
        shop,
        shopping.length ? shopping.length + ' places to shop' : 'Places to shop',
        'Explore shopping destinations around the world.',
        stores,
      ),
      summary(
        festival,
        calendar.length ? calendar.length + ' events to discover' : 'Events to discover',
        'Browse this week’s festival calendar.',
        dates,
      ),
      ...tools,
    ],
  };
}

export function bindPlannerHome(screen: Layer, picks: Planner): Layer {
  return {
    ...screen,
    children: screen.children?.map((section) => {
      if (section.name === 'Get Inspired') {
        const children = section.children!;
        return {
          ...section,
          children: [
            ...children.slice(0, 2),
            ...picks.inspired.map((event, i) => inspiredCard(children[i + 2], event)),
          ],
        };
      }
      if (section.name === 'Travel planner') return plannerSection(section, picks);
      return section;
    }),
  };
}

function stayRow(row: Layer, { item, price }: Lodging) {
  const [picture, name, meta, arrow] = row.children!;
  const basis = price.unit === 'night' ? ' / night' : ' / room';
  return linked(row, item, [
    image(picture, item, stayEndpoint),
    label(name, item.name),
    label(meta, rateText(price) + basis + ' · ' + place(stayCity(item), item.countryName)),
    arrow,
  ]);
}

function eventRow(row: Layer, { item, price }: Show) {
  const [picture, name, meta, rate, arrow] = row.children!;
  const details = [dayLabel(item.day), item.time?.slice(0, 5), place(item.city, item.countryName)]
    .filter(Boolean)
    .join(' · ');
  return linked(row, item, [
    image(picture, item, eventEndpoint),
    label(name, item.name),
    label(meta, details),
    label(rate, [rateText(price), item.venue].filter(Boolean).join(' · ')),
    arrow,
  ]);
}

function shoppingRow(row: Layer, item: Interest) {
  const [picture, name, meta, , , , , view, arrow] = row.children!;
  const move = (layer: Layer, top: number) => ({ ...layer, style: { ...layer.style, top } });
  return linked({ ...row, style: { ...row.style, height: 252 } }, item, [
    image(picture, item, interestEndpoint),
    label(name, item.name),
    label(meta, place(item.city, item.countryName)),
    move(label(view, 'View shopping destination', 270), 211),
    move(arrow, 213),
  ]);
}

export function bindPlannerDialog(layer: Layer, picks: Planner): Layer {
  const children = layer.children;
  if (!children?.some((c) => c.text === 'TRAVEL PLANNER')) return layer;
  const [close, eyebrow, title, subtitle] = children;
  const rows: Layer[] = [];
  let description: string;
  const footer: Layer[] = [];
  let columns = 1;
  switch (layer.name) {
    case 'Trips':
      rows.push(...picks.trips.map((card) => stayRow(children[5], card)));
      footer.push(children[4]);
      description = 'places to stay for your next trip';
      break;
    case 'Compare stays':
      columns = 2;
      rows.push(...picks.shopping.map((item) => shoppingRow(children[8], item)));
      description = 'shopping destinations from Discover by interest';
      break;
    case 'Festival calendar':
      rows.push(...picks.calendar.map((card) => eventRow(children[8], card)));
      description = 'events this week · Times are local to each venue';
      break;
    default:
      return layer;
  }
  const top = 140;
  const list: Layer = {
    id: layer.id + '-results',
    key: layer.key + '-results',
    type: 'FRAME',
    name: layer.name + ' results',
    style: {
      left: 0,
      top,
      width: layer.style.width,
      height: (footer[0]?.style.top ?? layer.style.height) - top - 18,
      overflowY: 'auto',
      overflowX: 'hidden',
      overscrollBehavior: 'contain',
    },
    children: rows.map((row, i) => {
      const key = layer.id + '-result-' + i;
      return {
        ...row,
        key,
        id: key,
        style: {
          ...row.style,
          left: 26 + (i % columns) * (row.style.width + 16),
          top: Math.floor(i / columns) * (row.style.height + 12),
        },
      };
    }),
  };
  return {
    ...layer,
    children: [
      close,
      eyebrow,
      title,
      label(
        subtitle,
        rows.length ? rows.length + ' ' + description : 'Checking this week’s listings…',
      ),
      list,
      ...footer,
    ],
  };
}
