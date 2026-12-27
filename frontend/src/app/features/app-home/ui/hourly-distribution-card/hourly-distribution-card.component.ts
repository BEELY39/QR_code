import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';

export type HourlyPeriod = '7j' | '30j' | 'all';

export interface HourlyBarItem {
  readonly label: string;
  readonly val: number;
  readonly colorClass: string;
  readonly heightPct: number;
}

interface RawBarPoint {
  readonly label: string;
  readonly val: number;
  readonly colorClass: string;
}

const CHART_DATA: Readonly<Record<HourlyPeriod, readonly RawBarPoint[]>> = {
  '7j': [
    { label: '08 h', val: 180, colorClass: 'bg-brand-amber' },
    { label: '10 h', val: 340, colorClass: 'bg-brand-amber' },
    { label: '12 h', val: 620, colorClass: 'bg-brand-mint' },
    { label: '14 h', val: 510, colorClass: 'bg-brand-mint' },
    { label: '16 h', val: 780, colorClass: 'bg-brand-mint' },
    { label: '18 h', val: 1290, colorClass: 'bg-brand-violet' },
    { label: '20 h', val: 1840, colorClass: 'bg-brand-coral' },
    { label: '22 h', val: 1420, colorClass: 'bg-brand-violet' },
    { label: '00 h', val: 432, colorClass: 'bg-brand-cyan' },
  ],
  '30j': [
    { label: '08 h', val: 720, colorClass: 'bg-brand-amber' },
    { label: '10 h', val: 1380, colorClass: 'bg-brand-amber' },
    { label: '12 h', val: 2450, colorClass: 'bg-brand-mint' },
    { label: '14 h', val: 2100, colorClass: 'bg-brand-mint' },
    { label: '16 h', val: 3120, colorClass: 'bg-brand-mint' },
    { label: '18 h', val: 4890, colorClass: 'bg-brand-violet' },
    { label: '20 h', val: 6940, colorClass: 'bg-brand-coral' },
    { label: '22 h', val: 5210, colorClass: 'bg-brand-violet' },
    { label: '00 h', val: 1640, colorClass: 'bg-brand-cyan' },
  ],
  all: [
    { label: '08 h', val: 1840, colorClass: 'bg-brand-amber' },
    { label: '10 h', val: 3420, colorClass: 'bg-brand-amber' },
    { label: '12 h', val: 6150, colorClass: 'bg-brand-mint' },
    { label: '14 h', val: 5400, colorClass: 'bg-brand-mint' },
    { label: '16 h', val: 7820, colorClass: 'bg-brand-mint' },
    { label: '18 h', val: 11900, colorClass: 'bg-brand-violet' },
    { label: '20 h', val: 16800, colorClass: 'bg-brand-coral' },
    { label: '22 h', val: 12400, colorClass: 'bg-brand-violet' },
    { label: '00 h', val: 4120, colorClass: 'bg-brand-cyan' },
  ],
};

/**
 * Carte de distribution horaire des scans (maquette Stitch `qrcraft_tableau_de_bord`).
 * Affiche un aperçu visuel interactif en attendant la collecte réelle des scans.
 * Dumb component (Catégorie 2).
 */
@Component({
  selector: 'app-hourly-distribution-card',
  imports: [],
  templateUrl: './hourly-distribution-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HourlyDistributionCardComponent {
  readonly period = signal<HourlyPeriod>('7j');

  readonly bars = computed<readonly HourlyBarItem[]>(() => {
    const raw = CHART_DATA[this.period()];
    const max = Math.max(...raw.map((item) => item.val));
    return raw.map((item) => ({
      ...item,
      heightPct: Math.max(12, Math.round((item.val / max) * 100)),
    }));
  });

  setPeriod(next: HourlyPeriod): void {
    this.period.set(next);
  }
}
