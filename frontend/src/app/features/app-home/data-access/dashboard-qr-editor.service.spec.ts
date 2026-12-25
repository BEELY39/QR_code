import { TestBed } from '@angular/core/testing';

import { QrEngineService } from '../../../core/services/qr-engine.service';
import { DomExportService } from '../../../core/services/dom-export.service';
import { PrintPackService } from '../../../core/services/print-pack.service';
import { SavedQrCode } from '../../../core/qr-codes/saved-qr-code.model';
import { DashboardQrEditorService } from './dashboard-qr-editor.service';

const SAVED_URL_QR: SavedQrCode = {
  id: '01941234-5678-7abc-8def-0123456789ab',
  shortCode: 'k7M9pX2a',
  shortUrl: 'https://qrcode-craft.fr/r/k7M9pX2a',
  label: 'Menu terrasse',
  kind: 'url',
  payload: { kind: 'url', url: 'https://monbistro.fr/menu' },
  design: {
    paletteId: 'menthe-fraiche',
    dotsStyle: 'dots',
    dotsColor: { kind: 'single', color: '#005e56' },
    cornersColor: '#00796f',
    backgroundColor: '#ffffff',
    customLogoBase64: null,
    frame: {
      style: 'badge-bottom',
      text: 'CARTE DU JOUR',
      font: 'Roboto',
      frameColor: '#005e56',
      textColor: '#ffffff',
    },
  },
  createdAt: '2026-12-19T03:00:00Z',
  updatedAt: '2026-12-19T03:00:00Z',
};

const SAVED_WIFI_QR: SavedQrCode = {
  ...SAVED_URL_QR,
  id: '01941234-5678-7abc-8def-0123456789ac',
  shortCode: 'W1f1Test',
  shortUrl: 'https://qrcode-craft.fr/r/W1f1Test',
  label: 'Wi-Fi salle',
  kind: 'wifi',
  payload: { kind: 'wifi', ssid: 'BistroGuest', encryption: 'WPA2', password: 'cafe', hidden: false },
};

describe('DashboardQrEditorService', () => {
  let service: DashboardQrEditorService;
  let generateSvgSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    generateSvgSpy = vi.fn().mockResolvedValue('<svg data-test="qr"></svg>');
    TestBed.configureTestingModule({
      providers: [
        DashboardQrEditorService,
        { provide: QrEngineService, useValue: { getSvgString: generateSvgSpy, download: vi.fn(), getPngDataUrl: vi.fn() } },
        { provide: DomExportService, useValue: { captureToSvg: vi.fn(), captureToPng: vi.fn(), saveAndRelease: vi.fn() } },
        { provide: PrintPackService, useValue: { generate: vi.fn() } },
      ],
    });
    service = TestBed.inject(DashboardQrEditorService);
  });

  it('initialise un nouvel éditeur vierge et valide le libellé obligatoire', () => {
    service.loadNew();

    expect(service.editingId()).toBeNull();
    expect(service.shortCode()).toBeNull();
    expect(service.validate()).not.toBeNull();

    service.setLabel('Flyer salon');
    service.setValue('https://qrcode-craft.fr');
    expect(service.validate()).toBeNull();

    const input = service.toSaveInput();
    expect(input.label).toBe('Flyer salon');
    expect(input.kind).toBe('url');
    expect(input.payload).toEqual({ kind: 'url', url: 'https://qrcode-craft.fr' });
  });

  it('charge un QR code URL enregistré et encode son lien court immuable dans le motif QR (FR-004)', async () => {
    service.loadExisting(SAVED_URL_QR);

    expect(service.editingId()).toBe(SAVED_URL_QR.id);
    expect(service.shortCode()).toBe('k7M9pX2a');
    expect(service.shortUrl()).toBe('https://qrcode-craft.fr/r/k7M9pX2a');
    expect(service.label()).toBe('Menu terrasse');
    expect(service.mode()).toBe('url');
    expect(service.rawValue()).toBe('https://monbistro.fr/menu');
    expect(service.design().dotsStyle).toBe('dots');
    expect(service.encodedData()).toBe('https://qrcode-craft.fr/r/k7M9pX2a');

    // Même si on modifie la destination ou le type vers texte, le motif reste sur le lien court immuable
    service.setMode('text');
    service.setValue('Nouveau texte');
    expect(service.encodedData()).toBe('https://qrcode-craft.fr/r/k7M9pX2a');
  });

  it('encode la chaîne Wi-Fi directe pour un QR code Wi-Fi enregistré afin de rester scannable nativement', () => {
    service.loadExisting(SAVED_WIFI_QR);

    expect(service.mode()).toBe('wifi');
    expect(service.shortCode()).toBe('W1f1Test');
    expect(service.encodedData()).toContain('WIFI:S:BistroGuest;T:WPA;P:cafe;;');
  });

  it('rejette les protocoles dangereux lors de la validation', () => {
    service.loadNew();
    service.setLabel('Lien interdit');
    service.setMode('url');
    service.setValue('javascript:alert(1)');

    expect(service.validate()).not.toBeNull();
  });
});
