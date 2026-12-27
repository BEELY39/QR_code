package fr.qrcodecraft.api.qrcode;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** URL publique du site servant à composer le lien court {@code /r/{shortCode}}. */
@ConfigurationProperties("qrcraft.public")
public record QrCodeProperties(String baseUrl) {

	public static final String DEFAULT_BASE_URL = "https://qrcode-craft.fr";

	public QrCodeProperties {
		String effective = (baseUrl == null || baseUrl.isBlank()) ? DEFAULT_BASE_URL : baseUrl.trim();
		while (effective.endsWith("/")) {
			effective = effective.substring(0, effective.length() - 1);
		}
		baseUrl = effective;
	}

	public String shortUrlFor(String shortCode) {
		return baseUrl + "/r/" + shortCode;
	}

}
