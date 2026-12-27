import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';

import { AppHomeComponent } from './app-home.component';
import { AuthService } from '../../core/auth/auth.service';
import { AppUser } from '../../core/auth/auth.model';
import { QrCodesApiService } from '../../core/qr-codes/qr-codes-api.service';
import { SavedQrCode, SavedQrCodePage } from '../../core/qr-codes/saved-qr-code.model';
import { QrEngineService } from '../../core/services/qr-engine.service';

const USER: AppUser = { id: 'u1', email: 'a@example.com', displayName: 'Alice', pictureUrl: null };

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

const EMPTY_PAGE: SavedQrCodePage = { items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 };
const ONE_ITEM_PAGE: SavedQrCodePage = { items: [SAMPLE_QR], page: 0, size: 20, totalItems: 1, totalPages: 1 };

describe('AppHomeComponent', () => {
  let fixture: ComponentFixture<AppHomeComponent>;
  let logout: ReturnType<typeof vi.fn>;
  let apiMock: {
    list: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  async function setup(user: AppUser | null, initialPage: SavedQrCodePage = EMPTY_PAGE) {
    logout = vi.fn().mockResolvedValue(undefined);
    apiMock = {
      list: vi.fn().mockResolvedValue(initialPage),
      get: vi.fn().mockResolvedValue(SAMPLE_QR),
      create: vi.fn().mockResolvedValue(SAMPLE_QR),
      update: vi.fn().mockResolvedValue({ ...SAMPLE_QR, label: 'Menu modifié' }),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    await TestBed.configureTestingModule({
      imports: [AppHomeComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: signal(user), logout } },
        { provide: QrCodesApiService, useValue: apiMock },
        { provide: QrEngineService, useValue: { getSvgString: vi.fn().mockResolvedValue('<svg></svg>'), download: vi.fn(), getPngDataUrl: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AppHomeComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('salue l’utilisateur connecté et affiche son initiale sans photo', async () => {
    await setup(USER);
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('h1')?.textContent).toContain('Bonjour, Alice');
    expect(host.textContent).toContain('A');
  });

  it('n’affiche le message de bienvenue qu’après une création de compte', async () => {
    await setup(USER);
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();

    fixture.componentInstance.newAccount.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('Bienvenue');
  });

  it('indique le chargement tant que l’utilisateur n’est pas connu', async () => {
    await setup(null);
    expect(fixture.nativeElement.textContent).toContain('Chargement de votre espace');
  });

  it('déconnecte l’utilisateur au clic sur « Se déconnecter »', async () => {
    await setup(USER);
    (fixture.nativeElement.querySelector('#app-logout-button') as HTMLButtonElement).click();
    expect(logout).toHaveBeenCalled();
  });

  it('affiche le bouton « Créer un QR code » et ouvre le studio embarqué pour enregistrer un QR code (US1)', async () => {
    await setup(USER, EMPTY_PAGE);
    const createBtn = fixture.nativeElement.querySelector('#dashboard-create-qr-btn') as HTMLButtonElement;
    expect(createBtn).not.toBeNull();
    createBtn.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-simulator-section')).not.toBeNull();

    const labelInput = fixture.nativeElement.querySelector('#qr-label-input') as HTMLInputElement;
    labelInput.value = 'Menu terrasse';
    labelInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    apiMock.list.mockResolvedValueOnce(ONE_ITEM_PAGE);
    (fixture.nativeElement.querySelector('#qr-save-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(apiMock.create).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('Menu terrasse');
    expect(fixture.nativeElement.textContent).toContain('k7M9pX2a');
  });

  it('affiche la liste des QR codes enregistrés et ouvre le détail puis l’édition (US2 + US3)', async () => {
    await setup(USER, ONE_ITEM_PAGE);
    expect(fixture.nativeElement.textContent).toContain('Menu terrasse');
    expect(fixture.nativeElement.textContent).toContain('k7M9pX2a');

    // Ouvrir l'édition
    (fixture.nativeElement.querySelector('[data-action="edit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-simulator-section')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('https://qrcode-craft.fr/r/k7M9pX2a');

    apiMock.list.mockResolvedValueOnce({
      ...ONE_ITEM_PAGE,
      items: [{ ...SAMPLE_QR, label: 'Menu modifié' }],
    });
    (fixture.nativeElement.querySelector('#qr-save-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(apiMock.update).toHaveBeenCalledWith(SAMPLE_QR.id, expect.any(Object));
  });

  it('demande une confirmation explicite avant suppression et permet d’annuler ou confirmer (US4)', async () => {
    await setup(USER, ONE_ITEM_PAGE);

    (fixture.nativeElement.querySelector('[data-action="delete"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#delete-confirm-dialog')).not.toBeNull();

    // Annulation : aucun appel delete
    (fixture.nativeElement.querySelector('#delete-cancel-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(apiMock.delete).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#delete-confirm-dialog')).toBeNull();

    // Confirmation : appel delete puis rafraîchissement
    (fixture.nativeElement.querySelector('[data-action="delete"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    apiMock.list.mockResolvedValueOnce(EMPTY_PAGE);
    (fixture.nativeElement.querySelector('#delete-confirm-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(apiMock.delete).toHaveBeenCalledWith(SAMPLE_QR.id);
  });
});
