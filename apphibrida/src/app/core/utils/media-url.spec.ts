import { describe, expect, it } from 'vitest';

import { protectedMediaUrl } from './media-url';

describe('protected media URLs', () => {
  const baseUrl = 'https://vela.aplicacionesweb2026.com/inspecta';
  const identifier = 'a4e71309-4a56-43b0-a6af-3205a008d417';

  it('uses the configured API prefix for URLs returned without the proxy prefix', () => {
    expect(protectedMediaUrl(`https://vela.aplicacionesweb2026.com/media/${identifier}`, baseUrl)).toBe(
      `${baseUrl}/media/${identifier}`,
    );
  });

  it('rejects untrusted media hosts and malformed identifiers', () => {
    expect(() => protectedMediaUrl(`https://other.example/media/${identifier}`, baseUrl)).toThrow();
    expect(() => protectedMediaUrl('https://vela.aplicacionesweb2026.com/media/not-a-uuid', baseUrl)).toThrow();
  });
});
