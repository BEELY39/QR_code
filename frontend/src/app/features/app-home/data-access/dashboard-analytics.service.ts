import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../../../core/auth/api-base-url.token';
import {
  CountryDisplayItem,
  countryCodeToFlag,
  countryCodeToFrenchName,
  formatCountryDisplay,
} from '../../../core/utils/country-format';
import {
  AnalyticsApiError,
  AnalyticsApiErrorCode,
  AnalyticsApiOverview,
  AnalyticsPeriod,
  DashboardAnalyticsSnapshot,
  QrScanSummary,
} from '../models/dashboard-analytics.model';

export interface SnapshotContextMeta {
  readonly id: string;
  readonly badge: string;
  readonly subtitle: string;
  readonly reportTitle: string;
  readonly trackingCode: string;
}

/**
 * Client HTTP et adaptateur typé pour les statistiques temps réel `/api/analytics/*` (Ticket 17.3).
 * Catégorie 2 : testable en isolation avec `HttpTestingController`.
 */
@Injectable({
  providedIn: 'root',
})
export class DashboardAnalyticsService {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly apiBaseUrl = inject(API_BASE_URL);

  isHttpAvailable(): boolean {
    return this.http !== null;
  }

  async getOverview(
    qrCodeId: string,
    period: AnalyticsPeriod,
    timeZone: string,
  ): Promise<AnalyticsApiOverview> {
    if (!this.http) {
      throw new AnalyticsApiError('network');
    }
    const params = new HttpParams()
      .set('qrCodeId', qrCodeId)
      .set('period', period)
      .set('tz', timeZone);

    try {
      return await firstValueFrom(
        this.http.get<AnalyticsApiOverview>(`${this.apiBaseUrl}/api/analytics/overview`, {
          params,
          withCredentials: true,
        }),
      );
    } catch (error: unknown) {
      throw this.toApiError(error);
    }
  }

  async exportCsv(
    qrCodeId: string,
    period: AnalyticsPeriod,
    timeZone: string,
  ): Promise<Blob> {
    if (!this.http) {
      throw new AnalyticsApiError('network');
    }
    const params = new HttpParams()
      .set('qrCodeId', qrCodeId)
      .set('period', period)
      .set('tz', timeZone)
      .set('format', 'csv');

    try {
      return await firstValueFrom(
        this.http.get(`${this.apiBaseUrl}/api/analytics/export`, {
          params,
          withCredentials: true,
          responseType: 'blob',
        }),
      );
    } catch (error: unknown) {
      throw this.toApiError(error);
    }
  }

  toSnapshot(overview: AnalyticsApiOverview, meta: SnapshotContextMeta): DashboardAnalyticsSnapshot {
    const scansLabel = overview.totalScans.toLocaleString('fr-FR');
    const countries: readonly CountryDisplayItem[] = overview.countryBreakdown.map((c) =>
      formatCountryDisplay(c.countryCode, c.scans, c.sharePct),
    );

    const topCountryLabel =
      overview.topCountryCode !== null
        ? `${countryCodeToFlag(overview.topCountryCode)} ${countryCodeToFrenchName(overview.topCountryCode)} · ${overview.topCountryPct} %`
        : 'Aucune donnée';

    const secondaryCountries = countries
      .slice(1, 4)
      .map((c) => `${c.flag} ${c.code} ${c.sharePct} %`)
      .join(' · ');

    const countryBreakdownLabel =
      secondaryCountries.length > 0
        ? secondaryCountries
        : overview.topCountryCode !== null
          ? '100 % sur cette zone · Survolez pour le détail'
          : 'Géolocalisation RGPD sans IP';

    const periodText = this.describePeriod(overview.period);

    return {
      id: meta.id,
      badge: meta.badge,
      subtitle: meta.subtitle,
      scansLabel,
      trendLabel: overview.trendLabel,
      peakRange: overview.peakRange,
      peakNote: overview.peakNote,
      mobileShareLabel: `${overview.mobileSharePct} %`,
      osSplitLabel: `iOS ${overview.iosPct} % · Android ${overview.androidPct} %`,
      topCountryLabel,
      countryBreakdownLabel,
      countries,
      timeSlots: {
        nightPct: `${overview.timeSlots.nightPct} %`,
        morningPct: `${overview.timeSlots.morningPct} %`,
        afternoonPct: `${overview.timeSlots.afternoonPct} %`,
        eveningPct: `${overview.timeSlots.eveningPct} %`,
      },
      devices: {
        iosPct: overview.iosPct,
        androidPct: overview.androidPct,
        desktopPct: overview.desktopPct,
      },
      recommendationTitle: overview.recommendationTitle,
      recommendationDesc: overview.recommendationDesc,
      sponsorReport: {
        title: meta.reportTitle,
        clicksLabel: scansLabel,
        peakCompact: overview.peakCompact,
        trackingCode: meta.trackingCode,
        verificationNote: `Bilan réel vérifié (${periodText} · ${overview.timeZone})`,
      },
      hourlySeries: overview.hourlySeries.map((pt) => pt.scans),
      velocitySeries: overview.velocitySeries.map((pt) => pt.scans),
    };
  }

  toQrStatsMap(overview: AnalyticsApiOverview): Readonly<Record<string, QrScanSummary>> {
    const map: Record<string, QrScanSummary> = {};
    for (const summary of overview.qrSummaries) {
      map[summary.qrCodeId] = summary;
    }
    return map;
  }

  private describePeriod(period: AnalyticsPeriod): string {
    switch (period) {
      case '7j':
        return '7 derniers jours';
      case '30j':
        return '30 derniers jours';
      case 'all':
        return 'depuis la création';
      default: {
        const exhaustive: never = period;
        throw new Error(`Période inconnue : ${String(exhaustive)}`);
      }
    }
  }

  private toApiError(error: unknown): AnalyticsApiError {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        return new AnalyticsApiError('unauthorized');
      }
      const serverCode = this.extractServerCode(error.error);
      if (serverCode) {
        return new AnalyticsApiError(serverCode);
      }
      if (error.status === 404) {
        return new AnalyticsApiError('qr_code_not_found');
      }
      if (error.status === 400) {
        return new AnalyticsApiError('invalid_request');
      }
    }
    return new AnalyticsApiError('network');
  }

  private extractServerCode(body: unknown): AnalyticsApiErrorCode | null {
    if (body && typeof body === 'object' && 'error' in body) {
      const code = (body as { readonly error: unknown }).error;
      if (code === 'invalid_request' || code === 'qr_code_not_found' || code === 'unauthorized') {
        return code;
      }
    }
    return null;
  }
}
