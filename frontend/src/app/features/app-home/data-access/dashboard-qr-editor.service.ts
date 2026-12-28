import { Injectable, computed, inject, signal } from '@angular/core';

import { ColorPalette } from '../../../core/models/palette.model';
import {
  GeneratorStatus,
  InputMode,
  QrDesignOptions,
  TrackedInputMode,
  WifiConfig,
  isTrackedInputMode,
} from '../../../core/models/live-qr.model';
import { QrEngineOptions } from '../../../core/models/qr-engine.model';
import { PrintPackContent, PrintPackFormat, PRINT_PACK_FORMATS } from '../../../core/models/print-pack.model';
import { QR_CENTRAL_LOGO_BASE64 } from '../../../core/constants/qr-logo.constant';
import { formatWifiPayload } from '../../../core/utils/wifi-formatter';
import { QrEngineService } from '../../../core/services/qr-engine.service';
import { DomExportService } from '../../../core/services/dom-export.service';
import { PrintPackService } from '../../../core/services/print-pack.service';
import { SaveQrCodeInput, SavedQrCode, SavedQrPayload } from '../../../core/qr-codes/saved-qr-code.model';

const DEFAULT_PALETTES: readonly ColorPalette[] = [
  {
    id: 'violet-pop',
    name: 'Violet Pop',
    gradientClass: 'from-primary via-primary-container to-secondary-container',
    dotColor: '#412ce7',
    cornerColor: '#7a3cf5',
    badgeBg: '#5b4dff',
    badgeText: '#ffffff',
    previewGradient: { start: '#412ce7', mid: '#7a3cf5', end: '#fe5b5b' },
  },
  {
    id: 'menthe-fraiche',
    name: 'Menthe Fraîche',
    gradientClass: 'from-tertiary via-tertiary-container to-tertiary-fixed',
    dotColor: '#005e56',
    cornerColor: '#00796f',
    badgeBg: '#00796f',
    badgeText: '#ffffff',
    previewGradient: { start: '#005e56', mid: '#00796f', end: '#63f9e8' },
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    gradientClass: 'from-secondary via-secondary-container to-secondary-fixed',
    dotColor: '#b4252d',
    cornerColor: '#fe5b5b',
    badgeBg: '#fe5b5b',
    badgeText: '#ffffff',
    previewGradient: { start: '#b4252d', mid: '#fe5b5b', end: '#ffb3af' },
  },
  {
    id: 'cyan-electrique',
    name: 'Cyan Électrique',
    gradientClass: 'from-on-primary-fixed-variant via-tertiary-container to-tertiary-fixed',
    dotColor: '#00201d',
    cornerColor: '#3edccc',
    badgeBg: '#00201d',
    badgeText: '#63f9e8',
    previewGradient: { start: '#110068', mid: '#005049', end: '#63f9e8' },
  },
];

const DEFAULT_DESIGN: QrDesignOptions = {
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
};

const DEFAULT_WIFI: WifiConfig = {
  ssid: 'QRCraft-Guest',
  encryption: 'WPA2',
  password: '',
  hidden: false,
};

const MAX_LOGO_BASE64_LENGTH = 350_000;

/**
 * Service d'état du Studio embarqué dans `/app` (isolé de `QrSimulatorService` sur `/`).
 * Reconstruit le QR code 100 % côté navigateur à partir des inputs sauvegardés (FR-004).
 */
@Injectable({
  providedIn: 'root',
})
export class DashboardQrEditorService {
  private readonly qrEngine = inject(QrEngineService);
  private readonly domExport = inject(DomExportService);
  private readonly printPack = inject(PrintPackService);

  readonly palettes = signal<readonly ColorPalette[]>(DEFAULT_PALETTES);
  readonly editingId = signal<string | null>(null);
  readonly shortCode = signal<string | null>(null);
  readonly shortUrl = signal<string | null>(null);
  readonly label = signal<string>('');
  readonly mode = signal<TrackedInputMode>('url');
  readonly rawValue = signal<string>('https://qrcode-craft.fr');
  readonly wifiConfig = signal<WifiConfig | null>(DEFAULT_WIFI);
  readonly selectedPaletteId = signal<string>('violet-pop');
  readonly bottomText = signal<string>('SCAN ME');
  readonly design = signal<QrDesignOptions>(DEFAULT_DESIGN);
  readonly status = signal<GeneratorStatus>({ kind: 'idle' });

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  readonly selectedPalette = computed<ColorPalette>(() => {
    const id = this.selectedPaletteId();
    return this.palettes().find((p) => p.id === id) ?? this.palettes()[0];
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
        const exhaustive: never = s;
        throw new Error(`Statut non supporté : ${JSON.stringify(exhaustive)}`);
      }
    }
  });

  /**
   * Donnée réellement encodée dans le motif visuel du QR code (FR-004) :
   * - Si enregistré et type URL/Texte : lien court immuable `/r/<clé>` (le QR imprimé ne change jamais).
   * - Si type Wi-Fi : chaîne Wi-Fi standard directement scannable par un téléphone.
   * - Si en cours de création : aperçu direct de la valeur saisie.
   */
  readonly encodedData = computed<string>(() => {
    const currentMode = this.mode();
    const savedShortUrl = this.shortUrl();

    switch (currentMode) {
      case 'wifi':
        return formatWifiPayload(this.wifiConfig() ?? DEFAULT_WIFI);
      case 'url': {
        if (savedShortUrl) {
          return savedShortUrl;
        }
        const normalized = this.normalizeUrl(this.rawValue());
        return normalized.length > 0 ? normalized : 'https://qrcode-craft.fr';
      }
      case 'text': {
        if (savedShortUrl) {
          return savedShortUrl;
        }
        const text = this.rawValue().trim();
        return text.length > 0 ? text : 'QRCraft';
      }
      default: {
        const exhaustive: never = currentMode;
        throw new Error(`Mode non supporté : ${String(exhaustive)}`);
      }
    }
  });

  readonly displayUrl = computed<string>(() => {
    const savedShortUrl = this.shortUrl();
    const currentMode = this.mode();
    if (savedShortUrl && currentMode !== 'wifi') {
      return savedShortUrl.replace(/^https?:\/\//i, '');
    }
    switch (currentMode) {
      case 'url':
        return this.normalizeUrl(this.rawValue()).replace(/^https?:\/\//i, '') || 'qrcode-craft.fr';
      case 'text':
        return this.rawValue().trim() || 'Texte libre';
      case 'wifi':
        return `Wi-Fi: ${(this.wifiConfig() ?? DEFAULT_WIFI).ssid}`;
      default: {
        const exhaustive: never = currentMode;
        throw new Error(`Mode non supporté : ${String(exhaustive)}`);
      }
    }
  });

  loadNew(): void {
    this.editingId.set(null);
    this.shortCode.set(null);
    this.shortUrl.set(null);
    this.label.set('');
    this.mode.set('url');
    this.rawValue.set('https://qrcode-craft.fr');
    this.wifiConfig.set({ ...DEFAULT_WIFI });
    this.selectedPaletteId.set('violet-pop');
    this.bottomText.set(DEFAULT_DESIGN.frame.text);
    this.design.set({ ...DEFAULT_DESIGN, frame: { ...DEFAULT_DESIGN.frame } });
    this.scheduleRegeneration(0);
  }

  loadExisting(qr: SavedQrCode): void {
    this.editingId.set(qr.id);
    this.shortCode.set(qr.shortCode);
    this.shortUrl.set(qr.shortUrl);
    this.label.set(qr.label);
    this.mode.set(qr.kind);
    this.selectedPaletteId.set(qr.design.paletteId);
    this.bottomText.set(qr.design.frame.text);
    this.design.set({
      dotsStyle: qr.design.dotsStyle,
      dotsColor: qr.design.dotsColor,
      cornersColor: qr.design.cornersColor,
      backgroundColor: qr.design.backgroundColor,
      customLogoBase64: qr.design.customLogoBase64,
      frame: { ...qr.design.frame },
    });

    switch (qr.payload.kind) {
      case 'url':
        this.rawValue.set(qr.payload.url);
        this.wifiConfig.set({ ...DEFAULT_WIFI });
        break;
      case 'text':
        this.rawValue.set(qr.payload.content);
        this.wifiConfig.set({ ...DEFAULT_WIFI });
        break;
      case 'wifi':
        this.rawValue.set('');
        this.wifiConfig.set({
          ssid: qr.payload.ssid,
          encryption: qr.payload.encryption,
          password: qr.payload.password,
          hidden: qr.payload.hidden,
        });
        break;
      default: {
        const exhaustive: never = qr.payload;
        throw new Error(`Payload non supporté : ${JSON.stringify(exhaustive)}`);
      }
    }
    this.scheduleRegeneration(0);
  }

  setLabel(value: string): void {
    this.label.set(value);
  }

  setMode(newMode: InputMode): void {
    if (!isTrackedInputMode(newMode) || this.mode() === newMode) return;
    this.mode.set(newMode);
    if (newMode === 'wifi' && !this.wifiConfig()) {
      this.wifiConfig.set({ ...DEFAULT_WIFI });
    }
    this.scheduleRegeneration(0);
  }

  setValue(value: string): void {
    this.rawValue.set(value);
    this.scheduleRegeneration(150);
  }

  setWifiConfig(config: WifiConfig): void {
    this.wifiConfig.set(config);
    if (this.mode() !== 'wifi') {
      this.mode.set('wifi');
    }
    this.scheduleRegeneration(150);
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
    this.design.update((d) => ({ ...d, frame: { ...d.frame, text: newText } }));
  }

  updateDesign(partial: Partial<QrDesignOptions>): void {
    this.design.update((d) => ({
      ...d,
      ...partial,
      frame: partial.frame ? { ...d.frame, ...partial.frame } : d.frame,
    }));
    if (partial.frame?.text !== undefined) {
      this.bottomText.set(partial.frame.text);
    }
    this.scheduleRegeneration(150);
  }

  /** Valide les champs avant envoi à l'API ; retourne un message français clair ou `null` si valide. */
  validate(): string | null {
    const trimmedLabel = this.label().trim();
    if (trimmedLabel.length === 0) {
      return 'Veuillez donner un nom (libellé) à votre QR code.';
    }
    if (trimmedLabel.length > 120) {
      return 'Le libellé ne peut pas dépasser 120 caractères.';
    }

    const logo = this.design().customLogoBase64;
    if (logo && logo.length > MAX_LOGO_BASE64_LENGTH) {
      return 'Le logo sélectionné est trop lourd pour être sauvegardé (maximum ~250 Ko).';
    }

    const currentMode = this.mode();
    switch (currentMode) {
      case 'url': {
        const raw = this.rawValue().trim();
        if (raw.length === 0) {
          return 'Veuillez saisir une URL de destination.';
        }
        const normalized = this.normalizeUrl(raw);
        if (!/^https?:\/\/[^/\s]+\S*$/i.test(normalized)) {
          return 'Veuillez saisir une URL valide commençant par http:// ou https://.';
        }
        return null;
      }
      case 'text': {
        const content = this.rawValue().trim();
        if (content.length === 0) {
          return 'Veuillez saisir un texte.';
        }
        if (content.length > 2000) {
          return 'Le texte ne peut pas dépasser 2 000 caractères.';
        }
        return null;
      }
      case 'wifi': {
        const wifi = this.wifiConfig();
        if (!wifi || wifi.ssid.trim().length === 0) {
          return 'Veuillez saisir le nom du réseau Wi-Fi (SSID).';
        }
        return null;
      }
      default: {
        const exhaustive: never = currentMode;
        throw new Error(`Mode non supporté : ${String(exhaustive)}`);
      }
    }
  }

  toSaveInput(): SaveQrCodeInput {
    const currentMode = this.mode();
    const d = this.design();
    const payload: SavedQrPayload = this.buildPayload(currentMode);

    return {
      label: this.label().trim(),
      kind: currentMode,
      payload,
      design: {
        paletteId: this.selectedPaletteId(),
        dotsStyle: d.dotsStyle,
        dotsColor: d.dotsColor,
        cornersColor: d.cornersColor,
        backgroundColor: d.backgroundColor,
        customLogoBase64: d.customLogoBase64,
        frame: { ...d.frame },
      },
    };
  }

  async regenerateQr(): Promise<void> {
    this.status.set({ kind: 'generating' });
    try {
      const svgMarkup = await this.qrEngine.getSvgString(this.buildQrOptions(this.encodedData(), false));
      this.status.set({ kind: 'ready', svgMarkup });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur de génération SVG';
      this.status.set({ kind: 'error', errorMessage });
    }
  }

  async downloadSvg(): Promise<void> {
    const filename = this.exportFilename();
    if (this.design().frame.style !== 'none' && typeof document !== 'undefined') {
      const framedEl = document.getElementById('live-qr-framed-container');
      if (framedEl) {
        const result = await this.domExport.captureToSvg(framedEl, `${filename}-framed.svg`);
        this.domExport.saveAndRelease(result);
        return;
      }
    }
    await this.qrEngine.download(this.buildQrOptions(this.encodedData(), true), filename, 'svg');
  }

  async downloadPng(): Promise<void> {
    const filename = this.exportFilename();
    if (this.design().frame.style !== 'none' && typeof document !== 'undefined') {
      const framedEl = document.getElementById('live-qr-framed-container');
      if (framedEl) {
        const result = await this.domExport.captureToPng(framedEl, 3, `${filename}-framed.png`);
        this.domExport.saveAndRelease(result);
        return;
      }
    }
    await this.qrEngine.download(this.buildQrOptions(this.encodedData(), true), filename, 'png');
  }

  async downloadPrintPack(format: PrintPackFormat, withCredit = true): Promise<void> {
    const options: QrEngineOptions = {
      ...this.buildQrOptions(this.encodedData(), true),
      width: 1200,
      height: 1200,
      margin: 120,
    };
    const pngDataUrl = await this.qrEngine.getPngDataUrl(options);
    if (!pngDataUrl) {
      return;
    }
    const content: PrintPackContent = {
      title: this.label().trim() || this.design().frame.text.trim() || 'Scannez-moi',
      subtitle: this.displayUrl(),
      instruction: "Ouvrez l'appareil photo et visez le code",
      credit: withCredit ? 'Créé avec QRCraft — qrcode-craft.fr' : null,
    };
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

  private buildPayload(currentMode: TrackedInputMode): SavedQrPayload {
    switch (currentMode) {
      case 'url':
        return { kind: 'url', url: this.normalizeUrl(this.rawValue()) };
      case 'text':
        return { kind: 'text', content: this.rawValue().trim() };
      case 'wifi': {
        const wifi = this.wifiConfig() ?? DEFAULT_WIFI;
        return {
          kind: 'wifi',
          ssid: wifi.ssid.trim(),
          encryption: wifi.encryption,
          password: wifi.encryption === 'nopass' ? '' : (wifi.password ?? ''),
          hidden: wifi.hidden,
        };
      }
      default: {
        const exhaustive: never = currentMode;
        throw new Error(`Mode non supporté : ${String(exhaustive)}`);
      }
    }
  }

  private normalizeUrl(raw: string): string {
    const trimmed = raw.trim();
    if (trimmed.length === 0) return '';
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      return trimmed;
    }
    return `https://${trimmed}`;
  }

  private exportFilename(): string {
    const slug = (this.shortCode() ?? this.label().trim())
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return slug ? `qrcraft-${slug}` : 'qrcraft-qr';
  }

  private buildQrOptions(dataToEncode: string, isDownload: boolean): QrEngineOptions {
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
      qrOptions: { typeNumber: 0, errorCorrectionLevel: 'H' },
      imageOptions: { hideBackgroundDots: true, imageSize: 0.28, margin: isDownload ? 6 : 4 },
      dotsOptions: { type: d.dotsStyle, ...dotsColorOpt },
      cornersSquareOptions: { type: 'extra-rounded', color: d.cornersColor },
      cornersDotOptions: { type: 'dot', color: d.cornersColor },
      backgroundOptions: { color: d.backgroundColor },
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
