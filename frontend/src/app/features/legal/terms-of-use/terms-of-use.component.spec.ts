import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { TermsOfUseComponent } from './terms-of-use.component';
import { SeoService } from '../../../core/services/seo.service';
import { TERMS_VERSION } from '../../../core/constants/terms-of-use.constant';

describe('TermsOfUseComponent', () => {
  let fixture: ComponentFixture<TermsOfUseComponent>;
  let updatePageSeo: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    updatePageSeo = vi.fn();

    await TestBed.configureTestingModule({
      imports: [TermsOfUseComponent],
      providers: [
        provideRouter([]),
        { provide: SeoService, useValue: { updatePageSeo } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TermsOfUseComponent);
    fixture.detectChanges();
  });

  const text = (): string => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('affiche le titre, la version 2026-12-28 des CGU et toutes les sections du sommaire', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent).toContain("Conditions d'utilisation");
    expect(TERMS_VERSION).toBe('2026-12-28');
    expect(text()).toContain('2026-12-28');

    const sectionIds = fixture.componentInstance['sections'].map((s) => s.id);
    expect(sectionIds.length).toBeGreaterThanOrEqual(7);
    for (const id of sectionIds) {
      expect(el.querySelector(`#${id}`)).toBeTruthy();
    }
  });

  it('intègre l’en-tête et le pied de page du site', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-site-header')).toBeTruthy();
    expect(el.querySelector('app-footer')).toBeTruthy();
  });

  it('indexe les seuils sur le budget de campagne (50 000 € HT) et le sponsoring (100 000 € HT) avec forfait fixe 500 € HT', () => {
    const content = text();
    expect(content).toContain('50 000 € HT');
    expect(content).toContain('100 000 € HT');
    expect(content).toContain('500 € HT');
    expect(content).toContain('budget');
    expect(content).toContain('sponsoring');
    expect(content).toContain('https://qrcode-craft.fr');
    expect(content).toContain('dn.services.web@gmail.com');
    expect(content).toContain('Gratuit sous conditions');
    expect(content).not.toContain('de chiffre d’affaires annuel global');
    expect(content).not.toContain("de chiffre d'affaires annuel global");
  });

  it('inclut les clauses impératives (art. 1163 prix déterminé, Loi Influenceurs, ISO/IEC 18004, 25 000 scans/mois, 30 jours, 40 €, Data Act)', () => {
    const content = text();
    expect(content).toContain('1163');
    expect(content).toContain('1190');
    expect(content).toContain('ISO/IEC 18004');
    expect(content).toContain('25 000 scans');
    expect(content).toContain('1 000 € HT');
    expect(content).toContain('30 jours');
    expect(content).toContain('40 €');
    expect(content).toContain('Data Act');
    expect(content).toContain('L. 335-2');
  });

  it('configure le SEO canonique vers /conditions-utilisation/', () => {
    expect(updatePageSeo).toHaveBeenCalledWith(
      expect.objectContaining({
        canonicalUrl: 'https://qrcode-craft.fr/conditions-utilisation/',
      })
    );
  });

  it('permet de copier le lien d’attribution en un clic', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const button: HTMLButtonElement | null = fixture.nativeElement.querySelector('#copy-attribution-btn');
    expect(button).toBeTruthy();
    button!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('https://qrcode-craft.fr'));
    expect(button!.textContent).toContain('Copié');
  });
});
