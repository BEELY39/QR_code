import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { EventConfig } from '../../../../../core/models/live-qr.model';

@Component({
  selector: 'app-event-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './event-form.component.html',
  styleUrl: './event-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly initialConfig = input<EventConfig | null>(null);
  readonly configChange = output<EventConfig>();

  readonly eventForm = this.fb.group({
    title: this.fb.nonNullable.control(''),
    location: this.fb.nonNullable.control(''),
    startDate: this.fb.nonNullable.control(''),
    endDate: this.fb.nonNullable.control(''),
  });

  ngOnInit(): void {
    const initial = this.initialConfig();
    if (initial) {
      this.eventForm.patchValue(initial, { emitEvent: false });
    }

    this.eventForm.valueChanges
      .pipe(
        debounceTime(200),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.configChange.emit(this.eventForm.getRawValue()));
  }
}
export { EventFormComponent as EventForm };
