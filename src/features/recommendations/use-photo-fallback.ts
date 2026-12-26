import { useState } from 'react';

// Keep failures local to the gallery or thumbnail that attempted the download.
export function usePhotoFallback() {
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  function available(url: unknown): url is string {
    return typeof url === 'string' && !!url && !failed.has(url);
  }
  function reject(url: string) {
    setFailed((previous) => (previous.has(url) ? previous : new Set(previous).add(url)));
  }
  return { available, reject };
}
