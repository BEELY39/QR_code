import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrganicWaveComponent } from './organic-wave.component';

describe('OrganicWaveComponent', () => {
  let fixture: ComponentFixture<OrganicWaveComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrganicWaveComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(OrganicWaveComponent);
  });

  it('rend la triple vague hero-to-light par défaut avec attribut aria-hidden', () => {
    fixture.detectChanges();
    const svg = fixture.nativeElement.querySelector('svg');
    expect(svg).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('path').length).toBe(3);
    expect(fixture.nativeElement.querySelector('[aria-hidden="true"]')).toBeTruthy();
  });

  it('rend la double vague light-to-footer', () => {
    fixture.componentRef.setInput('variant', 'light-to-footer');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('path').length).toBe(2);
  });

  it('rend le fond atmosphérique auth-backdrop avec ses 3 vagues', () => {
    fixture.componentRef.setInput('variant', 'auth-backdrop');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('path').length).toBe(3);
  });
});
