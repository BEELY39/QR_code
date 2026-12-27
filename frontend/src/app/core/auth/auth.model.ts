/** Utilisateur connecté, tel que renvoyé par `GET /api/me` (contracts/auth-api.md). */
export interface AppUser {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly pictureUrl: string | null;
  readonly termsVersion?: string | null;
  readonly termsAcceptedAt?: string | null;
}

/** Réponse de `POST /api/auth/google`. */
export interface LoginResponse {
  readonly user: AppUser;
  readonly newAccount: boolean;
}

/** `unknown` tant que la session n'a pas été vérifiée dans le navigateur. */
export type AuthStatus = 'unknown' | 'anonymous' | 'authenticated';

/** Codes d'erreur de l'API, plus `network` quand l'API ne répond pas. */
export type AuthErrorCode =
  | 'invalid_request'
  | 'invalid_google_token'
  | 'email_not_verified'
  | 'terms_not_accepted'
  | 'google_unavailable'
  | 'network';
