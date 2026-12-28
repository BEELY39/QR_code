import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { EmailConfig } from '../../../../../core/models/live-qr.model';

@Component({
  selector: 'app-email-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './email-form.component.html',
  styleUrl: './email-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmailFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly initialConfig = input<EmailConfig | null>(null);
  readonly configChange = output<EmailConfig>();

  readonly emailForm = this.fb.group({
    email: this.fb.nonNullable.control(''),
    subject: this.fb.nonNullable.control(''),
    message: this.fb.nonNullable.control(''),
  });

  ngOnInit(): void {
    const initial = this.initialConfig();
    if (initial) {
      this.emailForm.patchValue(initial, { emitEvent: false });
    }

    this.emailForm.valueChanges
      .pipe(
        debounceTime(200),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.configChange.emit(this.emailForm.getRawValue()));
  }
}
export { EmailFormComponent as EmailForm };
