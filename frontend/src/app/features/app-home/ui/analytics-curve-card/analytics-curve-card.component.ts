import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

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
 * Dumb component (alimenté en temps réel par l'API ou par une fixture en test).
 */
@Component({
  selector: 'app-analytics-curve-card',
  templateUrl: './analytics-curve-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalyticsCurveCardComponent {
  readonly snapshot = input.required<DashboardAnalyticsSnapshot>();
  /** Lorsque vrai, les séries proviennent déjà de l'API pour la période sélectionnée (aucune mise à l'échelle factice). */
  readonly liveData = input<boolean>(false);

  readonly periodChange = output<AnalyticsPeriod>();

  readonly mode = signal<AnalyticsCurveMode>('hourly');
  readonly period = signal<AnalyticsPeriod>('7j');
  readonly hoveredPoint = signal<CurvePoint | null>(null);

  readonly geometry = computed<CurveGeometry>(() => {
    const snap = this.snapshot();
    const rawValues = this.mode() === 'hourly' ? snap.hourlySeries : snap.velocitySeries;
    const labels = this.mode() === 'hourly' ? HOURLY_AXIS_LABELS : VELOCITY_AXIS_LABELS;
    const values = this.liveData() ? rawValues : scaleSeriesForPeriod(rawValues, this.period());
    return computeAnalyticsCurve(values, labels);
  });

  readonly subtitle = computed<string>(() => {
    const peak = this.geometry().peak;
    if (!peak || peak.value <= 0) {
      return 'Aucun scan enregistré sur cette période — survolez les points dès les premiers scans.';
    }
    return `Survolez la courbe pour voir le détail · Pic à ${peak.label} (${this.formatScans(peak.value)})`;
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
    this.periodChange.emit(nextPeriod);
  }

  onPointEnter(point: CurvePoint): void {
    this.hoveredPoint.set(point);
  }

  onPointLeave(): void {
    this.hoveredPoint.set(null);
  }

  formatScans(value: number): string {
    const suffix = value === 1 ? 'scan' : 'scans';
    return `${value.toLocaleString('fr-FR')} ${suffix}`;
  }
}
