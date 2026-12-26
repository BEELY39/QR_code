/**
 * Contrat typé des statistiques affichées sur le tableau de bord `/app`.
 *
 * Phase actuelle : données figées (aperçu statique fidèle à la maquette Stitch).
 * Évolution prévue : un futur `DashboardAnalyticsService` alimentera ces mêmes
 * interfaces depuis l'API `/api/analytics/...` sans modifier les composants Dumb.
 * Voir `docs/dashboard-dynamic-modules.md`.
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
  readonly timeSlots: TimeSlotBreakdown;
  readonly devices: DeviceBreakdown;
  readonly recommendationTitle: string;
  readonly recommendationDesc: string;
  readonly sponsorReport: SponsorReportPreview;
  readonly hourlySeries: readonly number[];
  readonly velocitySeries: readonly number[];
}

export const HOURLY_AXIS_LABELS: readonly string[] = [
  '08 h',
  '10 h',
  '12 h',
  '14 h',
  '16 h',
  '18 h',
  '20 h',
  '22 h',
  '00 h',
] as const;

export const VELOCITY_AXIS_LABELS: readonly string[] = [
  'Sortie',
  '+2 h (pic)',
  '+6 h',
  '+12 h',
  '+24 h',
  '+48 h',
] as const;

/** Jeu de données figé par défaut (vue analytique statique de la maquette). */
export const STATIC_DASHBOARD_ANALYTICS_DEFAULT: DashboardAnalyticsSnapshot = {
  id: 'all',
  badge: 'APERÇU',
  subtitle: 'Suivi analytique de vos QR codes dynamiques · Aperçu statique en attendant le tracker',
  scansLabel: '3 418',
  trendLabel: '+24 % vs semaine préc.',
  peakRange: '20 h – 22 h',
  peakNote: '54 % des scans en soirée',
  mobileShareLabel: '91 %',
  osSplitLabel: 'iOS 48 % · Android 43 %',
  topCountryLabel: 'France · 78 %',
  countryBreakdownLabel: 'BE 12 % · CH 6 % · CA 4 %',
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
    verificationNote: 'Aperçu figé sur les 7 derniers jours',
  },
  hourlySeries: [70, 140, 260, 210, 330, 540, 1040, 620, 208],
  velocitySeries: [110, 1040, 610, 380, 220, 95],
};
