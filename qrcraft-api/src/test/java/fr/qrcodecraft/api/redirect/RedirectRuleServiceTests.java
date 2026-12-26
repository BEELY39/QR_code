package fr.qrcodecraft.api.redirect;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import fr.qrcodecraft.api.TestcontainersConfiguration;
import fr.qrcodecraft.api.config.CacheConfig;
import fr.qrcodecraft.api.qrcode.InvalidQrCodeException;
import fr.qrcodecraft.api.qrcode.QrCode;
import fr.qrcodecraft.api.qrcode.QrCodeNotFoundException;
import fr.qrcodecraft.api.qrcode.QrCodeRepository;
import fr.qrcodecraft.api.qrcode.QrCodeResponse;
import fr.qrcodecraft.api.qrcode.QrCodeService;
import fr.qrcodecraft.api.qrcode.QrColorConfigDto;
import fr.qrcodecraft.api.qrcode.QrDesignDto;
import fr.qrcodecraft.api.qrcode.QrFrameDto;
import fr.qrcodecraft.api.qrcode.QrKind;
import fr.qrcodecraft.api.qrcode.QrPayloadDto;
import fr.qrcodecraft.api.qrcode.SaveQrCodeRequest;
import fr.qrcodecraft.api.qrcode.UuidV7Generator;
import fr.qrcodecraft.api.qrcode.WifiEncryption;
import fr.qrcodecraft.api.user.GoogleIdentity;
import fr.qrcodecraft.api.user.User;
import fr.qrcodecraft.api.user.UserRepository;

/**
 * Tests de {@link RedirectRuleService}, du cache Caffeine {@code redirect-rules} (record léger)
 * et de son éviction lors des {@code PUT}/{@code DELETE} dans {@link QrCodeService}
 * (Ticket 16.2, Catégorie 2/3).
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class RedirectRuleServiceTests {

	@Autowired
	private RedirectRuleService redirectRuleService;

	@Autowired
	private QrCodeService qrCodeService;

	@Autowired
	private QrCodeRepository qrCodeRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private CacheManager cacheManager;

	private User alice;

	@BeforeEach
	void setUp() {
		Cache cache = cacheManager.getCache(CacheConfig.REDIRECT_RULES);
		if (cache != null) {
			cache.clear();
		}
		qrCodeRepository.deleteAll();
		userRepository.deleteAll();

		Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
		alice = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-redirect-16-2", "redirect@example.com", true, "Alice", null), now));
	}

	private static QrDesignDto sampleDesign() {
		return new QrDesignDto(
				"violet-pop",
				"rounded",
				new QrColorConfigDto.SingleColor("#412ce7"),
				"#412ce7",
				"#ffffff",
				null,
				new QrFrameDto("none", "", "Roboto", "#000000", "#ffffff"));
	}

	@Test
	void cachesLightweightRedirectRuleRecordAndNeverJpaEntity() {
		QrCodeResponse created = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Menu midi",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://monbistro.fr/midi"),
				sampleDesign()));

		RedirectRule resolved = redirectRuleService.resolve(created.shortCode());

		assertThat(resolved.qrCodeId()).isEqualTo(created.id());
		assertThat(resolved.shortCode()).isEqualTo(created.shortCode());
		assertThat(resolved.kind()).isEqualTo(QrKind.URL);
		assertThat(resolved.targetUrl()).isEqualTo("https://monbistro.fr/midi");

		Cache cache = cacheManager.getCache(CacheConfig.REDIRECT_RULES);
		assertThat(cache).isNotNull();
		Cache.ValueWrapper cached = cache.get(created.shortCode());
		assertThat(cached).isNotNull();
		assertThat(cached.get()).isInstanceOf(RedirectRule.class);
		assertThat(cached.get()).isNotInstanceOf(QrCode.class);
	}

	@Test
	void resolvesTextAndWifiQrCodesWithoutTargetUrl() {
		QrCodeResponse textQr = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Code porte",
				QrKind.TEXT,
				new QrPayloadDto.TextPayload("Digicode 4589B"),
				sampleDesign()));

		QrCodeResponse wifiQr = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Wi-Fi salle",
				QrKind.WIFI,
				new QrPayloadDto.WifiPayload("Bistro_5G", WifiEncryption.WPA2, "cafecreme", false),
				sampleDesign()));

		RedirectRule textRule = redirectRuleService.resolve(textQr.shortCode());
		assertThat(textRule.kind()).isEqualTo(QrKind.TEXT);
		assertThat(textRule.targetUrl()).isNull();
		assertThat(textRule.textContent()).isEqualTo("Digicode 4589B");

		RedirectRule wifiRule = redirectRuleService.resolve(wifiQr.shortCode());
		assertThat(wifiRule.kind()).isEqualTo(QrKind.WIFI);
		assertThat(wifiRule.targetUrl()).isNull();
		assertThat(wifiRule.textContent()).contains("Bistro_5G");
	}

	@Test
	void rejectsNonHttpTargetUrlEvenIfStoredInDatabase() {
		Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
		UUID id = new UuidV7Generator().generate();
		qrCodeRepository.save(QrCode.create(
				id,
				alice.getId(),
				"EvilUrl1",
				"Danger",
				QrKind.URL,
				"{\"kind\":\"url\",\"url\":\"javascript:alert(1)\"}",
				"{\"paletteId\":\"violet-pop\"}",
				now));

		assertThatThrownBy(() -> redirectRuleService.resolve("EvilUrl1"))
			.isInstanceOf(InvalidQrCodeException.class);
	}

	@Test
	void throwsNotFoundForUnknownShortCodeWithoutCachingNull() {
		assertThatThrownBy(() -> redirectRuleService.resolve("Nope1234"))
			.isInstanceOf(QrCodeNotFoundException.class);

		Cache cache = cacheManager.getCache(CacheConfig.REDIRECT_RULES);
		assertThat(cache).isNotNull();
		assertThat(cache.get("Nope1234")).isNull();
	}

	@Test
	void evictsRedirectRulesCacheOnUpdateAndDeleteInQrCodeService() {
		QrCodeResponse created = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Affiche gare",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://qrcode-craft.fr/v1"),
				sampleDesign()));

		// Met en cache la v1
		assertThat(redirectRuleService.resolve(created.shortCode()).targetUrl())
			.isEqualTo("https://qrcode-craft.fr/v1");

		// PUT → doit invalider le cache et servir v2
		qrCodeService.update(alice.getId(), created.id(), new SaveQrCodeRequest(
				"Affiche gare",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://qrcode-craft.fr/v2"),
				sampleDesign()));

		Cache cache = cacheManager.getCache(CacheConfig.REDIRECT_RULES);
		assertThat(cache).isNotNull();
		assertThat(cache.get(created.shortCode())).isNull();
		assertThat(redirectRuleService.resolve(created.shortCode()).targetUrl())
			.isEqualTo("https://qrcode-craft.fr/v2");

		// DELETE → doit invalider le cache et lever QrCodeNotFoundException
		qrCodeService.delete(alice.getId(), created.id());
		assertThat(cache.get(created.shortCode())).isNull();
		assertThatThrownBy(() -> redirectRuleService.resolve(created.shortCode()))
			.isInstanceOf(QrCodeNotFoundException.class);
	}

}
