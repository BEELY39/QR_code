import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';

import { SavedQrCode, SavedQrCodePage } from '../../../../core/qr-codes/saved-qr-code.model';
import { InputMode } from '../../../../core/models/live-qr.model';

/**
 * Liste paginée des QR codes enregistrés (Dumb component — aucune injection de service métier).
 */
@Component({
  selector: 'app-qr-code-list',
  imports: [DatePipe],
  templateUrl: './qr-code-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrCodeListComponent {
  readonly page = input.required<SavedQrCodePage>();
  readonly copiedId = input<string | null>(null);

  readonly createClick = output<void>();
  readonly viewClick = output<SavedQrCode>();
  readonly editClick = output<SavedQrCode>();
  readonly deleteClick = output<SavedQrCode>();
  readonly copyShortUrlClick = output<SavedQrCode>();
  readonly pageChange = output<number>();

  protected kindLabel(kind: InputMode): string {
    switch (kind) {
      case 'url':
        return 'Lien';
      case 'text':
        return 'Texte';
      case 'wifi':
        return 'Wi-Fi';
      default: {
        const exhaustive: never = kind;
        throw new Error(`Type inconnu : ${String(exhaustive)}`);
      }
    }
  }

  protected payloadPreview(qr: SavedQrCode): string {
    const p = qr.payload;
    switch (p.kind) {
      case 'url':
        return p.url;
      case 'text':
        return p.content;
      case 'wifi':
        return `Réseau ${p.ssid} (${p.encryption})`;
      default: {
        const exhaustive: never = p;
        throw new Error(`Payload inconnu : ${JSON.stringify(exhaustive)}`);
      }
    }
  }
}
