import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HourlyDistributionCardComponent } from './hourly-distribution-card.component';

describe('HourlyDistributionCardComponent', () => {
  let fixture: ComponentFixture<HourlyDistributionCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HourlyDistributionCardComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(HourlyDistributionCardComponent);
    fixture.detectChanges();
  });

  it('affiche les 4 moments de la journée et 9 barres horaires sur la période 7j par défaut', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Nuit');
    expect(text).toContain('Matin');
    expect(text).toContain('Après-midi');
    expect(text).toContain('Soirée');
    expect(fixture.nativeElement.querySelectorAll('[data-testid="hourly-bar"]').length).toBe(9);
  });

  it('bascule la période sur 30 jours puis Tout et met à jour les valeurs affichées', () => {
    const btn30j = fixture.nativeElement.querySelector('[data-period="30j"]') as HTMLButtonElement;
    btn30j.click();
    fixture.detectChanges();
    expect(btn30j.getAttribute('aria-selected')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('6940');

    const btnAll = fixture.nativeElement.querySelector('[data-period="all"]') as HTMLButtonElement;
    btnAll.click();
    fixture.detectChanges();
    expect(btnAll.getAttribute('aria-selected')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('16800');
  });
});
