import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QrCodeDetailComponent } from './qr-code-detail.component';
import { SavedQrCode } from '../../../../core/qr-codes/saved-qr-code.model';

const SAMPLE_QR: SavedQrCode = {
  id: '01941234-5678-7abc-8def-0123456789ab',
  shortCode: 'k7M9pX2a',
  shortUrl: 'https://qrcode-craft.fr/r/k7M9pX2a',
  label: 'Menu terrasse',
  kind: 'url',
  payload: { kind: 'url', url: 'https://monbistro.fr/menu' },
  design: {
    paletteId: 'violet-pop',
    dotsStyle: 'rounded',
    dotsColor: { kind: 'single', color: '#412ce7' },
    cornersColor: '#412ce7',
    backgroundColor: '#ffffff',
    customLogoBase64: null,
    frame: {
      style: 'simple-bottom',
      text: 'SCAN ME',
      font: 'Roboto',
      frameColor: '#000000',
      textColor: '#ffffff',
    },
  },
  createdAt: '2026-12-19T03:00:00Z',
  updatedAt: '2026-12-19T03:00:00Z',
};

describe('QrCodeDetailComponent', () => {
  let fixture: ComponentFixture<QrCodeDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QrCodeDetailComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(QrCodeDetailComponent);
  });

  it('affiche le libellé, le lien court immuable et relaie editClick et backClick', () => {
    fixture.componentRef.setInput('qr', SAMPLE_QR);
    fixture.componentRef.setInput('svgMarkup', '<svg></svg>');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Menu terrasse');
    expect(fixture.nativeElement.textContent).toContain('https://qrcode-craft.fr/r/k7M9pX2a');

    const editSpy = vi.fn();
    const backSpy = vi.fn();
    fixture.componentInstance.editClick.subscribe(editSpy);
    fixture.componentInstance.backClick.subscribe(backSpy);

    (fixture.nativeElement.querySelector('[data-action="detail-edit"]') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('[data-action="detail-back"]') as HTMLButtonElement).click();

    expect(editSpy).toHaveBeenCalledTimes(1);
    expect(backSpy).toHaveBeenCalledTimes(1);
  });
});
