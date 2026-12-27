package fr.qrcodecraft.api.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import fr.qrcodecraft.api.TestcontainersConfiguration;
import fr.qrcodecraft.api.qrcode.QrCode;
import fr.qrcodecraft.api.qrcode.QrCodeRepository;
import fr.qrcodecraft.api.qrcode.QrKind;
import fr.qrcodecraft.api.qrcode.UuidV7Generator;
import fr.qrcodecraft.api.scan.Scan;
import fr.qrcodecraft.api.scan.ScanRepository;
import fr.qrcodecraft.api.user.GoogleIdentity;
import fr.qrcodecraft.api.user.User;
import fr.qrcodecraft.api.user.UserRepository;

/**
 * Tests d'intégration de {@code V4__create_scan_daily_rollups.sql} et des requêtes SQL
 * {@code GROUP BY} + {@code AT TIME ZONE :tz} de {@link AnalyticsRepository} contre
 * PostgreSQL 17 (Ticket 17.1, Catégorie 3).
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class AnalyticsRepositoryTests {

	@Autowired
	private AnalyticsRepository analyticsRepository;

	@Autowired
	private ScanRepository scanRepository;

	@Autowired
	private QrCodeRepository qrCodeRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private User alice;

	private User bob;

	private QrCode aliceQr1;

	private QrCode bobQr;

	@BeforeEach
	void setUp() {
		scanRepository.deleteAll();
		qrCodeRepository.deleteAll();
		userRepository.deleteAll();

		Instant createdAt = Instant.parse("2026-07-01T18:00:00Z");
		alice = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-an-alice", "alice@example.com", true, "Alice", null), createdAt));
		bob = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-an-bob", "bob@example.com", true, "Bob", null), createdAt));

		UuidV7Generator uuidGen = new UuidV7Generator();
		aliceQr1 = qrCodeRepository.save(QrCode.create(
				uuidGen.generate(), alice.getId(), "AnAl1701", "Affiche Paris", QrKind.URL,
				"{\"kind\":\"url\",\"url\":\"https://qrcode-craft.fr\"}", "{\"paletteId\":\"violet-pop\"}", createdAt));
		bobQr = qrCodeRepository.save(QrCode.create(
				uuidGen.generate(), bob.getId(), "AnBo1702", "QR Bob", QrKind.URL,
				"{\"kind\":\"url\",\"url\":\"https://example.org\"}", "{\"paletteId\":\"violet-pop\"}", createdAt));
	}

	@Test
	void flywayCreatesScanDailyRollupsTableWithCompositePrimaryKey() {
		List<String> columns = jdbcTemplate.queryForList(
				"SELECT column_name FROM information_schema.columns WHERE table_name = 'scan_daily_rollups'",
				String.class);
		assertThat(columns).containsExactlyInAnyOrder("qr_code_id", "scan_date", "scan_count");
	}

	@Test
	void aggregatesHourlyCountsInRequestedTimeZoneAndIsolatesUsers() {
		// En été (juillet), 19:30 UTC = 21:30 Europe/Paris (heure 21) et 15:30 America/New_York (heure 15).
		Instant summerEveningUtc = Instant.parse("2026-07-01T19:30:00Z");
		scanRepository.save(Scan.record(aliceQr1.getId(), summerEveningUtc, "FR", "Paris", "iOS", "MOBILE", "fr-FR"));
		scanRepository.save(Scan.record(aliceQr1.getId(), summerEveningUtc.plus(10, ChronoUnit.MINUTES), "BE", "Bruxelles", "Android", "MOBILE", "fr-BE"));
		// Scan de Bob qui ne doit JAMAIS apparaître chez Alice
		scanRepository.save(Scan.record(bobQr.getId(), summerEveningUtc, "US", "New York", "Windows", "DESKTOP", "en-US"));

		Instant from = Instant.parse("2026-07-01T00:00:00Z");
		assertThat(analyticsRepository.countScans(alice.getId(), null, from, null)).isEqualTo(2L);
		assertThat(analyticsRepository.countScans(bob.getId(), null, from, null)).isEqualTo(1L);

		Map<Integer, Long> parisHours = analyticsRepository.aggregateByLocalHour(alice.getId(), null, from, "Europe/Paris");
		assertThat(parisHours).containsEntry(21, 2L);
		assertThat(parisHours).doesNotContainKey(19);

		Map<Integer, Long> nyHours = analyticsRepository.aggregateByLocalHour(alice.getId(), null, from, "America/New_York");
		assertThat(nyHours).containsEntry(15, 2L);

		List<AnalyticsRepository.CountryCount> countries = analyticsRepository.aggregateCountries(alice.getId(), null, from);
		assertThat(countries).extracting(AnalyticsRepository.CountryCount::countryCode)
			.containsExactlyInAnyOrder("FR", "BE");
	}

	@Test
	void aggregatesVelocityDevicesAndPerQrSummariesInSql() {
		// Créé à 18:00Z : scan à +30m (bucket 0), +2h (bucket 1), +10h (bucket 3)
		scanRepository.save(Scan.record(aliceQr1.getId(), Instant.parse("2026-07-01T18:30:00Z"), "FR", "Lyon", "iOS", "MOBILE", "fr-FR"));
		scanRepository.save(Scan.record(aliceQr1.getId(), Instant.parse("2026-07-01T20:00:00Z"), "FR", "Lyon", "Android", "MOBILE", "fr-FR"));
		scanRepository.save(Scan.record(aliceQr1.getId(), Instant.parse("2026-07-02T04:00:00Z"), "CH", "Genève", "macOS", "DESKTOP", "fr-CH"));

		Instant from = Instant.parse("2026-07-01T00:00:00Z");
		Map<Integer, Long> velocity = analyticsRepository.aggregateVelocityBuckets(alice.getId(), aliceQr1.getId(), from);
		assertThat(velocity).containsEntry(0, 1L).containsEntry(1, 1L).containsEntry(3, 1L);

		List<AnalyticsRepository.DeviceOsCount> devices = analyticsRepository.aggregateDeviceOs(alice.getId(), aliceQr1.getId(), from);
		assertThat(devices).hasSize(3);

		List<AnalyticsRepository.QrTwoHourBucket> summaries = analyticsRepository.aggregateQrTwoHourBuckets(alice.getId(), from, "Europe/Paris");
		assertThat(summaries).isNotEmpty();
		long totalFromSummary = summaries.stream().mapToLong(AnalyticsRepository.QrTwoHourBucket::scanCount).sum();
		assertThat(totalFromSummary).isEqualTo(3L);
	}

}
