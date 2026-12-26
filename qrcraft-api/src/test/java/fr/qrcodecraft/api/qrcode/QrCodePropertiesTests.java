package fr.qrcodecraft.api.qrcode;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/**
 * Tests unitaires de {@link QrCodeProperties} : composition du lien court {@code /r/{shortCode}}
 * selon la variable unique {@code qrcraft.public.base-url} (local, LAN mobile ou production).
 */
class QrCodePropertiesTests {

	@Test
	void composesShortUrlForLocalhostLanAndProductionWithoutDoubleSlash() {
		assertThat(new QrCodeProperties("http://localhost:8081/").shortUrlFor("AbCd1234"))
			.isEqualTo("http://localhost:8081/r/AbCd1234");
		assertThat(new QrCodeProperties("http://192.168.1.39:8081").shortUrlFor("AbCd1234"))
			.isEqualTo("http://192.168.1.39:8081/r/AbCd1234");
		assertThat(new QrCodeProperties("https://qrcode-craft.fr///").shortUrlFor("AbCd1234"))
			.isEqualTo("https://qrcode-craft.fr/r/AbCd1234");
	}

	@Test
	void fallsBackToProductionDomainWhenBlankOrNull() {
		assertThat(new QrCodeProperties(null).shortUrlFor("AbCd1234"))
			.isEqualTo("https://qrcode-craft.fr/r/AbCd1234");
		assertThat(new QrCodeProperties("   ").shortUrlFor("AbCd1234"))
			.isEqualTo("https://qrcode-craft.fr/r/AbCd1234");
	}

}
