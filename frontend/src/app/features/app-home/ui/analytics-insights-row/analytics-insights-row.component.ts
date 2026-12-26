import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { DashboardAnalyticsSnapshot } from '../../models/dashboard-analytics.model';

export type ReportExportFormat = 'csv' | 'pdf';

/**
 * Rangée à deux cartes consolidées :
 * 1. Appareils & recommandation (répartition OS + conseil horaire)
 * 2. Rapport sponsor prêt à envoyer (aperçu + boutons CSV / PDF)
 * Dumb component (Catégorie 1 — présentation pure).
 */
@Component({
  selector: 'app-analytics-insights-row',
  templateUrl: './analytics-insights-row.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalyticsInsightsRowComponent {
  readonly snapshot = input.required<DashboardAnalyticsSnapshot>();
  readonly exportStatus = input<string | null>(null);

  readonly exportClick = output<ReportExportFormat>();
}
