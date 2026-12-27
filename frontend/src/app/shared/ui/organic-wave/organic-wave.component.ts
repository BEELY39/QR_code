import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type OrganicWaveVariant = 'hero-to-light' | 'light-to-footer' | 'auth-backdrop';

/**
 * Transitions organiques multi-couches en vagues SVG (maquettes Stitch 015).
 * Composant de présentation pur (Catégorie 1).
 */
@Component({
  selector: 'app-organic-wave',
  imports: [],
  templateUrl: './organic-wave.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganicWaveComponent {
  readonly variant = input<OrganicWaveVariant>('hero-to-light');
}
