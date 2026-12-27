import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AnalyticsInsightsRowComponent } from './analytics-insights-row.component';
import { STATIC_DASHBOARD_ANALYTICS_DEFAULT } from '../../models/dashboard-analytics.model';

describe('AnalyticsInsightsRowComponent', () => {
  let fixture: ComponentFixture<AnalyticsInsightsRowComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalyticsInsightsRowComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AnalyticsInsightsRowComponent);
    fixture.componentRef.setInput('snapshot', STATIC_DASHBOARD_ANALYTICS_DEFAULT);
    fixture.detectChanges();
  });

  it('affiche la répartition appareils/OS, la recommandation et le rapport sponsor', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Appareils & recommandation');
    expect(el.textContent).toContain('iOS (iPhone)');
    expect(el.textContent).toContain('48 %');
    expect(el.textContent).toContain('Rapport sponsor prêt à envoyer');
    expect(el.textContent).toContain('RGPD · Sans IP');
  });

  it('émet exportClick au clic sur Exporter CSV et Télécharger PDF', () => {
    const formats: string[] = [];
    fixture.componentInstance.exportClick.subscribe((f) => formats.push(f));

    (fixture.nativeElement.querySelector('#btn-export-csv') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('#btn-export-pdf') as HTMLButtonElement).click();

    expect(formats).toEqual(['csv', 'pdf']);
  });
});
