import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { SavedQrCode } from '../../../../core/qr-codes/saved-qr-code.model';

/**
 * Fiche détaillée d'un QR code enregistré (Dumb component — aucune injection de service métier).
 */
@Component({
  selector: 'app-qr-code-detail',
  imports: [DatePipe],
  templateUrl: './qr-code-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrCodeDetailComponent {
  private readonly sanitizer = inject(DomSanitizer);

  readonly qr = input.required<SavedQrCode>();
  readonly svgMarkup = input<string>('');
  readonly copied = input<boolean>(false);

  readonly backClick = output<void>();
  readonly editClick = output<void>();
  readonly deleteClick = output<void>();
  readonly copyShortUrlClick = output<void>();
  readonly downloadSvgClick = output<void>();
  readonly downloadPngClick = output<void>();

  protected readonly safeSvg = computed<SafeHtml>(() => {
    const markup = this.svgMarkup();
    return markup ? this.sanitizer.bypassSecurityTrustHtml(markup) : '';
  });

  protected payloadSummary(): string {
    const p = this.qr().payload;
    switch (p.kind) {
      case 'url':
        return p.url;
      case 'text':
        return p.content;
      case 'wifi':
        return `SSID : ${p.ssid} · Sécurité : ${p.encryption}${p.hidden ? ' · Masqué' : ''}`;
      default: {
        const exhaustive: never = p;
        throw new Error(`Payload inconnu : ${JSON.stringify(exhaustive)}`);
      }
    }
  }
}
