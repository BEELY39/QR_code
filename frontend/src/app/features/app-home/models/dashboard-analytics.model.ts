import { CountryDisplayItem } from '../../../core/utils/country-format';

export type { CountryDisplayItem };

/**
 * Contrat typé des statistiques affichées sur le tableau de bord `/app`.
 * Alimenté en temps réel par `DashboardAnalyticsService` (`/api/analytics/overview`).
 */

export type AnalyticsCurveMode = 'hourly' | 'velocity';
export type AnalyticsPeriod = '7j' | '30j' | 'all';
export type AppTopbarTab = 'analytics' | 'studio';

export interface TopbarQrOption {
  readonly id: string;
  readonly label: string;
  readonly shortCode: string;
}

export interface TimeSlotBreakdown {
  readonly nightPct: string;
  readonly morningPct: string;
  readonly afternoonPct: string;
  readonly eveningPct: string;
}

export interface DeviceBreakdown {
  readonly iosPct: number;
  readonly androidPct: number;
  readonly desktopPct: number;
}

export interface SponsorReportPreview {
  readonly title: string;
  readonly clicksLabel: string;
  readonly peakCompact: string;
  readonly trackingCode: string;
  readonly verificationNote: string;
}

export interface DashboardAnalyticsSnapshot {
  readonly id: string;
  readonly badge: string;
  readonly subtitle: string;
  readonly scansLabel: string;
  readonly trendLabel: string;
  readonly peakRange: string;
  readonly peakNote: string;
  readonly mobileShareLabel: string;
  readonly osSplitLabel: string;
  readonly topCountryLabel: string;
  readonly countryBreakdownLabel: string;
  readonly countries: readonly CountryDisplayItem[];
  readonly timeSlots: TimeSlotBreakdown;
  readonly devices: DeviceBreakdown;
  readonly recommendationTitle: string;
  readonly recommendationDesc: string;
  readonly sponsorReport: SponsorReportPreview;
  readonly hourlySeries: readonly number[];
  readonly velocitySeries: readonly number[];
}

export interface QrScanSummary {
  readonly qrCodeId: string;
  readonly scans7d: number;
  readonly peakRange: string;
}

/** Forme JSON renvoyée par `GET /api/analytics/overview`. */
export interface AnalyticsApiOverview {
  readonly period: AnalyticsPeriod;
  readonly timeZone: string;
  readonly totalScans: number;
  readonly previousPeriodScans: number;
  readonly trendPercent: number | null;
  readonly trendLabel: string;
  readonly peakRange: string;
  readonly peakCompact: string;
  readonly peakNote: string;
  readonly mobileSharePct: number;
  readonly iosPct: number;
  readonly androidPct: number;
  readonly desktopPct: number;
  readonly topCountryCode: string | null;
  readonly topCountryPct: number;
  readonly countryBreakdown: readonly {
    readonly countryCode: string;
    readonly scans: number;
    readonly sharePct: number;
  }[];
  readonly timeSlots: {
    readonly nightPct: number;
    readonly morningPct: number;
    readonly afternoonPct: number;
    readonly eveningPct: number;
  };
  readonly recommendationTitle: string;
  readonly recommendationDesc: string;
  readonly hourlySeries: readonly { readonly label: string; readonly scans: number }[];
  readonly velocitySeries: readonly { readonly label: string; readonly scans: number }[];
  readonly qrSummaries: readonly QrScanSummary[];
}

export type AnalyticsApiErrorCode = 'unauthorized' | 'qr_code_not_found' | 'invalid_request' | 'network';

export class AnalyticsApiError extends Error {
  constructor(readonly code: AnalyticsApiErrorCode) {
    super(code);
    this.name = 'AnalyticsApiError';
  }
}

/** Union discriminée de chargement des statistiques dans `/app`. */
export type AnalyticsLoadState =
  | { readonly kind: 'loading' }
  | {
      readonly kind: 'ready';
      readonly snapshot: DashboardAnalyticsSnapshot;
      readonly qrStats: Readonly<Record<string, QrScanSummary>>;
      readonly raw: AnalyticsApiOverview;
    }
  | { readonly kind: 'error'; readonly message: string };

export const HOURLY_AXIS_LABELS: readonly string[] = [
  '00 h',
  '02 h',
  '04 h',
  '06 h',
  '08 h',
  '10 h',
  '12 h',
  '14 h',
  '16 h',
  '18 h',
  '20 h',
  '22 h',
] as const;

export const VELOCITY_AXIS_LABELS: readonly string[] = [
  'Sortie',
  '+2 h',
  '+6 h',
  '+12 h',
  '+24 h',
  '+48 h',
] as const;

/** Instantané neutre à zéro (utilisé pendant le chargement initial ou sans scan). */
export const EMPTY_DASHBOARD_ANALYTICS: DashboardAnalyticsSnapshot = {
  id: 'all',
  badge: 'TEMPS RÉEL',
  subtitle: 'Suivi analytique en temps réel de vos QR codes dynamiques',
  scansLabel: '0',
  trendLabel: 'Aucun scan enregistré sur la période',
  peakRange: '—',
  peakNote: 'En attente des premiers scans',
  mobileShareLabel: '0 %',
  osSplitLabel: 'iOS 0 % · Android 0 %',
  topCountryLabel: 'Aucune donnée',
  countryBreakdownLabel: 'Géolocalisation RGPD sans IP',
  countries: [],
  timeSlots: {
    nightPct: '0 %',
    morningPct: '0 %',
    afternoonPct: '0 %',
    eveningPct: '0 %',
  },
  devices: {
    iosPct: 0,
    androidPct: 0,
    desktopPct: 0,
  },
  recommendationTitle: 'Partagez ou scannez un lien court /r/…',
  recommendationDesc: 'Dès les premiers scans, QRCraft calculera votre créneau optimal en direct.',
  sponsorReport: {
    title: 'Rapport de performance · Vue globale',
    clicksLabel: '0',
    peakCompact: '—',
    trackingCode: 'MULTI-QR',
    verificationNote: 'Bilan vérifié en temps réel',
  },
  hourlySeries: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  velocitySeries: [0, 0, 0, 0, 0, 0],
};

/** Jeu de fixture de test unitaire pour les composants Dumb de présentation. */
export const STATIC_DASHBOARD_ANALYTICS_DEFAULT: DashboardAnalyticsSnapshot = {
  id: 'all',
  badge: 'APERÇU',
  subtitle: 'Fixture de test des composants analytiques',
  scansLabel: '3 418',
  trendLabel: '+24 % vs semaine préc.',
  peakRange: '20 h – 22 h',
  peakNote: '54 % des scans en soirée',
  mobileShareLabel: '91 %',
  osSplitLabel: 'iOS 48 % · Android 43 %',
  topCountryLabel: '🇫🇷 France · 78 %',
  countryBreakdownLabel: '🇧🇪 BE 12 % · 🇨🇭 CH 6 % · 🇨🇦 CA 4 %',
  countries: [
    { code: 'FR', flag: '🇫🇷', name: 'France', scans: 2666, sharePct: 78 },
    { code: 'BE', flag: '🇧🇪', name: 'Belgique', scans: 410, sharePct: 12 },
    { code: 'CH', flag: '🇨🇭', name: 'Suisse', scans: 205, sharePct: 6 },
    { code: 'CA', flag: '🇨🇦', name: 'Canada', scans: 137, sharePct: 4 },
  ],
  timeSlots: {
    nightPct: '6 %',
    morningPct: '13 %',
    afternoonPct: '27 %',
    eveningPct: '54 %',
  },
  devices: {
    iosPct: 48,
    androidPct: 43,
    desktopPct: 9,
  },
  recommendationTitle: 'Publiez à 18 h 00 pour maximiser le pic',
  recommendationDesc: '+62 % des clics arrivent dans les 2 h suivant la mise en ligne.',
  sponsorReport: {
    title: 'Rapport de performance · Vue globale',
    clicksLabel: '3 418',
    peakCompact: '20h – 22h',
    trackingCode: 'QRCRAFT',
    verificationNote: 'Bilan vérifié sur les 7 derniers jours',
  },
  hourlySeries: [82, 48, 38, 40, 70, 140, 260, 210, 330, 540, 1040, 620],
  velocitySeries: [110, 1040, 610, 380, 220, 95],
};
