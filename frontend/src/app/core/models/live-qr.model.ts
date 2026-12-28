import { ColorPalette } from './palette.model';

/** Modes enregistrables et suivis dans l'espace connecté `/app` (QR codes dynamiques). */
export type TrackedInputMode = 'url' | 'text' | 'wifi';

/** Modes statiques exclusivement générés dans le navigateur (Studio public `/`, sans suivi). */
export type StaticOnlyInputMode = 'vcard' | 'email' | 'sms' | 'phone' | 'location' | 'event';

/** Mode de saisie sélectionnable dans le Studio (9 types, sans Facebook). */
export type InputMode = TrackedInputMode | StaticOnlyInputMode;

/** Type guard vérifiant qu'un mode est supporté par le suivi dynamique `/app`. */
export function isTrackedInputMode(mode: InputMode): mode is TrackedInputMode {
  return mode === 'url' || mode === 'text' || mode === 'wifi';
}

/** Type de chiffrement Wi-Fi supporté */
export type WifiEncryption = 'WPA2' | 'WPA' | 'WEP' | 'nopass';

/** Configuration de connexion Wi-Fi */
export interface WifiConfig {
  readonly ssid: string;
  readonly encryption: WifiEncryption;
  readonly password?: string;
  readonly hidden: boolean;
}

/** Type d'entrée téléphonique pour une vCard 3.0 */
export type VCardPhoneType = 'CELL' | 'HOME' | 'WORK' | 'FAX' | 'VOICE';

/** Ligne téléphonique dans une vCard */
export interface VCardPhoneEntry {
  readonly type: VCardPhoneType;
  readonly number: string;
}

/** Configuration de fiche contact vCard 3.0 */
export interface VCardConfig {
  readonly firstName: string;
  readonly lastName: string;
  readonly phones: readonly VCardPhoneEntry[];
  readonly company: string;
  readonly jobTitle: string;
  readonly address: string;
  readonly email: string;
  readonly website: string;
}

/** Configuration d'un QR code E-mail (`mailto:`) */
export interface EmailConfig {
  readonly email: string;
  readonly subject: string;
  readonly message: string;
}

/** Configuration d'un QR code SMS (`SMSTO:`) */
export interface SmsConfig {
  readonly phone: string;
  readonly message: string;
}

/** Configuration d'un QR code Téléphone (`tel:`) */
export interface PhoneConfig {
  readonly phone: string;
  readonly label: string;
}

/** Configuration d'un QR code Localisation GPS (`geo:`) */
export interface LocationConfig {
  readonly latitude: string;
  readonly longitude: string;
}

/** Configuration d'un QR code Événement iCalendar (`VEVENT`) */
export interface EventConfig {
  readonly title: string;
  readonly location: string;
  readonly startDate: string;
  readonly endDate: string;
}

/** Union discriminée modélisant la charge utile encodée dans le QR code (9 variantes exhaustives) */
export type QrPayload =
  | {
      readonly kind: 'url';
      readonly rawUrl: string;
      readonly targetUrl: string;
    }
  | {
      readonly kind: 'text';
      readonly content: string;
    }
  | {
      readonly kind: 'wifi';
      readonly config: WifiConfig;
      readonly rawString: string;
    }
  | {
      readonly kind: 'vcard';
      readonly config: VCardConfig;
      readonly rawString: string;
    }
  | {
      readonly kind: 'email';
      readonly config: EmailConfig;
      readonly rawString: string;
    }
  | {
      readonly kind: 'sms';
      readonly config: SmsConfig;
      readonly rawString: string;
    }
  | {
      readonly kind: 'phone';
      readonly config: PhoneConfig;
      readonly rawString: string;
    }
  | {
      readonly kind: 'location';
      readonly config: LocationConfig;
      readonly rawString: string;
    }
  | {
      readonly kind: 'event';
      readonly config: EventConfig;
      readonly rawString: string;
    };

/** Types de dégradé de couleur */
export type GradientType = 'linear' | 'radial';

/** Définition d'un dégradé vectoriel */
export interface QrGradientColor {
  readonly type: GradientType;
  readonly rotation?: number;
  readonly colorStops: readonly { readonly offset: number; readonly color: string }[];
}

/** Union discriminée pour la configuration d'une couleur (unicolore ou dégradé) */
export type QrColorConfig =
  | { readonly kind: 'single'; readonly color: string }
  | { readonly kind: 'gradient'; readonly gradient: QrGradientColor };

/** Styles de points (dots) pour le QR code */
export type DotStyleType = 'dots' | 'rounded' | 'classy' | 'classy-rounded' | 'square' | 'extra-rounded';

/** Styles de cadre extérieur */
export type FrameStyleType = 'none' | 'simple-bottom' | 'badge-bottom' | 'rounded-border';

/** Modèle générique pour les options de sélection visuelle (cartes interactives) */
export interface VisualOption<T> {
  readonly value: T;
  readonly label: string;
  readonly description?: string;
  readonly iconName?: string;
  readonly previewClass?: string;
}

/** Options de personnalisation du cadre */
export interface QrFrameOptions {
  readonly style: FrameStyleType;
  readonly text: string;
  readonly font: string;
  readonly frameColor: string;
  readonly textColor: string;
}

/** Configuration esthétique globale du QR code */
export interface QrDesignOptions {
  readonly dotsStyle: DotStyleType;
  readonly dotsColor: QrColorConfig;
  readonly cornersColor: string;
  readonly backgroundColor: string;
  readonly customLogoBase64: string | null;
  readonly frame: QrFrameOptions;
}

/** Union discriminée modélisant le cycle de vie asynchrone du rendu */
export type GeneratorStatus =
  | { readonly kind: 'idle' }
  | { readonly kind: 'generating' }
  | { readonly kind: 'ready'; readonly svgMarkup: string }
  | { readonly kind: 'error'; readonly errorMessage: string };

/** État global complet du simulateur en direct */
export interface LiveSimulatorState {
  readonly mode: InputMode;
  readonly payload: QrPayload;
  readonly selectedPalette: ColorPalette;
  readonly design: QrDesignOptions;
  readonly bottomText: string;
  readonly status: GeneratorStatus;
}
