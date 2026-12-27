package fr.qrcodecraft.api.analytics;

/** Paramètre invalide transmis à {@code /api/analytics/*} (ex. fuseau horaire ou période). */
public class InvalidAnalyticsRequestException extends RuntimeException {

	public InvalidAnalyticsRequestException(String message) {
		super(message);
	}

}
