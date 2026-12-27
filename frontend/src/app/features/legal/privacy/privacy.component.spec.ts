import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PrivacyComponent } from './privacy.component';

describe('PrivacyComponent', () => {
  let fixture: ComponentFixture<PrivacyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrivacyComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PrivacyComponent);
    fixture.detectChanges();
  });

  it('distingue le générateur statique sans compte de l’espace connecté Google et du cookie technique', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('qrcraft_session');
    expect(text).toContain('Google');
    expect(text).toContain('OVH');
    expect(text).not.toMatch(/Aucun compte n.est requis/i);
    expect(text).not.toMatch(/ne d.tenant aucune donn.e personnelle/i);
  });

  it('affiche la mention RGPD sans IP et l’attribution DB-IP requise', () => {
    const el: HTMLElement = fixture.nativeElement;
    const geoipBlock = el.querySelector('#privacy-geoip');
    expect(geoipBlock?.textContent).toContain('DB-IP');
    expect(geoipBlock?.textContent).toContain('ni stockée, ni journalisée');
  });
});
