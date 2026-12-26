import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { QrCodesApiService } from '../../core/qr-codes/qr-codes-api.service';
import {
  DashboardViewState,
  QrCodeApiError,
  QrListLoadState,
  SavedQrCode,
} from '../../core/qr-codes/saved-qr-code.model';
import { SimulatorSectionComponent } from '../home/ui/simulator-section/simulator-section.component';
import { DashboardQrEditorService } from './data-access/dashboard-qr-editor.service';
import { DashboardAnalyticsService, SnapshotContextMeta } from './data-access/dashboard-analytics.service';
import { QrCodeListComponent } from './ui/qr-code-list/qr-code-list.component';
import { QrCodeDetailComponent } from './ui/qr-code-detail/qr-code-detail.component';
import { AppTopbarComponent } from './ui/app-topbar/app-topbar.component';
import { AnalyticsCurveCardComponent } from './ui/analytics-curve-card/analytics-curve-card.component';
import {
  AnalyticsInsightsRowComponent,
  ReportExportFormat,
} from './ui/analytics-insights-row/analytics-insights-row.component';
import {
  AnalyticsApiError,
  AnalyticsLoadState,
  AnalyticsPeriod,
  AppTopbarTab,
  DashboardAnalyticsSnapshot,
  EMPTY_DASHBOARD_ANALYTICS,
  QrScanSummary,
  TopbarQrOption,
} from './models/dashboard-analytics.model';

/**
 * Tableau de bord connecté `/app` (Smart component) — 100 % dynamique.
 * Orchestre le CRUD PostgreSQL (`QrCodesApiService`), les statistiques temps réel
 * agrégées en SQL (`DashboardAnalyticsService`) et l'export CSV/PDF conforme RGPD.
 */
@Component({
  selector: 'app-app-home',
  imports: [
    SimulatorSectionComponent,
    QrCodeListComponent,
    QrCodeDetailComponent,
    AppTopbarComponent,
    AnalyticsCurveCardComponent,
    AnalyticsInsightsRowComponent,
  ],
  templateUrl: './app-home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHomeComponent {
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly qrCodesApi = inject(QrCodesApiService);
  private readonly analyticsApi = inject(DashboardAnalyticsService);

  readonly auth = inject(AuthService);
  readonly editor = inject(DashboardQrEditorService);

  /** Vrai juste après la création du compte (état transmis par la page de connexion). */
  readonly newAccount = signal<boolean>(this.readNewAccountFlag());

  /** Vue active du tableau de bord (union discriminée). */
  readonly viewState = signal<DashboardViewState>({ kind: 'list' });

  /** État de chargement de la liste paginée. */
  readonly listState = signal<QrListLoadState>({ kind: 'loading' });

  /** État de chargement des statistiques SQL temps réel (union discriminée). */
  readonly analyticsState = signal<AnalyticsLoadState>({ kind: 'loading' });

  /** Identifiant du QR code focalisé dans l'analytique ('all' = vue globale). */
  readonly selectedAnalyticsQrId = signal<string>('all');

  /** Période analytique active (synchronisée avec le back-end SQL). */
  readonly activePeriod = signal<AnalyticsPeriod>('7j');

  /** Fuseau horaire IANA du navigateur (repli Europe/Paris côté SSR). */
  readonly userTimeZone: string = this.detectBrowserTimeZone();

  /** Retour visuel lors d'un export CSV ou PDF. */
  readonly reportExportStatus = signal<string | null>(null);

  /** Enregistrement ou suppression en cours. */
  readonly saving = signal<boolean>(false);
  readonly deleting = signal<boolean>(false);

  /** Message d'erreur formulaire ou action. */
  readonly actionError = signal<string | null>(null);

  /** Message de confirmation temporaire (créé, modifié, supprimé). */
  readonly feedbackMessage = signal<string | null>(null);

  /** QR code en attente de confirmation de suppression. */
  readonly pendingDelete = signal<SavedQrCode | null>(null);

  /** Identifiant du QR dont le lien court vient d'être copié. */
  readonly copiedQrId = signal<string | null>(null);

  /** Onglet actif dans la barre de navigation supérieure. */
  readonly activeTopbarTab = computed<AppTopbarTab>(() => {
    const view = this.viewState().kind;
    return view === 'create' || view === 'edit' ? 'studio' : 'analytics';
  });

  /** Options du sélecteur rapide de QR code alimentées par les vrais QR codes enregistrés. */
  readonly topbarQrOptions = computed<readonly TopbarQrOption[]>(() => {
    const state = this.listState();
    if (state.kind !== 'ready') {
      return [];
    }
    return state.page.items.map((qr) => ({
      id: qr.id,
      label: qr.label,
      shortCode: qr.shortCode,
    }));
  });

  /** Instantané analytique réel courant (ou zéro propre pendant le chargement / sans scan). */
  readonly activeAnalytics = computed<DashboardAnalyticsSnapshot>(() => {
    const state = this.analyticsState();
    if (state.kind === 'ready') {
      return this.analyticsApi.toSnapshot(state.raw, this.buildSnapshotMeta());
    }
    const meta = this.buildSnapshotMeta();
    return {
      ...EMPTY_DASHBOARD_ANALYTICS,
      id: meta.id,
      badge: meta.badge,
      subtitle: meta.subtitle,
      sponsorReport: {
        ...EMPTY_DASHBOARD_ANALYTICS.sponsorReport,
        title: meta.reportTitle,
        trackingCode: meta.trackingCode,
      },
    };
  });

  /** Statistiques 7 jours par QR code pour les colonnes dynamiques de la table. */
  readonly qrStatsMap = computed<Readonly<Record<string, QrScanSummary>>>(() => {
    const state = this.analyticsState();
    return state.kind === 'ready' ? state.qrStats : {};
  });

  /** Libellé dynamique de la carte KPI 1 selon la période choisie. */
  readonly periodKpiSuffix = computed<string>(() => {
    const p = this.activePeriod();
    switch (p) {
      case '7j':
        return '(7 j)';
      case '30j':
        return '(30 j)';
      case 'all':
        return '(tout)';
      default: {
        const exhaustive: never = p;
        throw new Error(`Période inconnue : ${String(exhaustive)}`);
      }
    }
  });

  private currentPage = 0;
  /** Compteur monotone pour ignorer toute réponse réseau obsolète (anti-race-condition). */
  private analyticsRequestSeq = 0;

  constructor() {
    effect(() => {
      if (this.auth.user()) {
        void this.loadPage(0);
        void this.loadAnalytics();
      }
    });
  }

  handleTopbarTab(tab: AppTopbarTab): void {
    switch (tab) {
      case 'analytics':
        this.backToList();
        break;
      case 'studio':
        this.openCreate();
        break;
      default: {
        const exhaustive: never = tab;
        throw new Error(`Onglet inconnu : ${String(exhaustive)}`);
      }
    }
  }

  handleQrSelection(qrId: string): void {
    this.selectedAnalyticsQrId.set(qrId);
    this.reportExportStatus.set(null);
    if (this.viewState().kind !== 'list') {
      this.backToList();
    }
    void this.loadAnalytics();
  }

  handlePeriodChange(period: AnalyticsPeriod): void {
    this.activePeriod.set(period);
    this.reportExportStatus.set(null);
    void this.loadAnalytics();
  }

  refreshDashboard(): void {
    void this.loadPage(this.currentPage);
    void this.loadAnalytics();
  }

  async loadAnalytics(): Promise<void> {
    if (!this.analyticsApi.isHttpAvailable()) {
      this.analyticsState.set({ kind: 'loading' });
      return;
    }

    const seq = ++this.analyticsRequestSeq;
    const qrId = this.selectedAnalyticsQrId();
    const period = this.activePeriod();

    this.analyticsState.set({ kind: 'loading' });
    try {
      const raw = await this.analyticsApi.getOverview(qrId, period, this.userTimeZone);
      if (seq !== this.analyticsRequestSeq) {
        return;
      }
      const snapshot = this.analyticsApi.toSnapshot(raw, this.buildSnapshotMeta());
      const qrStats = this.analyticsApi.toQrStatsMap(raw);
      this.analyticsState.set({ kind: 'ready', snapshot, qrStats, raw });
    } catch (error: unknown) {
      if (seq !== this.analyticsRequestSeq) {
        return;
      }
      this.analyticsState.set({ kind: 'error', message: this.formatAnalyticsError(error) });
    }
  }

  async handleReportExport(format: ReportExportFormat): Promise<void> {
    if (!this.isBrowser) {
      return;
    }
    const qrId = this.selectedAnalyticsQrId();
    const period = this.activePeriod();

    if (format === 'csv') {
      this.reportExportStatus.set('Génération du CSV en cours…');
      try {
        const blob = await this.analyticsApi.exportCsv(qrId, period, this.userTimeZone);
        const url = URL.createObjectURL(blob);
        try {
          const link = document.createElement('a');
          link.href = url;
          link.download = `qrcraft-analytics-${period}.csv`;
          link.click();
        } finally {
          // Hygiène mémoire stricte (Principe III) : révocation immédiate du Blob.
          URL.revokeObjectURL(url);
        }
        this.reportExportStatus.set('Rapport CSV téléchargé.');
      } catch (error: unknown) {
        this.reportExportStatus.set(this.formatAnalyticsError(error));
      }
      return;
    }

    this.reportExportStatus.set('Génération du PDF en cours…');
    try {
      const { jsPDF } = await import('jspdf');
      const snap = this.activeAnalytics();
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });

      doc.setFontSize(18);
      doc.text('QRCraft — Rapport analytique', 20, 22);
      doc.setFontSize(11);
      doc.text(`${snap.sponsorReport.title} (${snap.sponsorReport.trackingCode})`, 20, 31);
      doc.text(`${snap.sponsorReport.verificationNote} · RGPD sans IP`, 20, 38);

      doc.setFontSize(13);
      doc.text(`Scans totaux : ${snap.scansLabel} (${snap.trendLabel})`, 20, 52);
      doc.text(`Meilleur créneau : ${snap.peakRange} — ${snap.peakNote}`, 20, 61);
      doc.text(`Part mobile : ${snap.mobileShareLabel} (${snap.osSplitLabel})`, 20, 70);
      doc.text(`Audience principale : ${snap.topCountryLabel} (${snap.countryBreakdownLabel})`, 20, 79);
      doc.text(`Recommandation : ${snap.recommendationTitle}`, 20, 92);
      doc.setFontSize(10);
      doc.text(snap.recommendationDesc, 20, 99);

      doc.save(`qrcraft-rapport-${period}.pdf`);
      this.reportExportStatus.set('Rapport PDF téléchargé.');
    } catch {
      this.reportExportStatus.set('Impossible de générer le PDF pour le moment.');
    }
  }

  async loadPage(page: number): Promise<void> {
    this.currentPage = page;
    this.listState.set({ kind: 'loading' });
    try {
      const result = await this.qrCodesApi.list(page, 20);
      this.listState.set({ kind: 'ready', page: result });
    } catch (error: unknown) {
      this.listState.set({ kind: 'error', message: this.formatError(error) });
    }
  }

  openCreate(): void {
    this.actionError.set(null);
    this.feedbackMessage.set(null);
    this.editor.loadNew();
    this.viewState.set({ kind: 'create' });
  }

  openDetail(qr: SavedQrCode): void {
    this.actionError.set(null);
    this.feedbackMessage.set(null);
    this.editor.loadExisting(qr);
    this.viewState.set({ kind: 'detail', qr });
  }

  openEdit(qr: SavedQrCode): void {
    this.actionError.set(null);
    this.feedbackMessage.set(null);
    this.editor.loadExisting(qr);
    this.viewState.set({ kind: 'edit', qr });
  }

  backToList(): void {
    this.actionError.set(null);
    this.viewState.set({ kind: 'list' });
  }

  onLabelInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    this.editor.setLabel(inputEl.value);
  }

  async saveEditor(): Promise<void> {
    const validationError = this.editor.validate();
    if (validationError) {
      this.actionError.set(validationError);
      return;
    }

    this.actionError.set(null);
    this.saving.set(true);
    try {
      const payload = this.editor.toSaveInput();
      const state = this.viewState();

      if (state.kind === 'edit') {
        const updated = await this.qrCodesApi.update(state.qr.id, payload);
        this.editor.loadExisting(updated);
        this.feedbackMessage.set(`QR code « ${updated.label} » mis à jour.`);
      } else {
        const created = await this.qrCodesApi.create(payload);
        this.editor.loadExisting(created);
        this.feedbackMessage.set(`QR code « ${created.label} » enregistré (${created.shortCode}).`);
      }

      this.viewState.set({ kind: 'list' });
      await this.loadPage(0);
      void this.loadAnalytics();
    } catch (error: unknown) {
      this.actionError.set(this.formatError(error));
    } finally {
      this.saving.set(false);
    }
  }

  requestDelete(qr: SavedQrCode): void {
    this.actionError.set(null);
    this.pendingDelete.set(qr);
  }

  cancelDelete(): void {
    this.pendingDelete.set(null);
  }

  async confirmDelete(): Promise<void> {
    const target = this.pendingDelete();
    if (!target) return;

    this.deleting.set(true);
    this.actionError.set(null);
    try {
      await this.qrCodesApi.delete(target.id);
      if (this.selectedAnalyticsQrId() === target.id) {
        this.selectedAnalyticsQrId.set('all');
      }
      this.pendingDelete.set(null);
      this.viewState.set({ kind: 'list' });
      this.feedbackMessage.set(`QR code « ${target.label} » supprimé.`);
      await this.loadPage(this.currentPage);
      void this.loadAnalytics();
    } catch (error: unknown) {
      this.actionError.set(this.formatError(error));
    } finally {
      this.deleting.set(false);
    }
  }

  async copyShortUrl(qr: SavedQrCode): Promise<void> {
    if (!this.isBrowser || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(qr.shortUrl);
      this.copiedQrId.set(qr.id);
      setTimeout(() => {
        if (this.copiedQrId() === qr.id) {
          this.copiedQrId.set(null);
        }
      }, 2000);
    } catch {
      // Presse-papiers indisponible
    }
  }

  private buildSnapshotMeta(): SnapshotContextMeta {
    const selectedId = this.selectedAnalyticsQrId();
    const list = this.listState();
    const totalCount = list.kind === 'ready' ? list.page.totalItems : 0;

    if (selectedId !== 'all' && list.kind === 'ready') {
      const match = list.page.items.find((qr) => qr.id === selectedId);
      if (match) {
        return {
          id: match.id,
          badge: `/r/${match.shortCode}`,
          subtitle: `${match.label} · Lien court immuable /r/${match.shortCode} · Fuseau ${this.userTimeZone}`,
          reportTitle: match.label,
          trackingCode: match.shortCode,
        };
      }
    }

    const badge = totalCount > 0 ? `${totalCount} QR ACTIF${totalCount > 1 ? 'S' : ''}` : 'TEMPS RÉEL';
    return {
      id: 'all',
      badge,
      subtitle: `Vue globale en temps réel de vos QR codes · Fuseau ${this.userTimeZone}`,
      reportTitle: totalCount > 0 ? `Vue globale · ${totalCount} QR code${totalCount > 1 ? 's' : ''}` : 'Vue globale',
      trackingCode: 'MULTI-QR',
    };
  }

  private detectBrowserTimeZone(): string {
    if (!this.isBrowser) {
      return 'Europe/Paris';
    }
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris';
    } catch {
      return 'Europe/Paris';
    }
  }

  private formatAnalyticsError(error: unknown): string {
    if (error instanceof AnalyticsApiError) {
      switch (error.code) {
        case 'unauthorized':
          return 'Votre session a expiré. Veuillez vous reconnecter.';
        case 'qr_code_not_found':
          return 'Ce QR code n’existe plus ou n’est pas accessible.';
        case 'invalid_request':
          return 'Paramètres analytiques invalides.';
        case 'network':
          return 'Impossible de charger les statistiques pour le moment.';
        default: {
          const exhaustive: never = error.code;
          return `Erreur analytique inattendue (${String(exhaustive)}).`;
        }
      }
    }
    return 'Impossible de charger les statistiques pour le moment.';
  }

  private formatError(error: unknown): string {
    if (error instanceof QrCodeApiError) {
      switch (error.code) {
        case 'invalid_request':
          return 'Certains champs sont invalides. Vérifiez votre saisie.';
        case 'qr_code_not_found':
          return 'Ce QR code est introuvable ou a déjà été supprimé.';
        case 'unauthorized':
          return 'Votre session a expiré. Veuillez vous reconnecter.';
        case 'network':
          return 'Impossible de joindre le serveur pour le moment. Réessayez dans un instant.';
        default: {
          const exhaustive: never = error.code;
          return `Erreur inattendue (${String(exhaustive)}).`;
        }
      }
    }
    return 'Une erreur inattendue est survenue.';
  }

  private readNewAccountFlag(): boolean {
    const fromNavigation = this.router.currentNavigation()?.extras.state?.['newAccount'];
    if (typeof fromNavigation === 'boolean') {
      return fromNavigation;
    }
    const fromHistory: unknown = this.isBrowser ? history.state?.newAccount : undefined;
    return fromHistory === true;
  }
}
