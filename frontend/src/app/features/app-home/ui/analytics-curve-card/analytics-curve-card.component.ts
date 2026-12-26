import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import {
  AnalyticsCurveMode,
  AnalyticsPeriod,
  DashboardAnalyticsSnapshot,
  HOURLY_AXIS_LABELS,
  VELOCITY_AXIS_LABELS,
} from '../../models/dashboard-analytics.model';
import {
  CurveGeometry,
  CurvePoint,
  computeAnalyticsCurve,
  scaleSeriesForPeriod,
} from '../../../../core/utils/analytics-curve';

/**
 * Carte interactive « Courbe des scans » avec courbe Bézier SVG lissée,
 * bascule Par heure / Après publication, période 7 j / 30 j / Tout,
 * 4 pastilles de moments de la journée et infobulle au survol.
 * Dumb component (alimenté par un `DashboardAnalyticsSnapshot` figé ou API).
 */
@Component({
  selector: 'app-analytics-curve-card',
  templateUrl: './analytics-curve-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalyticsCurveCardComponent {
  readonly snapshot = input.required<DashboardAnalyticsSnapshot>();

  readonly mode = signal<AnalyticsCurveMode>('hourly');
  readonly period = signal<AnalyticsPeriod>('7j');
  readonly hoveredPoint = signal<CurvePoint | null>(null);

  readonly geometry = computed<CurveGeometry>(() => {
    const snap = this.snapshot();
    const rawValues = this.mode() === 'hourly' ? snap.hourlySeries : snap.velocitySeries;
    const labels = this.mode() === 'hourly' ? HOURLY_AXIS_LABELS : VELOCITY_AXIS_LABELS;
    const scaled = scaleSeriesForPeriod(rawValues, this.period());
    return computeAnalyticsCurve(scaled, labels);
  });

  readonly subtitle = computed<string>(() => {
    const peak = this.geometry().peak;
    if (!peak) {
      return 'Survolez la courbe pour voir le détail';
    }
    return `Survolez la courbe pour voir le détail · Pic à ${peak.label} (${peak.value.toLocaleString('fr-FR')} scans)`;
  });

  readonly tooltipLeftPct = computed<number>(() => {
    const pt = this.hoveredPoint();
    const geo = this.geometry();
    if (!pt || geo.width === 0) return 50;
    const raw = (pt.x / geo.width) * 100;
    return Math.max(8, Math.min(86, raw));
  });

  readonly tooltipTopPct = computed<number>(() => {
    const pt = this.hoveredPoint();
    const geo = this.geometry();
    if (!pt || geo.height === 0) return 10;
    const raw = (pt.y / geo.height) * 100 - 26;
    return Math.max(0, raw);
  });

  setMode(nextMode: AnalyticsCurveMode): void {
    this.mode.set(nextMode);
    this.hoveredPoint.set(null);
  }

  setPeriod(nextPeriod: AnalyticsPeriod): void {
    this.period.set(nextPeriod);
    this.hoveredPoint.set(null);
  }

  onPointEnter(point: CurvePoint): void {
    this.hoveredPoint.set(point);
  }

  onPointLeave(): void {
    this.hoveredPoint.set(null);
  }

  formatScans(value: number): string {
    return `${value.toLocaleString('fr-FR')} scans`;
  }
}
