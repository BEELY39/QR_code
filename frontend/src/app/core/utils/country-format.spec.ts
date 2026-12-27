import { countryCodeToFlag, countryCodeToFrenchName, formatCountryDisplay } from './country-format';

describe('country-format (Catégorie 2 - Utilitaires purs)', () => {
  it('convertit un code ISO-2 valide en drapeau Unicode sans bibliothèque externe', () => {
    expect(countryCodeToFlag('FR')).toBe('🇫🇷');
    expect(countryCodeToFlag('be')).toBe('🇧🇪');
    expect(countryCodeToFlag('CH')).toBe('🇨🇭');
    expect(countryCodeToFlag('US')).toBe('🇺🇸');
  });

  it('retourne un globe par défaut si le code pays est invalide', () => {
    expect(countryCodeToFlag('')).toBe('🌍');
    expect(countryCodeToFlag('FRA')).toBe('🌍');
    expect(countryCodeToFlag('12')).toBe('🌍');
  });

  it('résout le nom français du pays via Intl.DisplayNames', () => {
    expect(countryCodeToFrenchName('FR')).toBe('France');
    expect(countryCodeToFrenchName('BE')).toBe('Belgique');
    expect(countryCodeToFrenchName('CH')).toBe('Suisse');
  });

  it('formate une entrée complète prête pour le survol de la carte Audience principale', () => {
    expect(formatCountryDisplay('FR', 12, 75)).toEqual({
      code: 'FR',
      flag: '🇫🇷',
      name: 'France',
      scans: 12,
      sharePct: 75,
    });
  });
});
