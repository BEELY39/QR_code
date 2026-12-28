import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { LocationConfig } from '../../../../../core/models/live-qr.model';

@Component({
  selector: 'app-location-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './location-form.component.html',
  styleUrl: './location-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly initialConfig = input<LocationConfig | null>(null);
  readonly configChange = output<LocationConfig>();

  readonly locationForm = this.fb.group({
    latitude: this.fb.nonNullable.control(''),
    longitude: this.fb.nonNullable.control(''),
  });

  ngOnInit(): void {
    const initial = this.initialConfig();
    if (initial) {
      this.locationForm.patchValue(initial, { emitEvent: false });
    }

    this.locationForm.valueChanges
      .pipe(
        debounceTime(200),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.configChange.emit(this.locationForm.getRawValue()));
  }
}
export { LocationFormComponent as LocationForm };
