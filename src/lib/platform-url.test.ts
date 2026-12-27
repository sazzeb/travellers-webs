import { afterEach, describe, expect, it, vi } from 'vitest';
import { platformBaseUrl, platformTarget } from './platform-url';

describe('server-side platform URLs', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('preserves the deployment prefix for account and trip paths', () => {
    for (const path of ['/api/v1/auth/session', '/api/v1/trips/search']) {
      expect(platformTarget('https://example.org/platform/', path)?.pathname).toBe(
        '/platform' + path,
      );
    }
  });

  it('does not fall back to a local HTTP backend in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('PLATFORM_API_URL', '');
    expect(platformBaseUrl()).toBeUndefined();
    expect(platformTarget('http://127.0.0.1:8000', '/test')).toBeNull();
  });

  it('rejects credentials, query strings, fragments and unsupported schemes', () => {
    for (const base of [
      'https://user@example.org',
      'https://example.org?extra=true',
      'https://example.org#fragment',
      'ftp://example.org',
    ]) {
      expect(platformTarget(base, '/test')).toBeNull();
    }
  });
});
