import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { SiteHeaderComponent } from '../../../shared/layout/site-header/site-header.component';
import { FooterComponent } from '../../home/ui/footer/footer.component';
import { SeoService } from '../../../core/services/seo.service';
import { SITE_URL } from '../../../core/constants/site.constant';
import {
  TERMS_OF_USE_CONTENT,
  TermsOfUseContent,
  TermsSection,
  UsageTierCard,
  UsageTierKind,
} from '../../../core/constants/terms-of-use.constant';

export type CopyAttributionState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'copied' }
  | { readonly kind: 'error' };

@Component({
  selector: 'app-terms-of-use',
  standalone: true,
  imports: [RouterLink, SiteHeaderComponent, FooterComponent],
  templateUrl: './terms-of-use.component.html',
  styleUrl: './terms-of-use.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TermsOfUseComponent {
  protected readonly content: TermsOfUseContent = TERMS_OF_USE_CONTENT;
  protected readonly sections: readonly TermsSection[] = TERMS_OF_USE_CONTENT.sections;
  protected readonly tiers: readonly UsageTierCard[] = TERMS_OF_USE_CONTENT.tiers;

  protected readonly copyState = signal<CopyAttributionState>({ kind: 'idle' });

  protected readonly copyButtonLabel = computed<string>(() => {
    const state = this.copyState();
    switch (state.kind) {
      case 'idle':
        return 'Copier la mention d’attribution';
      case 'copied':
        return 'Copié !';
      case 'error':
        return 'Copie indisponible — sélectionnez le lien';
      default: {
        const exhaustive: never = state;
        return exhaustive;
      }
    }
  });

  constructor() {
    inject(ViewportScroller).setOffset([0, 112]);

    inject(SeoService).updatePageSeo({
      title: "Conditions d'utilisation & Licence — QRCraft",
      description:
        "Conditions générales d'utilisation de QRCraft (Gratuit sous conditions) : gratuit pour les usages courants et commerces locaux, forfait fixe 500 € HT au-delà de 50 000 € HT de budget campagne ou 100 000 € HT de sponsoring créateur, et portabilité Data Act.",
      canonicalUrl: `${SITE_URL}/conditions-utilisation/`,
    });
  }

  protected tierBadgeClasses(kind: UsageTierKind): string {
    switch (kind) {
      case 'free-standard':
        return 'bg-tertiary-fixed text-on-tertiary-fixed';
      case 'pro-over-50k':
        return 'bg-primary-fixed text-on-primary-fixed';
      case 'creator-attribution':
        return 'bg-secondary-fixed text-on-secondary-fixed';
      case 'creator-over-100k':
        return 'bg-qc-warning-bg text-qc-warning';
      default: {
        const exhaustive: never = kind;
        return exhaustive;
      }
    }
  }

  protected async copyAttribution(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      this.copyState.set({ kind: 'error' });
      return;
    }
    try {
      await navigator.clipboard.writeText(this.content.attributionSnippet);
      this.copyState.set({ kind: 'copied' });
    } catch {
      this.copyState.set({ kind: 'error' });
    }
  }
}
