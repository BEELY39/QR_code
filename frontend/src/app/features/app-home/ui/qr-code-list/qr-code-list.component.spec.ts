import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QrCodeListComponent } from './qr-code-list.component';
import { SavedQrCode, SavedQrCodePage } from '../../../../core/qr-codes/saved-qr-code.model';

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

describe('QrCodeListComponent', () => {
  let fixture: ComponentFixture<QrCodeListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QrCodeListComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(QrCodeListComponent);
  });

  it('affiche l’état vide et émet createClick au clic sur le bouton de création', () => {
    const emptyPage: SavedQrCodePage = { items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 };
    fixture.componentRef.setInput('page', emptyPage);
    fixture.detectChanges();

    const spy = vi.fn();
    fixture.componentInstance.createClick.subscribe(spy);
    (fixture.nativeElement.querySelector('[data-action="create-empty"]') as HTMLButtonElement).click();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('affiche les QR codes et relaie view, edit et delete', () => {
    const page: SavedQrCodePage = { items: [SAMPLE_QR], page: 0, size: 20, totalItems: 1, totalPages: 1 };
    fixture.componentRef.setInput('page', page);
    fixture.detectChanges();

    const editSpy = vi.fn();
    const deleteSpy = vi.fn();
    fixture.componentInstance.editClick.subscribe(editSpy);
    fixture.componentInstance.deleteClick.subscribe(deleteSpy);

    (fixture.nativeElement.querySelector('[data-action="edit"]') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('[data-action="delete"]') as HTMLButtonElement).click();

    expect(editSpy).toHaveBeenCalledWith(SAMPLE_QR);
    expect(deleteSpy).toHaveBeenCalledWith(SAMPLE_QR);
  });
});
