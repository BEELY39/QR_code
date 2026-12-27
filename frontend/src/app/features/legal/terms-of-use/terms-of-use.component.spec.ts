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

  it('affiche le titre, la version des CGU et toutes les sections du sommaire', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent).toContain("Conditions d'utilisation");
    expect(text()).toContain(TERMS_VERSION);

    const sectionIds = fixture.componentInstance['sections'].map((s) => s.id);
    expect(sectionIds.length).toBeGreaterThanOrEqual(6);
    for (const id of sectionIds) {
      expect(el.querySelector(`#${id}`)).toBeTruthy();
    }
  });

  it('intègre l’en-tête et le pied de page du site', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-site-header')).toBeTruthy();
    expect(el.querySelector('app-footer')).toBeTruthy();
  });

  it('présente clairement les 4 paliers (50 000 € pro, 100 000 € YouTubeurs/créateurs et lien qrcode-craft.fr)', () => {
    const content = text();
    expect(content).toContain('50 000 €');
    expect(content).toContain('100 000 €');
    expect(content).toContain('https://qrcode-craft.fr');
    expect(content).toContain('dn.services.web@gmail.com');
    expect(content).toContain('Gratuit sous conditions');
    expect(content).toContain('sponsoring');
  });

  it('inclut les clauses impératives du droit français et européen (30 jours, 40 € B2B, Data Act, CPI)', () => {
    const content = text();
    expect(content).toContain('30 jours');
    expect(content).toContain('40 €');
    expect(content).toContain('Data Act');
    expect(content).toContain('L. 335-2');
    expect(content).toContain('1190');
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
