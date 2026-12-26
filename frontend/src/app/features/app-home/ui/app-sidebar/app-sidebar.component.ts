import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AppUser } from '../../../../core/auth/auth.model';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

export type SidebarNavTarget = 'dashboard' | 'create' | 'qrcodes' | 'horaires';

/**
 * Barre latérale sombre partagée par le tableau de bord et le studio connecté `/app`
 * (maquettes Stitch `qrcraft_tableau_de_bord` & `qrcraft_studio_qr_code`).
 * Dumb component (Catégorie 1/2).
 */
@Component({
  selector: 'app-app-sidebar',
  imports: [RouterLink, IconComponent],
  templateUrl: './app-sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppSidebarComponent {
  readonly user = input<AppUser | null>(null);
  readonly activeSection = input<SidebarNavTarget>('dashboard');
  readonly mobileOpen = input<boolean>(false);

  readonly navigateClick = output<SidebarNavTarget>();
  readonly logoutClick = output<void>();
  readonly closeMobileClick = output<void>();

  protected initial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || '?';
  }
}
