import type { Recommendation } from './types';

const key = 'travelwise.current-recommendations';
export function saveResult(matches: Recommendation[]) {
  const id = crypto.randomUUID();
  sessionStorage.setItem(key, JSON.stringify({ id, matches }));
  return id;
}
export function readResult(id: string): Recommendation[] {
  const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
  return saved?.id === id && Array.isArray(saved.matches) ? saved.matches : [];
}
