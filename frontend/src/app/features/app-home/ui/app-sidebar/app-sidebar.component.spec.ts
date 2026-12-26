import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppSidebarComponent } from './app-sidebar.component';
import { AppUser } from '../../../../core/auth/auth.model';

const USER: AppUser = {
  id: 'u1',
  email: 'alice@example.com',
  displayName: 'Alice Martin',
  pictureUrl: null,
};

describe('AppSidebarComponent', () => {
  let fixture: ComponentFixture<AppSidebarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppSidebarComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(AppSidebarComponent);
    fixture.componentRef.setInput('user', USER);
    fixture.componentRef.setInput('activeSection', 'dashboard');
    fixture.detectChanges();
  });

  it('affiche le nom de l’utilisateur réel et son initiale sans photo', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Alice Martin');
    expect(text).toContain('A');
  });

  it('émet navigateClick lors du clic sur « Créer un QR code » et logoutClick au clic déconnexion', () => {
    const navSpy = vi.fn();
    const logoutSpy = vi.fn();
    fixture.componentInstance.navigateClick.subscribe(navSpy);
    fixture.componentInstance.logoutClick.subscribe(logoutSpy);

    (fixture.nativeElement.querySelector('[data-nav="create"]') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('#app-logout-button') as HTMLButtonElement).click();

    expect(navSpy).toHaveBeenCalledWith('create');
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });
});
