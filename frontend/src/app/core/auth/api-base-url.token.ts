import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/**
 * Résout la racine de l'API QRCraft :
 * - En production : toujours `environment.apiBaseUrl` (`https://api.qrcode-craft.fr`).
 * - En développement : conserve `http://localhost:8081` sur le poste, et bascule automatiquement
 *   sur `http://<ip-locale>:8081` lorsque le front-end est consulté depuis un mobile sur le Wi-Fi.
 */
export function resolveApiBaseUrl(
  configuredUrl: string,
  production: boolean,
  browserHostname: string | null
): string {
  if (
    !production &&
    browserHostname !== null &&
    browserHostname.length > 0 &&
    browserHostname !== 'localhost' &&
    browserHostname !== '127.0.0.1' &&
    configuredUrl.includes('://localhost:')
  ) {
    return configuredUrl.replace('://localhost:', `://${browserHostname}:`);
  }
  return configuredUrl;
}

/** Racine de l'API QRCraft (`http://localhost:8081` en dev, `https://api.qrcode-craft.fr` en prod). */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () =>
    resolveApiBaseUrl(
      environment.apiBaseUrl,
      environment.production,
      typeof window !== 'undefined' ? window.location.hostname : null
    ),
});
