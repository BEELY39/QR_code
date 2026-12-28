import { Injectable, computed, inject, signal } from '@angular/core';
import { ColorPalette } from '../../../core/models/palette.model';
import {
  EmailConfig,
  EventConfig,
  GeneratorStatus,
  InputMode,
  LocationConfig,
  PhoneConfig,
  QrDesignOptions,
  QrPayload,
  SmsConfig,
  VCardConfig,
  WifiConfig,
} from '../../../core/models/live-qr.model';
import { formatWifiPayload } from '../../../core/utils/wifi-formatter';
import {
  formatEmailPayload,
  formatEventPayload,
  formatLocationPayload,
  formatPhonePayload,
  formatSmsPayload,
  formatVCardPayload,
} from '../../../core/utils/static-qr-formatters';
import { QrEngineService } from '../../../core/services/qr-engine.service';
import { DomExportService } from '../../../core/services/dom-export.service';
import { PrintPackService } from '../../../core/services/print-pack.service';
import { PrintPackContent, PrintPackFormat, PRINT_PACK_FORMATS } from '../../../core/models/print-pack.model';
import { QR_CENTRAL_LOGO_BASE64 } from '../../../core/constants/qr-logo.constant';
import { QrEngineOptions } from '../../../core/models/qr-engine.model';

const DEFAULT_WIFI: WifiConfig = {
  ssid: 'QRCraft-Guest',
  encryption: 'WPA2',
  password: 'password123',
  hidden: false,
};

const DEFAULT_VCARD: VCardConfig = {
  firstName: 'Camille',
  lastName: 'Laurent',
  phones: [{ type: 'CELL', number: '+33 6 12 34 56 78' }],
  company: 'Atelier QRCraft',
  jobTitle: 'Directrice artistique',
  address: '12 Rue de la République, 69002 Lyon',
  email: 'contact@atelier-exemple.fr',
  website: 'https://qrcode-craft.fr',
};

const DEFAULT_EMAIL: EmailConfig = {
  email: 'contact@monbistro.fr',
  subject: 'Demande de réservation',
  message: 'Bonjour, je souhaite réserver une table.',
};

const DEFAULT_SMS: SmsConfig = {
  phone: '+33 6 12 34 56 78',
  message: 'Bonjour, je souhaite plus d’informations.',
};

const DEFAULT_PHONE: PhoneConfig = {
  phone: '+33 6 12 34 56 78',
  label: 'Accueil',
};

const DEFAULT_LOCATION: LocationConfig = {
  latitude: '48.856614',
  longitude: '2.352222',
};

const DEFAULT_EVENT: EventConfig = {
  title: 'Soirée d’ouverture',
  location: 'Paris, France',
  startDate: '2027-06-15',
  endDate: '2027-06-15',
};

@Injectable({
  providedIn: 'root',
})
export class QrSimulatorService {
  private readonly qrEngine = inject(QrEngineService);
  private readonly domExport = inject(DomExportService);
  private readonly printPack = inject(PrintPackService);

  private readonly defaultPalettes: readonly ColorPalette[] = [
    {
      id: 'violet-pop',
      name: 'Violet Pop',
      gradientClass: 'from-primary via-primary-container to-secondary-container',
      dotColor: '#412ce7',
      cornerColor: '#7a3cf5',
      badgeBg: '#5b4dff',
      badgeText: '#ffffff',
      previewGradient: {
        start: '#412ce7',
        mid: '#7a3cf5',
        end: '#fe5b5b',
      },
    },
    {
      id: 'menthe-fraiche',
      name: 'Menthe Fraîche',
      gradientClass: 'from-tertiary via-tertiary-container to-tertiary-fixed',
      dotColor: '#005e56',
      cornerColor: '#00796f',
      badgeBg: '#00796f',
      badgeText: '#ffffff',
      previewGradient: {
        start: '#005e56',
        mid: '#00796f',
        end: '#63f9e8',
      },
    },
    {
      id: 'sunset-coral',
      name: 'Sunset Coral',
      gradientClass: 'from-secondary via-secondary-container to-secondary-fixed',
      dotColor: '#b4252d',
      cornerColor: '#fe5b5b',
      badgeBg: '#fe5b5b',
      badgeText: '#ffffff',
      previewGradient: {
        start: '#b4252d',
        mid: '#fe5b5b',
        end: '#ffb3af',
      },
    },
    {
      id: 'cyan-electrique',
      name: 'Cyan Électrique',
      gradientClass: 'from-on-primary-fixed-variant via-tertiary-container to-tertiary-fixed',
      dotColor: '#00201d',
      cornerColor: '#3edccc',
      badgeBg: '#00201d',
      badgeText: '#63f9e8',
      previewGradient: {
        start: '#110068',
        mid: '#005049',
        end: '#63f9e8',
      },
    },
  ];

  readonly palettes = signal<readonly ColorPalette[]>(this.defaultPalettes);
  readonly mode = signal<InputMode>('url');
  readonly rawValue = signal<string>('https://instagram.com/monbistro');
  readonly selectedPaletteId = signal<string>('violet-pop');
  readonly bottomText = signal<string>('REJOIGNEZ LA COMMUNAUTÉ ✨');
  readonly status = signal<GeneratorStatus>({ kind: 'idle' });

  readonly wifiConfig = signal<WifiConfig | null>(null);
  readonly vcardConfig = signal<VCardConfig | null>(null);
  readonly emailConfig = signal<EmailConfig | null>(null);
  readonly smsConfig = signal<SmsConfig | null>(null);
  readonly phoneConfig = signal<PhoneConfig | null>(null);
  readonly locationConfig = signal<LocationConfig | null>(null);
  readonly eventConfig = signal<EventConfig | null>(null);

  readonly design = signal<QrDesignOptions>({
    dotsStyle: 'rounded',
    dotsColor: { kind: 'single', color: '#000000' },
    cornersColor: '#000000',
    backgroundColor: '#ffffff',
    customLogoBase64: null,
    frame: {
      style: 'simple-bottom',
      text: 'SCAN ME',
      font: 'Roboto',
      frameColor: '#000000',
      textColor: '#ffffff',
    },
  });

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  // Alias rétrocompatible pour les bindings existants
  readonly url = computed<string>(() => this.rawValue());

  readonly selectedPalette = computed<ColorPalette>(() => {
    const currentId = this.selectedPaletteId();
    return this.palettes().find((p) => p.id === currentId) ?? this.palettes()[0];
  });

  readonly payload = computed<QrPayload>(() => {
    const currentMode = this.mode();
    const raw = this.rawValue().trim();

    switch (currentMode) {
      case 'url': {
        const fallbackUrl = 'https://instagram.com/monbistro';
        const effectiveRaw = raw.length > 0 ? raw : fallbackUrl;
        const targetUrl = effectiveRaw.match(/^https?:\/\//i)
          ? effectiveRaw
          : `https://${effectiveRaw}`;
        return { kind: 'url', rawUrl: effectiveRaw, targetUrl };
      }
      case 'text': {
        const fallbackText = 'QRCraft VIP Wi-Fi';
        const effectiveText = raw.length > 0 ? raw : fallbackText;
        return { kind: 'text', content: effectiveText };
      }
      case 'wifi': {
        const conf = this.wifiConfig() ?? DEFAULT_WIFI;
        return { kind: 'wifi', config: conf, rawString: formatWifiPayload(conf) };
      }
      case 'vcard': {
        const conf = this.vcardConfig() ?? DEFAULT_VCARD;
        return { kind: 'vcard', config: conf, rawString: formatVCardPayload(conf) };
      }
      case 'email': {
        const conf = this.emailConfig() ?? DEFAULT_EMAIL;
        return { kind: 'email', config: conf, rawString: formatEmailPayload(conf) };
      }
      case 'sms': {
        const conf = this.smsConfig() ?? DEFAULT_SMS;
        return { kind: 'sms', config: conf, rawString: formatSmsPayload(conf) };
      }
      case 'phone': {
        const conf = this.phoneConfig() ?? DEFAULT_PHONE;
        return { kind: 'phone', config: conf, rawString: formatPhonePayload(conf) };
      }
      case 'location': {
        const conf = this.locationConfig() ?? DEFAULT_LOCATION;
        return { kind: 'location', config: conf, rawString: formatLocationPayload(conf) };
      }
      case 'event': {
        const conf = this.eventConfig() ?? DEFAULT_EVENT;
        return { kind: 'event', config: conf, rawString: formatEventPayload(conf) };
      }
      default: {
        const _exhaustiveCheck: never = currentMode;
        throw new Error(`Mode non supporté: ${String(_exhaustiveCheck)}`);
      }
    }
  });

  readonly displayUrl = computed<string>(() => {
    const p = this.payload();
    switch (p.kind) {
      case 'url':
        return p.targetUrl.replace(/^https?:\/\//i, '');
      case 'text':
        return p.content;
      case 'wifi':
        return `Wi-Fi: ${p.config.ssid}`;
      case 'vcard': {
        const fullName = [p.config.firstName.trim(), p.config.lastName.trim()]
          .filter((part) => part.length > 0)
          .join(' ');
        return fullName || p.config.company.trim() || 'Fiche contact vCard';
      }
      case 'email':
        return p.config.email.trim() || 'Nouvel e-mail';
      case 'sms':
        return `SMS: ${p.config.phone.trim() || 'Message'}`;
      case 'phone':
        return p.config.label.trim()
          ? `${p.config.label.trim()} · ${p.config.phone.trim()}`
          : p.config.phone.trim() || 'Appel téléphonique';
      case 'location':
        return p.rawString.replace(/^geo:/, 'GPS: ');
      case 'event':
        return p.config.title.trim() || 'Événement';
      default: {
        const _exhaustiveCheck: never = p;
        throw new Error(`Payload non supporté: ${JSON.stringify(_exhaustiveCheck)}`);
      }
    }
  });

  readonly isGenerating = computed<boolean>(() => this.status().kind === 'generating');

  readonly qrSvgMarkup = computed<string>(() => {
    const s = this.status();
    switch (s.kind) {
      case 'ready':
        return s.svgMarkup;
      case 'idle':
      case 'generating':
      case 'error':
        return '';
      default: {
        const _exhaustiveCheck: never = s;
        throw new Error(`Statut non supporté: ${JSON.stringify(_exhaustiveCheck)}`);
      }
    }
  });

  constructor() {
    this.scheduleRegeneration(0);
  }

  setMode(newMode: InputMode): void {
    if (this.mode() === newMode) return;
    this.mode.set(newMode);
    if (newMode === 'text' && this.rawValue().startsWith('https://')) {
      this.rawValue.set('Wi-Fi VIP: Palace_Meurice | Clé: Palace2026!');
    } else if (newMode === 'url' && !this.rawValue().includes('.')) {
      this.rawValue.set('https://instagram.com/monbistro');
    }
    this.scheduleRegeneration(0);
  }

  setValue(newValue: string): void {
    this.rawValue.set(newValue);
    this.scheduleRegeneration(150);
  }

  setUrl(newUrl: string): void {
    this.setValue(newUrl);
  }

  selectPalette(paletteId: string): void {
    this.selectedPaletteId.set(paletteId);
    const palette = this.selectedPalette();
    this.design.update((d) => ({
      ...d,
      dotsColor: {
        kind: 'gradient',
        gradient: {
          type: 'linear',
          rotation: 45,
          colorStops: [
            { offset: 0, color: palette.previewGradient.start },
            { offset: 1, color: palette.previewGradient.end },
          ],
        },
      },
      cornersColor: palette.previewGradient.start,
    }));
    this.scheduleRegeneration(0);
  }

  setBottomText(newText: string): void {
    this.bottomText.set(newText);
    this.design.update((d) => ({
      ...d,
      frame: { ...d.frame, text: newText },
    }));
  }

  setWifiConfig(config: WifiConfig): void {
    this.wifiConfig.set(config);
    if (this.mode() !== 'wifi') {
      this.mode.set('wifi');
    }
    this.scheduleRegeneration(150);
  }

  setVCardConfig(config: VCardConfig): void {
    this.vcardConfig.set(config);
    if (this.mode() !== 'vcard') {
      this.mode.set('vcard');
    }
    this.scheduleRegeneration(150);
  }

  setEmailConfig(config: EmailConfig): void {
    this.emailConfig.set(config);
    if (this.mode() !== 'email') {
      this.mode.set('email');
    }
    this.scheduleRegeneration(150);
  }

  setSmsConfig(config: SmsConfig): void {
    this.smsConfig.set(config);
    if (this.mode() !== 'sms') {
      this.mode.set('sms');
    }
    this.scheduleRegeneration(150);
  }

  setPhoneConfig(config: PhoneConfig): void {
    this.phoneConfig.set(config);
    if (this.mode() !== 'phone') {
      this.mode.set('phone');
    }
    this.scheduleRegeneration(150);
  }

  setLocationConfig(config: LocationConfig): void {
    this.locationConfig.set(config);
    if (this.mode() !== 'location') {
      this.mode.set('location');
    }
    this.scheduleRegeneration(150);
  }

  setEventConfig(config: EventConfig): void {
    this.eventConfig.set(config);
    if (this.mode() !== 'event') {
      this.mode.set('event');
    }
    this.scheduleRegeneration(150);
  }

  updateDesign(partialDesign: Partial<QrDesignOptions>): void {
    this.design.update((d) => {
      const updatedFrame = partialDesign.frame ? { ...d.frame, ...partialDesign.frame } : d.frame;
      return {
        ...d,
        ...partialDesign,
        frame: updatedFrame,
      };
    });
    if (partialDesign.frame?.text !== undefined) {
      this.bottomText.set(partialDesign.frame.text);
    }
    this.scheduleRegeneration(150);
  }

  async regenerateQr(): Promise<void> {
    this.status.set({ kind: 'generating' });

    try {
      const dataToEncode = this.encodePayload(this.payload());
      const options = this.buildQrOptions(dataToEncode, false);
      const svgMarkup = await this.qrEngine.getSvgString(options);
      this.status.set({ kind: 'ready', svgMarkup });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur de génération SVG';
      this.status.set({ kind: 'error', errorMessage });
    }
  }

  async downloadSvg(): Promise<void> {
    const p = this.payload();
    const dataToEncode = this.encodePayload(p);
    const filename = this.exportFilenameFor(p);
    const d = this.design();

    if (d.frame.style !== 'none' && typeof document !== 'undefined') {
      const framedEl = document.getElementById('live-qr-framed-container');
      if (framedEl) {
        const result = await this.domExport.captureToSvg(framedEl, `${filename}-framed.svg`);
        this.domExport.saveAndRelease(result);
        return;
      }
    }

    const options = this.buildQrOptions(dataToEncode, true);
    await this.qrEngine.download(options, filename, 'svg');
  }

  async downloadPng(): Promise<void> {
    const p = this.payload();
    const dataToEncode = this.encodePayload(p);
    const filename = this.exportFilenameFor(p);
    const d = this.design();

    if (d.frame.style !== 'none' && typeof document !== 'undefined') {
      const framedEl = document.getElementById('live-qr-framed-container');
      if (framedEl) {
        const result = await this.domExport.captureToPng(framedEl, 3, `${filename}-framed.png`);
        this.domExport.saveAndRelease(result);
        return;
      }
    }

    const options = this.buildQrOptions(dataToEncode, true);
    await this.qrEngine.download(options, filename, 'png');
  }

  /**
   * Textes imprimés sur le chevalet / l'affichette, déduits du mode courant.
   * Le mot de passe Wi-Fi n'est jamais écrit en toutes lettres sur l'imprimé.
   */
  buildPrintPackContent(withCredit: boolean): PrintPackContent {
    const p = this.payload();
    const credit = withCredit ? 'Créé avec QRCraft — qrcode-craft.fr' : null;
    const instruction = "Ouvrez l'appareil photo et visez le code";
    const defaultTitle = this.design().frame.text?.trim() || 'Scannez-moi';

    switch (p.kind) {
      case 'wifi':
        return {
          title: 'Wi-Fi gratuit',
          subtitle: `Réseau : ${p.config.ssid}`,
          instruction: `${instruction} — connexion automatique`,
          credit,
        };
      case 'url':
        return { title: defaultTitle, subtitle: this.displayUrl(), instruction, credit };
      case 'text':
        return { title: defaultTitle, subtitle: '', instruction, credit };
      case 'vcard':
        return {
          title: 'Enregistrer le contact',
          subtitle: this.displayUrl(),
          instruction: `${instruction} — ajout direct au répertoire`,
          credit,
        };
      case 'email':
        return {
          title: 'Écrivez-nous par e-mail',
          subtitle: this.displayUrl(),
          instruction,
          credit,
        };
      case 'sms':
        return {
          title: 'Envoyez un SMS',
          subtitle: this.displayUrl(),
          instruction,
          credit,
        };
      case 'phone':
        return {
          title: 'Appelez-nous',
          subtitle: this.displayUrl(),
          instruction,
          credit,
        };
      case 'location':
        return {
          title: 'Nous trouver',
          subtitle: this.displayUrl(),
          instruction: `${instruction} — ouvrir l’itinéraire GPS`,
          credit,
        };
      case 'event':
        return {
          title: p.config.title.trim() || 'Événement',
          subtitle: p.config.location.trim(),
          instruction: `${instruction} — ajouter à votre agenda`,
          credit,
        };
      default: {
        const exhaustive: never = p;
        throw new Error(`Payload non supporté : ${JSON.stringify(exhaustive)}`);
      }
    }
  }

  /**
   * Génère et télécharge un imprimé prêt à poser (chevalet, affichette, étiquettes).
   */
  async downloadPrintPack(format: PrintPackFormat, withCredit = true): Promise<void> {
    const dataToEncode = this.encodePayload(this.payload());

    const options: QrEngineOptions = {
      ...this.buildQrOptions(dataToEncode, true),
      width: 1200,
      height: 1200,
      margin: 120,
    };

    const pngDataUrl = await this.qrEngine.getPngDataUrl(options);
    if (!pngDataUrl) {
      this.status.set({ kind: 'error', errorMessage: "Impossible de préparer le QR code pour l'impression" });
      return;
    }

    const content = this.buildPrintPackContent(withCredit);
    const blob = await this.printPack.generate(format, pngDataUrl, content);
    if (!blob) {
      return;
    }

    const option = PRINT_PACK_FORMATS.find((f) => f.value === format);
    this.domExport.saveAndRelease({
      blob,
      dataUrl: '',
      filename: `${option?.filename ?? 'qrcraft-impression'}.pdf`,
      revocationCallback: () => {},
    });
  }

  private encodePayload(p: QrPayload): string {
    switch (p.kind) {
      case 'url':
        return p.targetUrl;
      case 'text':
        return p.content;
      case 'wifi':
      case 'vcard':
      case 'email':
      case 'sms':
      case 'phone':
      case 'location':
      case 'event':
        return p.rawString;
      default: {
        const exhaustive: never = p;
        throw new Error(`Payload non supporté : ${JSON.stringify(exhaustive)}`);
      }
    }
  }

  private exportFilenameFor(p: QrPayload): string {
    switch (p.kind) {
      case 'url':
        return 'qrcraft-live-url';
      case 'text':
        return 'qrcraft-live-text';
      case 'wifi':
        return 'qrcraft-live-wifi';
      case 'vcard':
        return 'qrcraft-live-vcard';
      case 'email':
        return 'qrcraft-live-email';
      case 'sms':
        return 'qrcraft-live-sms';
      case 'phone':
        return 'qrcraft-live-phone';
      case 'location':
        return 'qrcraft-live-location';
      case 'event':
        return 'qrcraft-live-event';
      default: {
        const exhaustive: never = p;
        throw new Error(`Payload non supporté : ${JSON.stringify(exhaustive)}`);
      }
    }
  }

  private buildQrOptions(dataToEncode: string, isDownload = false): QrEngineOptions {
    const d = this.design();
    const dotsColorOpt =
      d.dotsColor.kind === 'single'
        ? { color: d.dotsColor.color }
        : {
            gradient: {
              ...d.dotsColor.gradient,
              colorStops: d.dotsColor.gradient.colorStops.map((s) => ({ ...s })),
            },
          };

    return {
      width: isDownload ? 600 : 280,
      height: isDownload ? 600 : 280,
      data: dataToEncode,
      margin: isDownload ? 60 : 8,
      image: d.customLogoBase64 || QR_CENTRAL_LOGO_BASE64,
      qrOptions: {
        typeNumber: 0,
        errorCorrectionLevel: 'H',
      },
      imageOptions: {
        hideBackgroundDots: true,
        imageSize: 0.28,
        margin: isDownload ? 6 : 4,
      },
      dotsOptions: {
        type: d.dotsStyle,
        ...dotsColorOpt,
      },
      cornersSquareOptions: {
        type: 'extra-rounded',
        color: d.cornersColor,
      },
      cornersDotOptions: {
        type: 'dot',
        color: d.cornersColor,
      },
      backgroundOptions: {
        color: d.backgroundColor,
      },
    };
  }

  private scheduleRegeneration(delayMs: number): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (delayMs > 0) {
      this.debounceTimer = setTimeout(() => {
        void this.regenerateQr();
      }, delayMs);
    } else {
      void this.regenerateQr();
    }
  }
}
