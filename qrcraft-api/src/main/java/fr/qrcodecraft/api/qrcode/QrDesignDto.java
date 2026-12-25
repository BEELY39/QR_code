package fr.qrcodecraft.api.qrcode;

/**
 * Ensemble des réglages visuels du studio sauvegardés en JSONB afin de reconstruire le QR code à
 * l'identique dans le navigateur (FR-005).
 */
public record QrDesignDto(
		String paletteId,
		String dotsStyle,
		QrColorConfigDto dotsColor,
		String cornersColor,
		String backgroundColor,
		String customLogoBase64,
		QrFrameDto frame) {

}
