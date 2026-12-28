import type { LocalCard } from './weekly-selection';
import type { Stay } from './weekly-stays';

type Point = { x: number; y: number };
type Box = { left: number; top: number; width: number; height: number };
export type Pin = Point & { card: LocalCard<Stay> };
export type Marker = Pin & { box: Box; city: string; rate: string };

// The supplied Natural Earth artwork is a cropped, linear longitude/latitude grid.
export const mapWidth = 948;
export const mapHeight = 431;
export function project({ lat, lon }: Stay): Point | null {
  if (typeof lat !== 'number' || typeof lon !== 'number' || (!lat && !lon)) return null;
  const x = ((lon + 140) / 302) * mapWidth;
  const y = ((76 - lat) / 114) * mapHeight;
  return x >= 5 && x <= mapWidth - 5 && y >= 5 && y <= mapHeight - 5 ? { x, y } : null;
}

const legend = { left: 17, top: 381, width: 227, height: 31 };
const credit = { left: 750, top: 407, width: 110, height: 14 };

function intersects(a: Box, b: Box, gap = 4) {
  return (
    a.left < b.left + b.width + gap &&
    a.left + a.width + gap > b.left &&
    a.top < b.top + b.height + gap &&
    a.top + a.height + gap > b.top
  );
}

function dot({ x, y }: Point) {
  return { left: x - 5, top: y - 5, width: 10, height: 10 };
}

// The feed is shuffled once per load. Seed from it, then choose the first
// candidate close to the largest unoccupied distance for variety on each visit.
export function spreadStays(cards: LocalCard<Stay>[]) {
  const remaining: Pin[] = [];
  for (const card of cards) {
    const point = project(card.item);
    if (point && ![legend, credit].some((box) => intersects(box, dot(point))))
      remaining.push({ ...point, card });
  }
  const chosen = remaining.splice(0, 1);
  while (remaining.length && chosen.length < 12) {
    const gaps = remaining.map((p) =>
      Math.min(...chosen.map((q) => Math.hypot(p.x - q.x, p.y - q.y))),
    );
    const best = Math.max(...gaps);
    if (best < 15 || (chosen.length >= 10 && best < 64)) break;
    const index = gaps.findIndex((distance) => distance >= best * 0.82 && distance >= 15);
    chosen.push(...remaining.splice(index, 1));
  }
  return chosen;
}

function placeLabel(pin: Pin, width: number, blocks: Box[]) {
  const height = 27;
  for (const offset of [43, 61, 83, 110, 143, 180, 220]) {
    for (const dy of [-offset, offset, 0]) {
      for (const dx of [0, -width * 0.36, width * 0.36, -width * 0.6, width * 0.6, -width, width]) {
        if (!dy && !dx) continue;
        const left = Math.max(10, Math.min(mapWidth - width - 10, pin.x + dx - width / 2));
        const top = pin.y + dy - height / 2;
        const box = { left, top, width, height };
        if (top >= 8 && top + height <= mapHeight - 8 && !blocks.some((b) => intersects(box, b)))
          return box;
      }
    }
  }
}

export function arrange(
  pins: Pin[],
  labels: Box[],
  caption: (pin: Pin) => { city: string; rate: string },
) {
  const occupied = [legend, credit, ...pins.map(dot)];
  const markers: Marker[] = [];
  // Near-edge pins have fewer options for label placement.
  const edge = (p: Pin) => Math.min(p.x, mapWidth - p.x, p.y, mapHeight - p.y);
  for (const pin of [...pins].sort((a, b) => edge(a) - edge(b))) {
    const { city, rate } = caption(pin);
    const width = Math.min(184, Math.ceil(30 + city.length * 7.3 + rate.length * 8.7));
    const box =
      placeLabel(pin, width, [...occupied, ...labels]) ?? placeLabel(pin, width, occupied);
    if (!box) continue;
    occupied.push(box);
    markers.push({ ...pin, box, city, rate });
  }
  return markers;
}
