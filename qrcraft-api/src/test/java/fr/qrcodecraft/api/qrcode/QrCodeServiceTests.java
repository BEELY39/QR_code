package fr.qrcodecraft.api.qrcode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import fr.qrcodecraft.api.TestcontainersConfiguration;
import fr.qrcodecraft.api.user.GoogleIdentity;
import fr.qrcodecraft.api.user.User;
import fr.qrcodecraft.api.user.UserRepository;

/**
 * Tests métier de {@link QrCodeService} contre un vrai PostgreSQL (FR-002 à FR-011).
 * Catégorie 2.
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class QrCodeServiceTests {

	@Autowired
	private QrCodeService qrCodeService;

	@Autowired
	private QrCodeRepository qrCodeRepository;

	@Autowired
	private UserRepository userRepository;

	private User alice;

	private User bob;

	@BeforeEach
	void setUp() {
		qrCodeRepository.deleteAll();
		userRepository.deleteAll();
		Instant now = Instant.now();
		alice = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-alice", "alice@example.com", true, "Alice", null), now));
		bob = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-bob", "bob@example.com", true, "Bob", null), now));
	}

	private static QrDesignDto sampleDesign(String logo) {
		return new QrDesignDto(
				"violet-pop",
				"rounded",
				new QrColorConfigDto.GradientColor(new QrColorConfigDto.Gradient(
						"linear",
						45,
						List.of(
								new QrColorConfigDto.ColorStop(0.0, "#412ce7"),
								new QrColorConfigDto.ColorStop(1.0, "#fe5b5b")))),
				"#412ce7",
				"#ffffff",
				logo,
				new QrFrameDto("simple-bottom", "SCAN ME", "Roboto", "#000000", "#ffffff"));
	}

	@Test
	void createsUrlTextAndWifiQrCodesWithUuidV7AndImmutableShortCode() {
		QrCodeResponse urlQr = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"  Menu terrasse  ",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://monbistro.fr/menu"),
				sampleDesign(null)));

		QrCodeResponse textQr = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Note accueil",
				QrKind.TEXT,
				new QrPayloadDto.TextPayload("Bienvenue au salon"),
				sampleDesign(null)));

		QrCodeResponse wifiQr = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Wi-Fi invités",
				QrKind.WIFI,
				new QrPayloadDto.WifiPayload("Cafe_Guest", WifiEncryption.WPA2, "secret123", false),
				sampleDesign("data:image/png;base64,iVBORw0KGgo=")));

		assertThat(urlQr.id().version()).isEqualTo(7);
		assertThat(urlQr.label()).isEqualTo("Menu terrasse");
		assertThat(urlQr.shortCode()).matches("^[0-9A-Za-z]{8}$");
		assertThat(urlQr.shortUrl()).isEqualTo("https://qrcode-craft.fr/r/" + urlQr.shortCode());
		assertThat(urlQr.createdAt()).isEqualTo(urlQr.updatedAt());

		assertThat(textQr.kind()).isEqualTo(QrKind.TEXT);
		assertThat(textQr.payload()).isEqualTo(new QrPayloadDto.TextPayload("Bienvenue au salon"));
		assertThat(textQr.shortCode()).isNotEqualTo(urlQr.shortCode());

		assertThat(wifiQr.kind()).isEqualTo(QrKind.WIFI);
		assertThat(wifiQr.design().customLogoBase64()).isEqualTo("data:image/png;base64,iVBORw0KGgo=");
	}

	@Test
	void rejectsDangerousUrlSchemesAndPayloadKindMismatchAndOversizedLogo() {
		assertThatThrownBy(() -> qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"XSS",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("javascript:alert(1)"),
				sampleDesign(null))))
			.isInstanceOf(InvalidQrCodeException.class);

		assertThatThrownBy(() -> qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Incohérent",
				QrKind.URL,
				new QrPayloadDto.TextPayload("Pas une URL"),
				sampleDesign(null))))
			.isInstanceOf(InvalidQrCodeException.class);

		String oversizedLogo = "data:image/png;base64," + "A".repeat(350_001);
		assertThatThrownBy(() -> qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Logo trop lourd",
				QrKind.TEXT,
				new QrPayloadDto.TextPayload("Ok"),
				sampleDesign(oversizedLogo))))
			.isInstanceOf(InvalidQrCodeException.class);

		assertThatThrownBy(() -> qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Logo non image",
				QrKind.TEXT,
				new QrPayloadDto.TextPayload("Ok"),
				sampleDesign("data:text/html;base64,PHNjcmlwdD4="))))
			.isInstanceOf(InvalidQrCodeException.class);
	}

	@Test
	void listsOnlyOwnQrCodesPaginatedAndSortedByMostRecentlyUpdated() {
		qrCodeService.create(bob.getId(), new SaveQrCodeRequest(
				"QR Bob", QrKind.TEXT, new QrPayloadDto.TextPayload("Bob"), sampleDesign(null)));

		QrCodeResponse first = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Premier", QrKind.TEXT, new QrPayloadDto.TextPayload("1"), sampleDesign(null)));
		QrCodeResponse second = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Deuxième", QrKind.TEXT, new QrPayloadDto.TextPayload("2"), sampleDesign(null)));
		QrCodeResponse third = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Troisième", QrKind.TEXT, new QrPayloadDto.TextPayload("3"), sampleDesign(null)));

		QrCodePageResponse page0 = qrCodeService.list(alice.getId(), 0, 2);
		QrCodePageResponse page1 = qrCodeService.list(alice.getId(), 1, 2);

		assertThat(page0.totalItems()).isEqualTo(3);
		assertThat(page0.totalPages()).isEqualTo(2);
		assertThat(page0.items()).extracting(QrCodeResponse::id).containsExactly(third.id(), second.id());
		assertThat(page1.items()).extracting(QrCodeResponse::id).containsExactly(first.id());
	}

	@Test
	void updatesContentKindAndDesignWhileKeepingShortCodeAndCreatedAtImmutable() {
		QrCodeResponse created = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Affiche gare",
				QrKind.TEXT,
				new QrPayloadDto.TextPayload("Texte initial"),
				sampleDesign(null)));

		QrDesignDto updatedDesign = new QrDesignDto(
				"menthe-fraiche",
				"dots",
				new QrColorConfigDto.SingleColor("#005e56"),
				"#00796f",
				"#ffffff",
				null,
				new QrFrameDto("badge-bottom", "NOUVEAU", "Roboto", "#005e56", "#ffffff"));

		QrCodeResponse updated = qrCodeService.update(alice.getId(), created.id(), new SaveQrCodeRequest(
				"Affiche gare v2",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://qrcode-craft.fr/promo"),
				updatedDesign));

		assertThat(updated.id()).isEqualTo(created.id());
		assertThat(updated.shortCode()).isEqualTo(created.shortCode());
		assertThat(updated.shortUrl()).isEqualTo(created.shortUrl());
		assertThat(updated.createdAt()).isEqualTo(created.createdAt());
		assertThat(updated.updatedAt()).isAfterOrEqualTo(created.updatedAt());
		assertThat(updated.label()).isEqualTo("Affiche gare v2");
		assertThat(updated.kind()).isEqualTo(QrKind.URL);
		assertThat(updated.payload()).isEqualTo(new QrPayloadDto.UrlPayload("https://qrcode-craft.fr/promo"));
		assertThat(updated.design().dotsStyle()).isEqualTo("dots");
	}

	@Test
	void enforcesStrictAccountIsolationOnGetUpdateAndDelete() {
		QrCodeResponse bobsQr = qrCodeService.create(bob.getId(), new SaveQrCodeRequest(
				"Secret Bob", QrKind.TEXT, new QrPayloadDto.TextPayload("Privé"), sampleDesign(null)));

		assertThatThrownBy(() -> qrCodeService.get(alice.getId(), bobsQr.id()))
			.isInstanceOf(QrCodeNotFoundException.class);

		assertThatThrownBy(() -> qrCodeService.update(alice.getId(), bobsQr.id(), new SaveQrCodeRequest(
				"Pirate", QrKind.TEXT, new QrPayloadDto.TextPayload("Hack"), sampleDesign(null))))
			.isInstanceOf(QrCodeNotFoundException.class);

		assertThatThrownBy(() -> qrCodeService.delete(alice.getId(), bobsQr.id()))
			.isInstanceOf(QrCodeNotFoundException.class);

		// Le QR code de Bob reste parfaitement intact
		assertThat(qrCodeService.get(bob.getId(), bobsQr.id()).label()).isEqualTo("Secret Bob");
	}

	@Test
	void deletesOwnQrCodePermanently() {
		QrCodeResponse created = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"À supprimer", QrKind.TEXT, new QrPayloadDto.TextPayload("Temp"), sampleDesign(null)));

		qrCodeService.delete(alice.getId(), created.id());

		assertThatThrownBy(() -> qrCodeService.get(alice.getId(), created.id()))
			.isInstanceOf(QrCodeNotFoundException.class);
		assertThatThrownBy(() -> qrCodeService.delete(alice.getId(), created.id()))
			.isInstanceOf(QrCodeNotFoundException.class);
	}

	@Test
	void unknownIdThrowsNotFound() {
		assertThatThrownBy(() -> qrCodeService.get(alice.getId(), UUID.randomUUID()))
			.isInstanceOf(QrCodeNotFoundException.class);
	}

}
