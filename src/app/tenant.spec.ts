import { slugOf, studioUrl } from './tenant';

describe('endereço e tatuador', () => {
  it('só um nome na frente do domínio é página de tatuador', () => {
    expect(slugOf('ana.localhost')).toBe('ana');
    expect(slugOf('ana.nankora.app')).toBe('ana');
    for (const host of [
      'localhost',
      '127.0.0.1',
      'nankora.app',
      'www.nankora.app',
      'a.b.localhost',
    ])
      expect(slugOf(host)).toBeNull();
  });

  it('monta o endereço da página e recusa nome que mudaria o site', () => {
    const at = (hostname: string, port = '') => ({ protocol: 'http:', hostname, port }) as Location;
    expect(studioUrl('ana', at('localhost', '4201'))).toBe('http://ana.localhost:4201/');
    expect(studioUrl('ana', at('www.nankora.app'))).toBe('http://ana.nankora.app/');
    expect(studioUrl('evil.com/x', at('localhost'))).toBeNull();
    expect(studioUrl('ana', at('127.0.0.1'))).toBeNull();
  });
});
