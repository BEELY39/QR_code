import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { PhoneConfig } from '../../../../../core/models/live-qr.model';

@Component({
  selector: 'app-phone-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './phone-form.component.html',
  styleUrl: './phone-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhoneFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly initialConfig = input<PhoneConfig | null>(null);
  readonly configChange = output<PhoneConfig>();

  readonly phoneForm = this.fb.group({
    phone: this.fb.nonNullable.control(''),
    label: this.fb.nonNullable.control(''),
  });

  ngOnInit(): void {
    const initial = this.initialConfig();
    if (initial) {
      this.phoneForm.patchValue(initial, { emitEvent: false });
    }

    this.phoneForm.valueChanges
      .pipe(
        debounceTime(200),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.configChange.emit(this.phoneForm.getRawValue()));
  }
}
export { PhoneFormComponent as PhoneForm };
