package fr.qrcodecraft.api.qrcode;

import java.time.Instant;
import java.util.UUID;

/** Représentation publique d'un QR code enregistré retournée par l'API (entité JPA jamais exposée). */
public record QrCodeResponse(
		UUID id,
		String shortCode,
		String shortUrl,
		String label,
		QrKind kind,
		QrPayloadDto payload,
		QrDesignDto design,
		Instant createdAt,
		Instant updatedAt) {

}
