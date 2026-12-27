package fr.qrcodecraft.api.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import fr.qrcodecraft.api.TestcontainersConfiguration;
import fr.qrcodecraft.api.qrcode.QrCode;
import fr.qrcodecraft.api.qrcode.QrCodeRepository;
import fr.qrcodecraft.api.qrcode.QrKind;
import fr.qrcodecraft.api.qrcode.UuidV7Generator;
import fr.qrcodecraft.api.scan.Scan;
import fr.qrcodecraft.api.scan.ScanRepository;
import fr.qrcodecraft.api.security.TokenService;
import fr.qrcodecraft.api.user.GoogleIdentity;
import fr.qrcodecraft.api.user.User;
import fr.qrcodecraft.api.user.UserRepository;
import jakarta.servlet.http.Cookie;

/**
 * Tests d'intégration bout en bout de {@code /api/analytics/overview} et {@code /api/analytics/export}
 * contre PostgreSQL 17 (Ticket 17.2, Catégorie 3).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class AnalyticsControllerTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private QrCodeRepository qrCodeRepository;

	@Autowired
	private ScanRepository scanRepository;

	@Autowired
	private TokenService tokenService;

	private User alice;

	private User bob;

	private QrCode aliceQr;

	private QrCode bobQr;

	@BeforeEach
	void setUp() {
		scanRepository.deleteAll();
		qrCodeRepository.deleteAll();
		userRepository.deleteAll();

		Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
		alice = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-ctrl-alice", "alice@example.com", true, "Alice", null), now));
		bob = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-ctrl-bob", "bob@example.com", true, "Bob", null), now));

		UuidV7Generator uuidGen = new UuidV7Generator();
		aliceQr = qrCodeRepository.save(QrCode.create(
				uuidGen.generate(), alice.getId(), "CtAl1701", "Menu terrasse", QrKind.URL,
				"{\"kind\":\"url\",\"url\":\"https://monbistro.fr/menu\"}", "{\"paletteId\":\"violet-pop\"}",
				now.minus(2, ChronoUnit.DAYS)));
		bobQr = qrCodeRepository.save(QrCode.create(
				uuidGen.generate(), bob.getId(), "CtBo1702", "Secret Bob", QrKind.URL,
				"{\"kind\":\"url\",\"url\":\"https://bob.example\"}", "{\"paletteId\":\"violet-pop\"}",
				now.minus(2, ChronoUnit.DAYS)));
	}

	private Cookie sessionFor(User user) {
		return new Cookie("qrcraft_session", tokenService.issue(user.getId().toString(), Map.of()));
	}

	@Test
	void rejectsUnauthenticatedRequestsWith401() throws Exception {
		mockMvc.perform(get("/api/analytics/overview"))
			.andExpect(status().isUnauthorized());

		mockMvc.perform(get("/api/analytics/export"))
			.andExpect(status().isUnauthorized());
	}

	@Test
	void rejectsInvalidTimezoneAndInvalidPeriodWith400() throws Exception {
		mockMvc.perform(get("/api/analytics/overview")
				.cookie(sessionFor(alice))
				.param("tz", "Mars/Olympus_Mons"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error").value("invalid_request"));

		mockMvc.perform(get("/api/analytics/overview")
				.cookie(sessionFor(alice))
				.param("period", "999y"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error").value("invalid_request"));
	}

	@Test
	void returns404WhenRequestingAnotherUsersQrCode() throws Exception {
		mockMvc.perform(get("/api/analytics/overview")
				.cookie(sessionFor(alice))
				.param("qrCodeId", bobQr.getId().toString()))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.error").value("qr_code_not_found"));
	}

	@Test
	void returnsZeroMetricsCleanlyWhenUserHasNoScans() throws Exception {
		mockMvc.perform(get("/api/analytics/overview")
				.cookie(sessionFor(alice))
				.param("period", "7j")
				.param("tz", "Europe/Paris"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.totalScans").value(0))
			.andExpect(jsonPath("$.mobileSharePct").value(0))
			.andExpect(jsonPath("$.iosPct").value(0))
			.andExpect(jsonPath("$.androidPct").value(0))
			.andExpect(jsonPath("$.desktopPct").value(0))
			.andExpect(jsonPath("$.hourlySeries.length()").value(12))
			.andExpect(jsonPath("$.hourlySeries[0].label").value("00 h"))
			.andExpect(jsonPath("$.hourlySeries[11].label").value("22 h"))
			.andExpect(jsonPath("$.velocitySeries.length()").value(6));
	}

	@Test
	void computesRealAggregatedStatsAndExportsRgpdCsv() throws Exception {
		Instant recent = Instant.now().minus(1, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MICROS);
		scanRepository.save(Scan.record(aliceQr.getId(), recent, "FR", "Lyon", "iOS", "MOBILE", "fr-FR"));
		scanRepository.save(Scan.record(aliceQr.getId(), recent.plusSeconds(30), "FR", "Paris", "Android", "MOBILE", "fr-FR"));
		scanRepository.save(Scan.record(aliceQr.getId(), recent.plusSeconds(60), "BE", "Bruxelles", "Windows", "DESKTOP", "fr-BE"));
		// Scan de Bob : ne doit jamais fuiter dans les stats d'Alice
		scanRepository.save(Scan.record(bobQr.getId(), recent, "US", "New York", "iOS", "MOBILE", "en-US"));

		mockMvc.perform(get("/api/analytics/overview")
				.cookie(sessionFor(alice))
				.param("qrCodeId", "all")
				.param("period", "7j")
				.param("tz", "Europe/Paris"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.totalScans").value(3))
			.andExpect(jsonPath("$.mobileSharePct").value(67))
			.andExpect(jsonPath("$.iosPct").value(33))
			.andExpect(jsonPath("$.androidPct").value(33))
			.andExpect(jsonPath("$.desktopPct").value(34))
			.andExpect(jsonPath("$.topCountryCode").value("FR"))
			.andExpect(jsonPath("$.topCountryPct").value(67))
			.andExpect(jsonPath("$.qrSummaries.length()").value(1))
			.andExpect(jsonPath("$.qrSummaries[0].qrCodeId").value(aliceQr.getId().toString()))
			.andExpect(jsonPath("$.qrSummaries[0].scans7d").value(3));

		MvcResult csvResult = mockMvc.perform(get("/api/analytics/export")
				.cookie(sessionFor(alice))
				.param("period", "7j")
				.param("tz", "Europe/Paris")
				.param("format", "csv"))
			.andExpect(status().isOk())
			.andExpect(content().contentType("text/csv;charset=UTF-8"))
			.andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString(".csv")))
			.andReturn();

		String csv = csvResult.getResponse().getContentAsString();
		assertThat(csv).contains("Scans totaux");
		assertThat(csv).contains("3");
		assertThat(csv).doesNotContain("127.0.0.1");
	}

}
