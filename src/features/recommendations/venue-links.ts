export function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

export function web(value: unknown) {
  if (!text(value)) return undefined;
  try {
    const url = new URL(text(value));
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function mapSearch(query: string) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
}
