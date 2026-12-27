import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteHeaderComponent } from '../../../shared/layout/site-header/site-header.component';
import { FooterComponent } from '../../home/ui/footer/footer.component';
import { SeoService } from '../../../core/services/seo.service';
import { SITE_URL } from '../../../core/constants/site.constant';

/**
 * Politique de confidentialité.
 * Page distincte des mentions légales : c'est elle que cherchent les
 * utilisateurs (et les annuaires d'outils) pour savoir où passent les données.
 */
@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [RouterLink, SiteHeaderComponent, FooterComponent],
  templateUrl: './privacy.component.html',
})
export class PrivacyComponent {
  protected readonly lastUpdate = '27 décembre 2026';
  protected readonly contactEmail = 'dn.services.web@gmail.com';

  constructor() {
    inject(SeoService).updatePageSeo({
      title: 'Confidentialité & RGPD — QRCraft',
      description:
        "Politique de confidentialité de QRCraft : génération statique 100 % navigateur sans compte, espace connecté Google optionnel sur serveur OVH en France, et statistiques de scan RGPD sans stockage d'adresse IP.",
      canonicalUrl: `${SITE_URL}/confidentialite/`,
      keywords: ['confidentialité qr code', 'qr code sans cookie', 'générateur qr code rgpd'],
      robots: 'index, follow',
    });
  }
}
