import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';

import { SavedQrCode, SavedQrCodePage } from '../../../../core/qr-codes/saved-qr-code.model';
import { TrackedInputMode } from '../../../../core/models/live-qr.model';
import { QrScanSummary } from '../../models/dashboard-analytics.model';

export type QrListKindFilter = 'all' | TrackedInputMode;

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
  readonly selectedId = input<string | null>(null);
  readonly qrStats = input<Readonly<Record<string, QrScanSummary>>>({});

  readonly activeFilter = signal<QrListKindFilter>('all');

  readonly filteredItems = computed<readonly SavedQrCode[]>(() => {
    const filter = this.activeFilter();
    const items = this.page().items;
    if (filter === 'all') {
      return items;
    }
    return items.filter((item) => item.kind === filter);
  });

  readonly createClick = output<void>();
  readonly selectRowClick = output<SavedQrCode>();
  readonly viewClick = output<SavedQrCode>();
  readonly editClick = output<SavedQrCode>();
  readonly deleteClick = output<SavedQrCode>();
  readonly copyShortUrlClick = output<SavedQrCode>();
  readonly pageChange = output<number>();

  setFilter(filter: QrListKindFilter): void {
    this.activeFilter.set(filter);
  }

  protected scans7dFor(qrId: string): string {
    const count = this.qrStats()[qrId]?.scans7d ?? 0;
    return count.toLocaleString('fr-FR');
  }

  protected peakRangeFor(qrId: string): string {
    return this.qrStats()[qrId]?.peakRange ?? '—';
  }

  protected kindLabel(kind: TrackedInputMode): string {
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
