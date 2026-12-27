import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_BASE_URL } from '../../../core/auth/api-base-url.token';
import { DashboardAnalyticsService } from './dashboard-analytics.service';
import { AnalyticsApiError, AnalyticsApiOverview } from '../models/dashboard-analytics.model';

const SAMPLE_OVERVIEW: AnalyticsApiOverview = {
  period: '7j',
  timeZone: 'Europe/Paris',
  totalScans: 42,
  previousPeriodScans: 21,
  trendPercent: 100,
  trendLabel: '+100 % vs semaine préc.',
  peakRange: '20 h – 22 h',
  peakCompact: '20h – 22h',
  peakNote: '55 % des scans en soirée',
  mobileSharePct: 90,
  iosPct: 50,
  androidPct: 40,
  desktopPct: 10,
  topCountryCode: 'FR',
  topCountryPct: 80,
  countryBreakdown: [
    { countryCode: 'FR', scans: 34, sharePct: 80 },
    { countryCode: 'BE', scans: 8, sharePct: 20 },
  ],
  timeSlots: { nightPct: 5, morningPct: 15, afternoonPct: 25, eveningPct: 55 },
  recommendationTitle: 'Publiez vers 18 h 00 pour maximiser le pic',
  recommendationDesc: '60 % des scans arrivent dans les 3 h suivant la mise en ligne.',
  hourlySeries: [
    { label: '00 h', scans: 1 },
    { label: '02 h', scans: 0 },
    { label: '04 h', scans: 0 },
    { label: '06 h', scans: 1 },
    { label: '08 h', scans: 2 },
    { label: '10 h', scans: 4 },
    { label: '12 h', scans: 6 },
    { label: '14 h', scans: 4 },
    { label: '16 h', scans: 5 },
    { label: '18 h', scans: 7 },
    { label: '20 h', scans: 10 },
    { label: '22 h', scans: 2 },
  ],
  velocitySeries: [
    { label: 'Sortie', scans: 12 },
    { label: '+2 h', scans: 15 },
    { label: '+6 h', scans: 7 },
    { label: '+12 h', scans: 4 },
    { label: '+24 h', scans: 3 },
    { label: '+48 h', scans: 1 },
  ],
  qrSummaries: [{ qrCodeId: 'qr-1', scans7d: 42, peakRange: '20 h – 22 h' }],
};

describe('DashboardAnalyticsService (Catégorie 2)', () => {
  let service: DashboardAnalyticsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:8081' },
      ],
    });
    service = TestBed.inject(DashboardAnalyticsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('interroge /api/analytics/overview avec cookies, période et fuseau horaire et projette le snapshot', async () => {
    const promise = service.getOverview('all', '7j', 'Europe/Paris');

    const req = httpMock.expectOne(
      (r) =>
        r.url === 'http://localhost:8081/api/analytics/overview' &&
        r.params.get('qrCodeId') === 'all' &&
        r.params.get('period') === '7j' &&
        r.params.get('tz') === 'Europe/Paris' &&
        r.withCredentials === true,
    );
    expect(req.request.method).toBe('GET');
    req.flush(SAMPLE_OVERVIEW);

    const overview = await promise;
    expect(overview.totalScans).toBe(42);

    const snapshot = service.toSnapshot(overview, {
      id: 'all',
      badge: '1 QR ACTIF',
      subtitle: 'Vue globale',
      reportTitle: 'Vue globale',
      trackingCode: 'MULTI-QR',
    });

    expect(snapshot.scansLabel).toBe('42');
    expect(snapshot.mobileShareLabel).toBe('90 %');
    expect(snapshot.topCountryLabel).toBe('🇫🇷 France · 80 %');
    expect(snapshot.countryBreakdownLabel).toContain('🇧🇪 BE 20 %');
    expect(snapshot.countries).toEqual([
      { code: 'FR', flag: '🇫🇷', name: 'France', scans: 34, sharePct: 80 },
      { code: 'BE', flag: '🇧🇪', name: 'Belgique', scans: 8, sharePct: 20 },
    ]);
    expect(snapshot.hourlySeries).toEqual([1, 0, 0, 1, 2, 4, 6, 4, 5, 7, 10, 2]);
    expect(snapshot.velocitySeries).toEqual([12, 15, 7, 4, 3, 1]);
  });

  it('traduit une erreur HTTP 404 en AnalyticsApiError(qr_code_not_found)', async () => {
    const promise = service.getOverview('inconnu', '30j', 'Europe/Paris');

    const req = httpMock.expectOne((r) => r.url === 'http://localhost:8081/api/analytics/overview');
    req.flush({ error: 'qr_code_not_found' }, { status: 404, statusText: 'Not Found' });

    await expect(promise).rejects.toMatchObject({ code: 'qr_code_not_found' } satisfies Partial<AnalyticsApiError>);
  });

  it('télécharge le rapport CSV depuis /api/analytics/export avec withCredentials', async () => {
    const promise = service.exportCsv('qr-1', '7j', 'Europe/Paris');

    const req = httpMock.expectOne(
      (r) =>
        r.url === 'http://localhost:8081/api/analytics/export' &&
        r.params.get('qrCodeId') === 'qr-1' &&
        r.params.get('format') === 'csv' &&
        r.withCredentials === true,
    );
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['Indicateur;Valeur\nScans totaux;42\n'], { type: 'text/csv' }));

    const blob = await promise;
    expect(blob.size).toBeGreaterThan(0);
  });
});
