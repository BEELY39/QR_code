import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AnalyticsCurveCardComponent } from './analytics-curve-card.component';
import { STATIC_DASHBOARD_ANALYTICS_DEFAULT } from '../../models/dashboard-analytics.model';

describe('AnalyticsCurveCardComponent', () => {
  let fixture: ComponentFixture<AnalyticsCurveCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalyticsCurveCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AnalyticsCurveCardComponent);
    fixture.componentRef.setInput('snapshot', STATIC_DASHBOARD_ANALYTICS_DEFAULT);
    fixture.detectChanges();
  });

  it('affiche les 4 créneaux pastel et la courbe SVG interactive (12 points sur 24 h de 00 h à 22 h)', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Courbe des scans');
    expect(el.textContent).toContain('Nuit · 0h–6h');
    expect(el.textContent).toContain('Soirée · 18h–0h');
    expect(el.querySelectorAll('[data-testid="curve-point"]').length).toBe(12);
  });

  it('bascule entre Par heure (12 points) et Après publication (6 points) et change la période', () => {
    const el: HTMLElement = fixture.nativeElement;
    const velocityBtn = el.querySelector<HTMLButtonElement>('[data-mode="velocity"]')!;
    velocityBtn.click();
    fixture.detectChanges();

    expect(el.querySelectorAll('[data-testid="curve-point"]').length).toBe(6);

    const btn30j = el.querySelector<HTMLButtonElement>('[data-period="30j"]')!;
    btn30j.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.period()).toBe('30j');
  });

  it('affiche l’infobulle détaillée lorsqu’un point de la courbe est survolé et accorde scan au singulier', () => {
    const el: HTMLElement = fixture.nativeElement;
    const firstDot = el.querySelector<SVGCircleElement>('[data-testid="curve-point"]')!;
    firstDot.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();

    const tooltip = el.querySelector('#curve-tooltip');
    expect(tooltip).not.toBeNull();
    expect(tooltip?.textContent).toContain('00 h');
    expect(fixture.componentInstance.formatScans(1)).toBe('1 scan');
    expect(fixture.componentInstance.formatScans(2)).toBe('2 scans');
  });
});
