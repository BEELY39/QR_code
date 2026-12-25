package fr.qrcodecraft.api.qrcode;

/** Levée lorsqu'un QR code est introuvable ou appartient à un autre utilisateur (FR-010). */
public class QrCodeNotFoundException extends RuntimeException {

	public QrCodeNotFoundException() {
		super("QR code introuvable");
	}

}
