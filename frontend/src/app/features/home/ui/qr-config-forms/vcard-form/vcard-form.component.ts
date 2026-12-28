import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { VCardConfig, VCardPhoneEntry, VCardPhoneType, VisualOption } from '../../../../../core/models/live-qr.model';

type PhoneFormGroup = FormGroup<{
  type: FormControl<VCardPhoneType>;
  number: FormControl<string>;
}>;

@Component({
  selector: 'app-vcard-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './vcard-form.component.html',
  styleUrl: './vcard-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcardFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly initialConfig = input<VCardConfig | null>(null);
  readonly configChange = output<VCardConfig>();

  readonly phoneTypeOptions: readonly VisualOption<VCardPhoneType>[] = [
    { value: 'CELL', label: 'Mobile' },
    { value: 'HOME', label: 'Domicile' },
    { value: 'WORK', label: 'Pro' },
    { value: 'FAX', label: 'Fax' },
    { value: 'VOICE', label: 'Autre' },
  ];

  readonly vcardForm = this.fb.group({
    firstName: this.fb.nonNullable.control(''),
    lastName: this.fb.nonNullable.control(''),
    phones: this.fb.array<PhoneFormGroup>([this.createPhoneGroup('CELL', '')]),
    company: this.fb.nonNullable.control(''),
    jobTitle: this.fb.nonNullable.control(''),
    address: this.fb.nonNullable.control(''),
    email: this.fb.nonNullable.control(''),
    website: this.fb.nonNullable.control(''),
  });

  get phonesArray(): FormArray<PhoneFormGroup> {
    return this.vcardForm.controls.phones;
  }

  ngOnInit(): void {
    const initial = this.initialConfig();
    if (initial) {
      this.vcardForm.patchValue(
        {
          firstName: initial.firstName,
          lastName: initial.lastName,
          company: initial.company,
          jobTitle: initial.jobTitle,
          address: initial.address,
          email: initial.email,
          website: initial.website,
        },
        { emitEvent: false }
      );
      if (initial.phones.length > 0) {
        this.phonesArray.clear({ emitEvent: false });
        for (const p of initial.phones) {
          this.phonesArray.push(this.createPhoneGroup(p.type, p.number), { emitEvent: false });
        }
      }
    }

    this.vcardForm.valueChanges
      .pipe(
        debounceTime(250),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.emitSnapshot());
  }

  addPhone(): void {
    this.phonesArray.push(this.createPhoneGroup('WORK', ''));
  }

  removePhone(index: number): void {
    if (this.phonesArray.length <= 1) {
      return;
    }
    this.phonesArray.removeAt(index);
  }

  private createPhoneGroup(type: VCardPhoneType, number: string): PhoneFormGroup {
    return this.fb.group({
      type: this.fb.nonNullable.control<VCardPhoneType>(type),
      number: this.fb.nonNullable.control<string>(number),
    });
  }

  private emitSnapshot(): void {
    const raw = this.vcardForm.getRawValue();
    const phones: readonly VCardPhoneEntry[] = raw.phones.map((p) => ({
      type: p.type,
      number: p.number,
    }));
    this.configChange.emit({
      firstName: raw.firstName,
      lastName: raw.lastName,
      phones,
      company: raw.company,
      jobTitle: raw.jobTitle,
      address: raw.address,
      email: raw.email,
      website: raw.website,
    });
  }
}
export { VcardFormComponent as VcardForm };
