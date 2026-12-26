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
import { QrCodeListComponent } from './ui/qr-code-list/qr-code-list.component';
import { QrCodeDetailComponent } from './ui/qr-code-detail/qr-code-detail.component';
import { AppTopbarComponent } from './ui/app-topbar/app-topbar.component';
import { AnalyticsCurveCardComponent } from './ui/analytics-curve-card/analytics-curve-card.component';
import {
  AnalyticsInsightsRowComponent,
  ReportExportFormat,
} from './ui/analytics-insights-row/analytics-insights-row.component';
import {
  AppTopbarTab,
  DashboardAnalyticsSnapshot,
  STATIC_DASHBOARD_ANALYTICS_DEFAULT,
  TopbarQrOption,
} from './models/dashboard-analytics.model';

/**
 * Tableau de bord connecté `/app` (Smart component) — Design épuré orienté analytique
 * (barre supérieure sombre plein cadre, 4 KPI, courbe SVG interactive, appareils & rapport sponsor,
 * table CRUD réelle des QR codes enregistrés).
 *
 * Les métriques de suivi sont figées dans un premier temps (`STATIC_DASHBOARD_ANALYTICS_DEFAULT`).
 * Voir `docs/dashboard-dynamic-modules.md` pour la liste complète des modules à brancher
 * sur le futur `DashboardAnalyticsService`.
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

  readonly auth = inject(AuthService);
  readonly editor = inject(DashboardQrEditorService);

  /** Vrai juste après la création du compte (état transmis par la page de connexion). */
  readonly newAccount = signal<boolean>(this.readNewAccountFlag());

  /** Vue active du tableau de bord (union discriminée). */
  readonly viewState = signal<DashboardViewState>({ kind: 'list' });

  /** État de chargement de la liste paginée. */
  readonly listState = signal<QrListLoadState>({ kind: 'loading' });

  /** Identifiant du QR code focalisé dans l'analytique ('all' = vue globale). */
  readonly selectedAnalyticsQrId = signal<string>('all');

  /** Retour visuel lors d'un clic sur Exporter CSV / Télécharger PDF (aperçu figé). */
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

  /**
   * Instantané analytique affiché dans les 4 KPI, la courbe SVG et la rangée d'insights.
   * Figé par défaut ; adapte le libellé/code court si l'utilisateur sélectionne un de ses QR codes.
   */
  readonly activeAnalytics = computed<DashboardAnalyticsSnapshot>(() => {
    const selectedId = this.selectedAnalyticsQrId();
    const state = this.listState();
    if (selectedId === 'all' || state.kind !== 'ready') {
      const count = state.kind === 'ready' ? state.page.totalItems : 0;
      const badge = count > 0 ? `${count} QR ACTIF${count > 1 ? 'S' : ''}` : STATIC_DASHBOARD_ANALYTICS_DEFAULT.badge;
      return {
        ...STATIC_DASHBOARD_ANALYTICS_DEFAULT,
        badge,
      };
    }

    const match = state.page.items.find((qr) => qr.id === selectedId);
    if (!match) {
      return STATIC_DASHBOARD_ANALYTICS_DEFAULT;
    }

    return {
      ...STATIC_DASHBOARD_ANALYTICS_DEFAULT,
      id: match.id,
      badge: `/r/${match.shortCode}`,
      subtitle: `${match.label} · Lien court immuable /r/${match.shortCode} (aperçu statistique figé)`,
      sponsorReport: {
        ...STATIC_DASHBOARD_ANALYTICS_DEFAULT.sponsorReport,
        title: match.label,
        trackingCode: match.shortCode,
      },
    };
  });

  private currentPage = 0;

  constructor() {
    effect(() => {
      if (this.auth.user()) {
        void this.loadPage(0);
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
  }

  handleReportExport(format: ReportExportFormat): void {
    const label = format === 'pdf' ? 'Export PDF' : 'Export CSV';
    const code = this.activeAnalytics().sponsorReport.trackingCode;
    this.reportExportStatus.set(`${label} bientôt disponible dès l’activation du tracker (${code}).`);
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
