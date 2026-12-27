package fr.qrcodecraft.api.scan;

import java.time.Instant;
import java.util.UUID;

/**
 * Événement immuable extrait synchronement dans le thread HTTP avant délégation à
 * l'exécuteur asynchrone (Ticket 16.3). Évite toute fuite/recyclage de {@code HttpServletRequest}.
 *
 * <p>{@code remoteAddr} n'est utilisé qu'en mémoire pour la résolution DB-IP Lite hors ligne,
 * puis abandonné : jamais stocké ni journalisé.
 */
public record RawScanEvent(
		UUID qrCodeId,
		String remoteAddr,
		String userAgent,
		String acceptLanguage,
		Instant scannedAt) {
}
