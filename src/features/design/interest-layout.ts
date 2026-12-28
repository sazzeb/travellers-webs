import type { DesignLayer as Layer } from './types';
import { shuffle } from './weekly-selection';
import type { Rate } from './stay-currency';

export const endpoint = '/api/weekly-interests';

export function isDiscoverSection(layer: Layer) {
  return layer.key === '7:996/7:1004' || layer.key === '7:3221/7:3229';
}

// The same image slot identifies a card in the original light/dark mosaic,
// its filter results, and the corresponding detail dialog.
const slots = {
  kyotoguide: 'heritage',
  food: 'restaurant',
  mall: 'shopping',
  jazz: 'event',
  souk: 'shopping',
  mezze: 'restaurant',
  woodcabin: 'stay',
  ramen: 'restaurant',
  petra: 'heritage',
  tulum: 'heritage',
  palms: 'stay',
  grocery: 'supermarket',
  diner: 'restaurant',
  bcnstay: 'stay',
  holi: 'event',
  market: 'shopping',
  porto: 'event',
  inn: 'stay',
  market2: 'shopping',
  barcelonaguide: 'heritage',
  lisbonroom: 'stay',
} as const;

type Slot = keyof typeof slots;
export type Interest = {
  id: string;
  category: (typeof slots)[Slot];
  name: string;
  country: string;
  continent: string;
  city: string;
  countryName: string;
  type: string;
  day?: string;
  time?: string;
  url: string;
  photo: string;
  photoSource: string;
  source?: string;
  attribution?: string;
  price?: Rate;
};
export type Selection = Partial<Record<Slot, Interest>>;
export type InterestPool = { items: Interest[]; today: string; expires: number };

function slotOf(layer: Layer): Slot | undefined {
  const name = layer.children?.find((child) => child.name.startsWith('Photo · '))?.name.slice(8);
  return name && Object.hasOwn(slots, name) ? (name as Slot) : undefined;
}

export function chooseInterests({ items, today }: InterestPool) {
  const end = new Date(today + 'T00:00:00Z');
  end.setUTCDate(end.getUTCDate() + 6 - end.getUTCDay());
  const saturday = end.toISOString().slice(0, 10);
  const available = shuffle(
    items.filter(
      (item) =>
        item.category !== 'event' || (item.day && item.day >= today && item.day <= saturday),
    ),
  );
  const used = new Set<string>();
  const regions = new Map<string, number>();
  const countries = new Map<string, number>();
  const result: Selection = {};
  const order = shuffle(Object.keys(slots) as Slot[]).filter((slot) => slot !== 'kyotoguide');
  for (const slot of ['kyotoguide', ...order] as Slot[]) {
    const category = slots[slot];
    let best: Interest | undefined;
    let score = Infinity;
    for (const item of available) {
      if (item.category !== category || used.has(item.id)) continue;
      const [first, last] = slot === 'kyotoguide' ? headline(item.name) : ['', ''];
      const penalty =
        (countries.get(item.country) ?? 0) * 100 +
        (regions.get(item.continent) ?? 0) * 5 +
        (slot === 'kyotoguide' && (!first || first.length > 21 || last.length > 17) ? 25 : 0);
      if (penalty < score) {
        score = penalty;
        best = item;
      }
    }
    if (!best) throw new Error('Incomplete Discover selection');
    result[slot] = best;
    used.add(best.id);
    countries.set(best.country, (countries.get(best.country) ?? 0) + 1);
    regions.set(best.continent, (regions.get(best.continent) ?? 0) + 1);
  }
  return result;
}

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
function caption(item: Interest) {
  const city = item.city.replace(' (' + item.countryName + ')', '');
  const location = city === item.countryName ? city : city + ', ' + item.countryName;
  const date = item.day ? dateFormat.format(new Date(item.day + 'T00:00:00Z')) : '';
  const type = item.type.charAt(0).toUpperCase() + item.type.slice(1);
  return {
    location,
    date,
    type,
    details: [date, type, item.time?.slice(0, 5)].filter(Boolean).join(' · '),
  };
}

function text(layer: Layer, value: string, width = layer.style.width): Layer {
  const lines = Math.max(
    1,
    Math.round(
      layer.style.height / parseFloat(String(layer.style.lineHeight || layer.style.height)),
    ),
  );
  return {
    ...layer,
    name: value,
    text: value,
    lines: undefined,
    style: {
      ...layer.style,
      width,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      display: '-webkit-box',
      WebkitLineClamp: lines,
      WebkitBoxOrient: 'vertical',
    },
  };
}

function link(layer: Layer, url: string): Layer {
  return { ...layer, interactions: [{ event: 'ON_CLICK', actions: [{ kind: 'URL', url }] }] };
}

function image(layer: Layer, item: Interest, overlay: boolean): Layer {
  const url = endpoint + '?photo=' + item.photo;
  if (!overlay) return { ...layer, fills: [{ image: url }] };
  // The original full-bleed photographs have a dark lower edge behind white text.
  return {
    ...layer,
    fills: [],
    style: {
      ...layer.style,
      backgroundImage: 'linear-gradient(transparent 32%, rgba(0,0,0,.76)), url("' + url + '")',
      backgroundPosition: 'center',
      backgroundSize: 'cover',
    },
  };
}

function headline(name: string) {
  const words = name.split(/\s+/);
  if (words.length < 2) return ['', name];
  let split = 1;
  for (let i = 2; i < words.length; i++) {
    if (words.slice(0, i).join(' ').length <= name.length * 0.6) split = i;
  }
  return [words.slice(0, split).join(' '), words.slice(split).join(' ')];
}

function bindCard(
  layer: Layer,
  slot: Slot,
  item: Interest,
  mode: 'tile' | 'list' | 'detail',
  amount?: string,
): Layer {
  const { location, date, type, details } = caption(item);
  const feature = slot === 'kyotoguide' && mode === 'tile';
  const full = mode === 'tile' && layer.children?.[0]?.style.height === layer.style.height;
  const labels = layer.children?.filter((c) => c.text !== undefined) ?? [];
  const [first, last] = headline(item.name);
  return {
    ...layer,
    name: item.name,
    children: layer.children?.map((child) => {
      if (child.name.startsWith('Photo · ')) {
        const photo = image(child, item, full);
        return mode === 'detail'
          ? link({ ...photo, name: 'Photo credit: ' + item.name }, item.photoSource)
          : photo;
      }
      const i = labels.indexOf(child);
      if (i < 0) return child;
      if (mode === 'detail') {
        if (i === 0) return link(text(child, item.name), item.url);
        if (i === 1) return text(child, location);
        if (i === 2) return child;
        return link(
          text(
            child,
            [details, amount, item.attribution ? 'Wikivoyage · CC BY-SA' : '']
              .filter(Boolean)
              .join(' · '),
          ),
          item.source || item.url,
        );
      }
      if (feature) {
        if (i === 0) return text(child, first, layer.style.width - 48);
        if (i === 1) return text(child, last, layer.style.width - 48);
        return text(child, location, layer.style.width - 150);
      }
      if (i === labels.length - 2) return text(child, item.name);
      if (i === labels.length - 1) {
        const line = date ? date + ' · ' + location : location;
        return text(child, full ? line : line + '  ·  ' + type);
      }
      return child;
    }),
  };
}

export function bindInterests(
  layer: Layer,
  selected: Selection,
  format: (item: Interest) => string = () => '',
): Layer {
  const home = isDiscoverSection(layer);
  const detail = layer.children?.some((c) => c.name === 'Back to Discover') && slotOf(layer);
  if (detail) {
    const item = selected[detail];
    if (item) return bindCard(layer, detail, item, 'detail', format(item));
    return {
      ...layer,
      name: 'Discover by interest',
      children: layer.children?.filter((c) => c.interactions?.length),
    };
  }
  if (!home && !layer.children?.some((c) => c.text === 'DISCOVER BY INTEREST')) return layer;
  return {
    ...layer,
    children: layer.children?.flatMap((child) => {
      const slot = slotOf(child);
      if (!slot) return [child];
      const entry = selected[slot];
      return entry ? [bindCard(child, slot, entry, home ? 'tile' : 'list')] : [];
    }),
  };
}
