import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { GoogleSigninButtonDirective, SocialAuthService, SocialUser } from '@abacritt/angularx-social-login';
import { filter, map } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { AuthError } from '../../../core/auth/auth-error';
import { AuthErrorCode } from '../../../core/auth/auth.model';
import { GOOGLE_CLIENT_ID } from '../../../core/auth/google-client-id.token';
import { TERMS_VERSION } from '../../../core/constants/terms-of-use.constant';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { OrganicWaveComponent } from '../../../shared/ui/organic-wave/organic-wave.component';

export type LoginMode = 'signin' | 'signup';

/**
 * État Clickwrap d'acceptation des CGU — union discriminée exhaustive (zéro combinaison booléenne incohérente).
 */
export type TermsConsentState =
  | { readonly kind: 'not-required' }
  | { readonly kind: 'pending' }
  | { readonly kind: 'accepted'; readonly version: string };

/** Destination par défaut après connexion. */
const APP_HOME = '/app';

const ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  invalid_request: 'La connexion Google a échoué. Réessayez.',
  invalid_google_token: 'La connexion Google a échoué. Réessayez.',
  email_not_verified: 'Votre adresse Google n’est pas vérifiée.',
  terms_not_accepted:
    'Ce compte n’existe pas encore : veuillez accepter les conditions d’utilisation pour créer votre compte.',
  google_unavailable: 'Connexion impossible pour le moment. Réessayez dans un instant.',
  network: 'Connexion impossible pour le moment. Réessayez dans un instant.',
};

/**
 * Écran `/connexion` · `/inscription` (smart) : bouton Google officiel + Clickwrap CGU opposable
 * à la création de compte. Le module Google n'est sollicité que dans le navigateur, après le
 * premier rendu (principe V).
 */
@Component({
  selector: 'app-login-page',
  imports: [RouterLink, GoogleSigninButtonDirective, IconComponent, OrganicWaveComponent],
  templateUrl: './login-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  readonly termsVersion: string = TERMS_VERSION;
  readonly mode = signal<LoginMode>(this.route.snapshot.data['mode'] === 'signup' ? 'signup' : 'signin');
  readonly googleConfigured: boolean = inject(GOOGLE_CLIENT_ID).trim().length > 0;
  readonly errorMessage = signal<string | null>(null);
  readonly busy = signal<boolean>(false);
  readonly isSignup = computed<boolean>(() => this.mode() === 'signup');

  readonly termsConsent = signal<TermsConsentState>(
    this.mode() === 'signup' ? { kind: 'pending' } : { kind: 'not-required' }
  );

  readonly requiresTermsCheckbox = computed<boolean>(() => {
    const state = this.termsConsent();
    switch (state.kind) {
      case 'not-required':
        return false;
      case 'pending':
      case 'accepted':
        return true;
      default: {
        const exhaustive: never = state;
        return exhaustive;
      }
    }
  });

  readonly isTermsAccepted = computed<boolean>(() => {
    const state = this.termsConsent();
    switch (state.kind) {
      case 'accepted':
        return true;
      case 'not-required':
      case 'pending':
        return false;
      default: {
        const exhaustive: never = state;
        return exhaustive;
      }
    }
  });

  readonly canProceedWithGoogle = computed<boolean>(() => {
    const state = this.termsConsent();
    switch (state.kind) {
      case 'not-required':
      case 'accepted':
        return true;
      case 'pending':
        return false;
      default: {
        const exhaustive: never = state;
        return exhaustive;
      }
    }
  });

  constructor() {
    if (this.googleConfigured) {
      afterNextRender(() => this.listenToGoogle());
    }
  }

  toggleTermsConsent(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.termsConsent.set({ kind: 'accepted', version: TERMS_VERSION });
      this.errorMessage.set(null);
    } else {
      this.termsConsent.set({ kind: 'pending' });
    }
  }

  private listenToGoogle(): void {
    this.injector
      .get(SocialAuthService)
      .authState.pipe(
        map((user: SocialUser | null) => user?.idToken),
        filter((idToken): idToken is string => typeof idToken === 'string' && idToken.length > 0),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((idToken) => void this.completeLogin(idToken));
  }

  private acceptedTermsVersion(): string | undefined {
    const state = this.termsConsent();
    switch (state.kind) {
      case 'accepted':
        return state.version;
      case 'not-required':
      case 'pending':
        return undefined;
      default: {
        const exhaustive: never = state;
        return exhaustive;
      }
    }
  }

  private async completeLogin(idToken: string): Promise<void> {
    if (!this.canProceedWithGoogle()) {
      this.errorMessage.set('Veuillez accepter les conditions d’utilisation avant de créer votre compte.');
      return;
    }
    this.errorMessage.set(null);
    this.busy.set(true);
    try {
      const { newAccount } = await this.auth.loginWithGoogle(idToken, this.acceptedTermsVersion());
      await this.router.navigateByUrl(this.returnUrl(), { state: { newAccount } });
    } catch (error) {
      const code: AuthErrorCode = error instanceof AuthError ? error.code : 'network';
      if (code === 'terms_not_accepted') {
        this.termsConsent.set({ kind: 'pending' });
      }
      this.errorMessage.set(ERROR_MESSAGES[code]);
    } finally {
      this.busy.set(false);
    }
  }

  /** Seules les pages de l'espace connecté sont acceptées : pas de redirection ouverte. */
  private returnUrl(): string {
    const retour = this.route.snapshot.queryParamMap.get('retour');
    const isAppPath = retour !== null && (retour === APP_HOME || retour.startsWith(`${APP_HOME}/`));
    return isAppPath ? retour : APP_HOME;
  }
}
