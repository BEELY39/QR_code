import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AppUser } from '../../../../core/auth/auth.model';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { AppTopbarTab, TopbarQrOption } from '../../models/dashboard-analytics.model';

/**
 * Barre de navigation supérieure sombre de l'espace connecté `/app`
 * (remplace la barre latérale pour une mise en page analytique plein cadre).
 * Dumb component (Catégorie 1 — présentation pure).
 */
@Component({
  selector: 'app-app-topbar',
  imports: [RouterLink, IconComponent],
  templateUrl: './app-topbar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppTopbarComponent {
  readonly user = input<AppUser | null>(null);
  readonly activeTab = input<AppTopbarTab>('analytics');
  readonly qrOptions = input<readonly TopbarQrOption[]>([]);
  readonly selectedQrId = input<string>('all');

  readonly tabChange = output<AppTopbarTab>();
  readonly qrSelect = output<string>();
  readonly logoutClick = output<void>();

  protected onSelectChange(event: Event): void {
    const selectEl = event.target as HTMLSelectElement;
    this.qrSelect.emit(selectEl.value);
  }

  protected initial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || '?';
  }
}
