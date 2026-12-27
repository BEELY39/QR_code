import { resolveApiBaseUrl } from './api-base-url.token';

describe('resolveApiBaseUrl', () => {
  it('conserve localhost sur le poste de développement', () => {
    expect(resolveApiBaseUrl('http://localhost:8081', false, 'localhost')).toBe('http://localhost:8081');
    expect(resolveApiBaseUrl('http://localhost:8081', false, '127.0.0.1')).toBe('http://localhost:8081');
    expect(resolveApiBaseUrl('http://localhost:8081', false, null)).toBe('http://localhost:8081');
  });

  it('remplace localhost par l’adresse réseau locale en mode dev depuis un mobile', () => {
    expect(resolveApiBaseUrl('http://localhost:8081', false, '192.168.1.39')).toBe('http://192.168.1.39:8081');
  });

  it('ne réécrit jamais l’URL configurée en production', () => {
    expect(resolveApiBaseUrl('https://api.qrcode-craft.fr', true, '192.168.1.39')).toBe(
      'https://api.qrcode-craft.fr'
    );
    expect(resolveApiBaseUrl('http://localhost:8081', true, '192.168.1.39')).toBe('http://localhost:8081');
  });
});
