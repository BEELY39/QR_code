package fr.qrcodecraft.api.qrcode;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Types de contenu pris en charge par un QR code enregistré (FR-002). */
public enum QrKind {

	URL("url"), TEXT("text"), WIFI("wifi");

	private final String value;

	QrKind(String value) {
		this.value = value;
	}

	@JsonValue
	public String value() {
		return value;
	}

	@JsonCreator
	public static QrKind fromValue(String raw) {
		if (raw != null) {
			for (QrKind kind : values()) {
				if (kind.value.equals(raw)) {
					return kind;
				}
			}
		}
		throw new IllegalArgumentException("Type de QR code inconnu : " + raw);
	}

}
