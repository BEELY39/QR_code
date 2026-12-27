import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Footer } from './footer.component';

describe('Footer', () => {
  let component: Footer;
  let fixture: ComponentFixture<Footer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([])]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Footer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should link to the legal notice page', () => {
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('#footer-legal-link');
    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe('/mentions-legales');
  });

  it('should link to the terms of use page', () => {
    const link: HTMLAnchorElement | null = fixture.nativeElement.querySelector('a[href="/conditions-utilisation"]');
    expect(link).toBeTruthy();
  });

  it('should contain no dead hash links ("#") or fake API promises', () => {
    const links: HTMLAnchorElement[] = Array.from(fixture.nativeElement.querySelectorAll('a'));
    for (const link of links) {
      expect(link.getAttribute('href')).not.toBe('#');
    }
    const textContent = fixture.nativeElement.textContent;
    expect(textContent).not.toContain('Documentation API');
    expect(textContent).not.toContain('Formules & Tarifs');
  });
});
