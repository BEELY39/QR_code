package fr.qrcodecraft.api.qrcode;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/** Corps de requête partagé par {@code POST /api/qr-codes} et {@code PUT /api/qr-codes/{id}}. */
public record SaveQrCodeRequest(
		@NotBlank String label,
		@NotNull QrKind kind,
		@NotNull QrPayloadDto payload,
		@NotNull QrDesignDto design) {

}
