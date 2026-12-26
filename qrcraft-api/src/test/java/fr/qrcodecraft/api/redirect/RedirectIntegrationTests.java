package fr.qrcodecraft.api.redirect;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.concurrent.Executor;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Import;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import fr.qrcodecraft.api.TestcontainersConfiguration;
import fr.qrcodecraft.api.config.CacheConfig;
import fr.qrcodecraft.api.qrcode.QrCodeRepository;
import fr.qrcodecraft.api.qrcode.QrCodeResponse;
import fr.qrcodecraft.api.qrcode.QrCodeService;
import fr.qrcodecraft.api.qrcode.QrColorConfigDto;
import fr.qrcodecraft.api.qrcode.QrDesignDto;
import fr.qrcodecraft.api.qrcode.QrFrameDto;
import fr.qrcodecraft.api.qrcode.QrKind;
import fr.qrcodecraft.api.qrcode.QrPayloadDto;
import fr.qrcodecraft.api.qrcode.SaveQrCodeRequest;
import fr.qrcodecraft.api.scan.Scan;
import fr.qrcodecraft.api.scan.ScanRepository;
import fr.qrcodecraft.api.scan.ScanTrackingConfig;
import fr.qrcodecraft.api.scan.context.DeviceResolver;
import fr.qrcodecraft.api.user.GoogleIdentity;
import fr.qrcodecraft.api.user.User;
import fr.qrcodecraft.api.user.UserRepository;

/**
 * Tests d'intégration bout en bout de {@code GET/HEAD /r/{shortCode}} et du tracking
 * asynchrone borné contre PostgreSQL 17 (Testcontainers) — Ticket 16.3, Catégorie 3.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class RedirectIntegrationTests {

	private static final String IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) "
			+ "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

	private static final String GOOGLEBOT_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private QrCodeService qrCodeService;

	@Autowired
	private QrCodeRepository qrCodeRepository;

	@Autowired
	private ScanRepository scanRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private CacheManager cacheManager;

	@Autowired
	@Qualifier(ScanTrackingConfig.EXECUTOR_BEAN)
	private Executor scanTrackingExecutor;

	private User alice;

	@BeforeEach
	void setUp() {
		Cache cache = cacheManager.getCache(CacheConfig.REDIRECT_RULES);
		if (cache != null) {
			cache.clear();
		}
		scanRepository.deleteAll();
		qrCodeRepository.deleteAll();
		userRepository.deleteAll();

		Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
		alice = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-redirect-16-3", "track@example.com", true, "Alice", null), now));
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
	void boundsAsyncExecutorAndYauaaCacheToProtectMemoryAndHikariPool() {
		assertThat(scanTrackingExecutor).isInstanceOf(ThreadPoolTaskExecutor.class);
		ThreadPoolTaskExecutor pool = (ThreadPoolTaskExecutor) scanTrackingExecutor;
		assertThat(pool.getCorePoolSize()).isLessThanOrEqualTo(2);
		assertThat(pool.getMaxPoolSize()).isLessThanOrEqualTo(2);
		assertThat(pool.getQueueCapacity()).isEqualTo(500);
		assertThat(DeviceResolver.CACHE_SIZE).isLessThanOrEqualTo(1_000);
	}

	@Test
	void redirectsWith302FoundAndPersistsSingleScanAsynchronously() throws Exception {
		QrCodeResponse created = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Menu soirée",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://monbistro.fr/soiree"),
				sampleDesign()));

		mockMvc.perform(get("/r/{shortCode}", created.shortCode())
				.header("User-Agent", IPHONE_UA)
				.header("Accept-Language", "fr-FR,fr;q=0.9"))
			.andExpect(status().isFound())
			.andExpect(header().string("Location", "https://monbistro.fr/soiree"));

		awaitScanCount(created.id(), 1L, Duration.ofSeconds(5));

		List<Scan> scans = scanRepository.findByQrCodeIdOrderByScannedAtDesc(created.id());
		assertThat(scans).hasSize(1);
		Scan scan = scans.get(0);
		assertThat(scan.getQrCodeId()).isEqualTo(created.id());
		assertThat(scan.getScannedAt()).isNotNull();
		assertThat(scan.getOsName()).isEqualTo("iOS");
		assertThat(scan.getDeviceClass()).isEqualTo("MOBILE");
		assertThat(scan.getLanguage()).isEqualTo("fr-FR");
	}

	@Test
	void headRequestRedirects302WithoutRecordingScan() throws Exception {
		QrCodeResponse created = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Lien HEAD",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://qrcode-craft.fr/head"),
				sampleDesign()));

		mockMvc.perform(head("/r/{shortCode}", created.shortCode())
				.header("User-Agent", IPHONE_UA))
			.andExpect(status().isFound())
			.andExpect(header().string("Location", "https://qrcode-craft.fr/head"));

		// Vérifier qu'aucune insertion asynchrone n'a été déclenchée
		Thread.sleep(250);
		assertThat(scanRepository.countByQrCodeId(created.id())).isZero();
	}

	@Test
	void botRequestRedirects302WithoutRecordingScan() throws Exception {
		QrCodeResponse created = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Lien Bot",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://qrcode-craft.fr/bot"),
				sampleDesign()));

		mockMvc.perform(get("/r/{shortCode}", created.shortCode())
				.header("User-Agent", GOOGLEBOT_UA)
				.header("Accept-Language", "en-US"))
			.andExpect(status().isFound())
			.andExpect(header().string("Location", "https://qrcode-craft.fr/bot"));

		// Laisser le thread async exécuter l'analyse Yauaa et confirmer 0 insertion
		Thread.sleep(400);
		assertThat(scanRepository.countByQrCodeId(created.id())).isZero();
	}

	@Test
	void unknownShortCodeReturns404NotFound() throws Exception {
		mockMvc.perform(get("/r/{shortCode}", "Inconnu1"))
			.andExpect(status().isNotFound());
		assertThat(scanRepository.count()).isZero();
	}

	@Test
	void textQrCodeReturnsPlainTextAndTracksScan() throws Exception {
		QrCodeResponse created = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Message",
				QrKind.TEXT,
				new QrPayloadDto.TextPayload("Bienvenue à Lyon"),
				sampleDesign()));

		mockMvc.perform(get("/r/{shortCode}", created.shortCode())
				.header("User-Agent", IPHONE_UA))
			.andExpect(status().isOk())
			.andExpect(content().contentType("text/plain;charset=UTF-8"))
			.andExpect(content().string("Bienvenue à Lyon"));

		awaitScanCount(created.id(), 1L, Duration.ofSeconds(5));
	}

	@Test
	void updateAndDeleteInvalidateRedirectCacheEndToEnd() throws Exception {
		QrCodeResponse created = qrCodeService.create(alice.getId(), new SaveQrCodeRequest(
				"Affiche dynamique",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://qrcode-craft.fr/v1"),
				sampleDesign()));

		// 1. Premier appel : met v1 en cache
		mockMvc.perform(head("/r/{shortCode}", created.shortCode()))
			.andExpect(status().isFound())
			.andExpect(header().string("Location", "https://qrcode-craft.fr/v1"));

		// 2. PUT → éviction cache → v2 servie immédiatement
		qrCodeService.update(alice.getId(), created.id(), new SaveQrCodeRequest(
				"Affiche dynamique",
				QrKind.URL,
				new QrPayloadDto.UrlPayload("https://qrcode-craft.fr/v2"),
				sampleDesign()));

		mockMvc.perform(head("/r/{shortCode}", created.shortCode()))
			.andExpect(status().isFound())
			.andExpect(header().string("Location", "https://qrcode-craft.fr/v2"));

		// 3. DELETE → éviction cache → 404 immédiatement
		qrCodeService.delete(alice.getId(), created.id());

		mockMvc.perform(get("/r/{shortCode}", created.shortCode()))
			.andExpect(status().isNotFound());
	}

	private void awaitScanCount(java.util.UUID qrCodeId, long expected, Duration timeout) throws InterruptedException {
		Instant deadline = Instant.now().plus(timeout);
		while (Instant.now().isBefore(deadline)) {
			if (scanRepository.countByQrCodeId(qrCodeId) == expected) {
				return;
			}
			Thread.sleep(50);
		}
		assertThat(scanRepository.countByQrCodeId(qrCodeId)).isEqualTo(expected);
	}

}
