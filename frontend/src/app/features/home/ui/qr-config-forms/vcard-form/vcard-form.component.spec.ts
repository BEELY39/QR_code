import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VcardFormComponent } from './vcard-form.component';
import { VCardConfig } from '../../../../../core/models/live-qr.model';

describe('VcardFormComponent (Catégorie 2 - Formulaire multi-téléphones)', () => {
  let fixture: ComponentFixture<VcardFormComponent>;
  let component: VcardFormComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VcardFormComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(VcardFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('crée le composant avec une ligne de téléphone Mobile par défaut', () => {
    expect(component).toBeTruthy();
    expect(component.phonesArray.length).toBe(1);
    expect(component.phonesArray.at(0).get('type')?.value).toBe('CELL');
  });

  it('ajoute et supprime dynamiquement des lignes de téléphone tout en gardant au moins 1 ligne', () => {
    const addBtn: HTMLButtonElement | null = fixture.nativeElement.querySelector('#vcard-add-phone-btn');
    expect(addBtn).toBeTruthy();
    addBtn!.click();
    fixture.detectChanges();
    expect(component.phonesArray.length).toBe(2);

    component.removePhone(1);
    fixture.detectChanges();
    expect(component.phonesArray.length).toBe(1);

    // Impossible de supprimer la dernière ligne restante
    component.removePhone(0);
    expect(component.phonesArray.length).toBe(1);
  });

  it('émet une VCardConfig complète après saisie', () => {
    vi.useFakeTimers();
    const emitted: VCardConfig[] = [];
    component.configChange.subscribe((cfg) => emitted.push(cfg));

    component.vcardForm.patchValue({
      firstName: 'Claire',
      lastName: 'Martin',
      company: 'Atelier Lyon',
      email: 'claire@atelier.fr',
    });
    component.phonesArray.at(0).patchValue({ type: 'WORK', number: '+33600000001' });

    vi.advanceTimersByTime(300);
    expect(emitted.length).toBeGreaterThan(0);
    const last = emitted.at(-1)!;
    expect(last.firstName).toBe('Claire');
    expect(last.lastName).toBe('Martin');
    expect(last.company).toBe('Atelier Lyon');
    expect(last.phones).toEqual([{ type: 'WORK', number: '+33600000001' }]);
    vi.useRealTimers();
  });
});
