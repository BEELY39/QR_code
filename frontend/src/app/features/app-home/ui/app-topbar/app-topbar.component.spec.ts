import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppTopbarComponent } from './app-topbar.component';
import { AppUser } from '../../../../core/auth/auth.model';
import { TopbarQrOption } from '../../models/dashboard-analytics.model';

const USER: AppUser = {
  id: 'u1',
  email: 'camille@example.com',
  displayName: 'Camille',
  pictureUrl: null,
};

const OPTIONS: readonly TopbarQrOption[] = [
  { id: 'qr-1', label: 'Menu terrasse', shortCode: 'k7M9pX2a' },
  { id: 'qr-2', label: 'Affiche Lyon', shortCode: 'abC123XY' },
];

describe('AppTopbarComponent', () => {
  let fixture: ComponentFixture<AppTopbarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppTopbarComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(AppTopbarComponent);
    fixture.componentRef.setInput('user', USER);
    fixture.componentRef.setInput('activeTab', 'analytics');
    fixture.componentRef.setInput('qrOptions', OPTIONS);
    fixture.componentRef.setInput('selectedQrId', 'all');
    fixture.detectChanges();
  });

  it('affiche la navigation principale, le sélecteur de QR et l’initiale utilisateur', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Suivi & analytique');
    expect(el.textContent).toContain('Créer un QR code');
    expect(el.textContent).toContain('C');
    const select = el.querySelector<HTMLSelectElement>('#topbar-qr-switcher');
    expect(select?.options.length).toBe(3); // Tous + 2 QR
  });

  it('émet tabChange, qrSelect et logoutClick sur interaction', () => {
    const tabs: string[] = [];
    const selected: string[] = [];
    let loggedOut = false;

    fixture.componentInstance.tabChange.subscribe((t) => tabs.push(t));
    fixture.componentInstance.qrSelect.subscribe((id) => selected.push(id));
    fixture.componentInstance.logoutClick.subscribe(() => (loggedOut = true));

    const studioBtn = fixture.nativeElement.querySelector('[data-tab="studio"]') as HTMLButtonElement;
    studioBtn.click();

    const select = fixture.nativeElement.querySelector('#topbar-qr-switcher') as HTMLSelectElement;
    select.value = 'qr-1';
    select.dispatchEvent(new Event('change'));

    const logoutBtn = fixture.nativeElement.querySelector('#app-logout-button') as HTMLButtonElement;
    logoutBtn.click();

    expect(tabs).toEqual(['studio']);
    expect(selected).toEqual(['qr-1']);
    expect(loggedOut).toBe(true);
  });
});
