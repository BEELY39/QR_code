import { ChangeDetectionStrategy, Component, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { QrCodesApiService } from '../../core/qr-codes/qr-codes-api.service';
import {
  DashboardViewState,
  QrCodeApiError,
  QrListLoadState,
  SavedQrCode,
} from '../../core/qr-codes/saved-qr-code.model';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { SimulatorSectionComponent } from '../home/ui/simulator-section/simulator-section.component';
import { DashboardQrEditorService } from './data-access/dashboard-qr-editor.service';
import { QrCodeListComponent } from './ui/qr-code-list/qr-code-list.component';
import { QrCodeDetailComponent } from './ui/qr-code-detail/qr-code-detail.component';

/**
 * Tableau de bord connecté `/app` (Smart component) :
 * orchestre la liste paginée, la création / modification via le Studio embarqué
 * (`SimulatorSectionComponent`) et la suppression confirmée des QR codes de l'utilisateur.
 */
@Component({
  selector: 'app-app-home',
  imports: [RouterLink, IconComponent, SimulatorSectionComponent, QrCodeListComponent, QrCodeDetailComponent],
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

  private currentPage = 0;

  constructor() {
    effect(() => {
      if (this.auth.user()) {
        void this.loadPage(0);
      }
    });
  }

  /** Initiale affichée quand Google ne fournit pas de photo. */
  initial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || '?';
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
