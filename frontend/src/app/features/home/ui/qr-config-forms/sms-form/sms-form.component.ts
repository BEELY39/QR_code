import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { SmsConfig } from '../../../../../core/models/live-qr.model';

@Component({
  selector: 'app-sms-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './sms-form.component.html',
  styleUrl: './sms-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SmsFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly initialConfig = input<SmsConfig | null>(null);
  readonly configChange = output<SmsConfig>();

  readonly smsForm = this.fb.group({
    phone: this.fb.nonNullable.control(''),
    message: this.fb.nonNullable.control(''),
  });

  ngOnInit(): void {
    const initial = this.initialConfig();
    if (initial) {
      this.smsForm.patchValue(initial, { emitEvent: false });
    }

    this.smsForm.valueChanges
      .pipe(
        debounceTime(200),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.configChange.emit(this.smsForm.getRawValue()));
  }
}
export { SmsFormComponent as SmsForm };
