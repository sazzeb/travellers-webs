import 'server-only';

export function platformBaseUrl() {
  return (
    process.env.PLATFORM_API_URL ||
    (process.env.NODE_ENV !== 'production' ? 'http://127.0.0.1:8000' : undefined)
  );
}

// Account and trip requests must share the same trust boundary. Append paths
// instead of resolving them relative to a possibly prefixed deployment URL.
export function platformTarget(base: string, pathname: string) {
  const url = new URL(base);
  const allowHttp = process.env.NODE_ENV !== 'production' && url.protocol === 'http:';
  if (
    (url.protocol !== 'https:' && !allowHttp) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    return null;
  }
  url.pathname = url.pathname.replace(/\/$/, '') + pathname;
  return url;
}
