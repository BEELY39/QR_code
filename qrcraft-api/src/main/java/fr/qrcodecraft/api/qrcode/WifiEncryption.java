package fr.qrcodecraft.api.qrcode;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Protocoles de sécurité Wi-Fi acceptés dans le studio QRCraft. */
public enum WifiEncryption {

	WPA2("WPA2"), WPA("WPA"), WEP("WEP"), NOPASS("nopass");

	private final String value;

	WifiEncryption(String value) {
		this.value = value;
	}

	@JsonValue
	public String value() {
		return value;
	}

	@JsonCreator
	public static WifiEncryption fromValue(String raw) {
		if (raw != null) {
			for (WifiEncryption encryption : values()) {
				if (encryption.value.equals(raw)) {
					return encryption;
				}
			}
		}
		throw new IllegalArgumentException("Chiffrement Wi-Fi inconnu : " + raw);
	}

}
