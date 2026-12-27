/**
 * Utilitaires purs de formatage géographique sans dépendance externe :
 * - Drapeau Unicode via les indicateurs régionaux ISO-3166 alpha-2 (`FR` → `🇫🇷`).
 * - Nom du pays en français via l'API standard `Intl.DisplayNames`.
 */

export interface CountryDisplayItem {
  readonly code: string;
  readonly flag: string;
  readonly name: string;
  readonly scans: number;
  readonly sharePct: number;
}

const ISO2_REGEX = /^[A-Z]{2}$/;
const REGIONAL_INDICATOR_BASE = 0x1f1e6;
const ASCII_A = 65;

let frenchRegionNames: Intl.DisplayNames | null | undefined;

function getRegionDisplayNames(): Intl.DisplayNames | null {
  if (frenchRegionNames !== undefined) {
    return frenchRegionNames;
  }
  try {
    frenchRegionNames =
      typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
        ? new Intl.DisplayNames(['fr'], { type: 'region' })
        : null;
  } catch {
    frenchRegionNames = null;
  }
  return frenchRegionNames;
}

export function countryCodeToFlag(rawCode: string): string {
  const code = rawCode.trim().toUpperCase();
  if (!ISO2_REGEX.test(code)) {
    return '🌍';
  }
  return String.fromCodePoint(
    REGIONAL_INDICATOR_BASE + code.charCodeAt(0) - ASCII_A,
    REGIONAL_INDICATOR_BASE + code.charCodeAt(1) - ASCII_A,
  );
}

export function countryCodeToFrenchName(rawCode: string): string {
  const code = rawCode.trim().toUpperCase();
  if (!ISO2_REGEX.test(code)) {
    return code || 'Inconnu';
  }
  const formatter = getRegionDisplayNames();
  if (!formatter) {
    return code;
  }
  try {
    return formatter.of(code) ?? code;
  } catch {
    return code;
  }
}

export function formatCountryDisplay(rawCode: string, scans: number, sharePct: number): CountryDisplayItem {
  const code = rawCode.trim().toUpperCase();
  return {
    code,
    flag: countryCodeToFlag(code),
    name: countryCodeToFrenchName(code),
    scans,
    sharePct,
  };
}
