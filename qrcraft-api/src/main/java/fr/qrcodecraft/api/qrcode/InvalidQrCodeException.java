package fr.qrcodecraft.api.qrcode;

/** Levée lorsque les données d'un QR code ne respectent pas les règles de validation métier (FR-011). */
public class InvalidQrCodeException extends RuntimeException {

	public InvalidQrCodeException(String message) {
		super(message);
	}

}
