import { DotStyleType, QrColorConfig, QrFrameOptions, TrackedInputMode, WifiEncryption } from '../models/live-qr.model';

/** Charge utile structurée stockée côté API (union discriminée, zéro `any`). */
export type SavedQrPayload =
  | {
      readonly kind: 'url';
      readonly url: string;
    }
  | {
      readonly kind: 'text';
      readonly content: string;
    }
  | {
      readonly kind: 'wifi';
      readonly ssid: string;
      readonly encryption: WifiEncryption;
      readonly password: string;
      readonly hidden: boolean;
    };

/** Réglages complets du studio sauvegardés en base (reconstruits dans le navigateur). */
export interface SavedQrDesign {
  readonly paletteId: string;
  readonly dotsStyle: DotStyleType;
  readonly dotsColor: QrColorConfig;
  readonly cornersColor: string;
  readonly backgroundColor: string;
  readonly customLogoBase64: string | null;
  readonly frame: QrFrameOptions;
}

/** Représentation d'un QR code enregistré retournée par `/api/qr-codes`. */
export interface SavedQrCode {
  readonly id: string;
  readonly shortCode: string;
  readonly shortUrl: string;
  readonly label: string;
  readonly kind: TrackedInputMode;
  readonly payload: SavedQrPayload;
  readonly design: SavedQrDesign;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Corps envoyé à `POST /api/qr-codes` et `PUT /api/qr-codes/{id}`. */
export interface SaveQrCodeInput {
  readonly label: string;
  readonly kind: TrackedInputMode;
  readonly payload: SavedQrPayload;
  readonly design: SavedQrDesign;
}

/** Page paginée retournée par `GET /api/qr-codes`. */
export interface SavedQrCodePage {
  readonly items: readonly SavedQrCode[];
  readonly page: number;
  readonly size: number;
  readonly totalItems: number;
  readonly totalPages: number;
}

/** Codes d'erreur stables retournés par l'API ou le réseau. */
export type QrCodeApiErrorCode = 'invalid_request' | 'qr_code_not_found' | 'unauthorized' | 'network';

/** Erreur typée levée par {@link QrCodesApiService}. */
export class QrCodeApiError extends Error {
  constructor(readonly code: QrCodeApiErrorCode) {
    super(code);
    this.name = 'QrCodeApiError';
  }
}

/** Union discriminée des états de vue du tableau de bord `/app`. */
export type DashboardViewState =
  | { readonly kind: 'list' }
  | { readonly kind: 'create' }
  | { readonly kind: 'detail'; readonly qr: SavedQrCode }
  | { readonly kind: 'edit'; readonly qr: SavedQrCode };

/** Union discriminée du statut de chargement de la liste. */
export type QrListLoadState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly page: SavedQrCodePage }
  | { readonly kind: 'error'; readonly message: string };
