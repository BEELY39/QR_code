package fr.qrcodecraft.api.scan;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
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
import fr.qrcodecraft.api.user.GoogleIdentity;
import fr.qrcodecraft.api.user.User;
import fr.qrcodecraft.api.user.UserRepository;

/**
 * Tests d'intégration du schéma {@code V3__create_scans.sql} et de {@link ScanRepository}
 * contre un vrai PostgreSQL 17 (Ticket 16.1, Catégorie 3).
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class ScanRepositoryTests {

	@Autowired
	private ScanRepository scanRepository;

	@Autowired
	private QrCodeRepository qrCodeRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private QrCode qrCode;

	@BeforeEach
	void setUp() {
		scanRepository.deleteAll();
		qrCodeRepository.deleteAll();
		userRepository.deleteAll();

		Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
		User user = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-scan-16-1", "scan@example.com", true, "Camille", null), now));
		UUID qrId = new UuidV7Generator().generate();
		qrCode = qrCodeRepository.save(QrCode.create(
				qrId,
				user.getId(),
				"ScAn1601",
				"Affiche gare",
				QrKind.URL,
				"{\"kind\":\"url\",\"url\":\"https://qrcode-craft.fr\"}",
				"{\"paletteId\":\"violet-pop\"}",
				now));
	}

	@Test
	void schemaContainsCompositeIndexAndNoIpColumn() {
		List<String> columns = jdbcTemplate.queryForList(
				"SELECT column_name FROM information_schema.columns WHERE table_name = 'scans'",
				String.class);

		assertThat(columns).containsExactlyInAnyOrder(
				"id", "qr_code_id", "scanned_at", "country_code", "city", "os_name", "device_class", "language");
		assertThat(columns).noneMatch(c -> c.toLowerCase().contains("ip"));

		List<String> indexes = jdbcTemplate.queryForList(
				"SELECT indexname FROM pg_indexes WHERE tablename = 'scans'",
				String.class);
		assertThat(indexes).contains("idx_scans_qr_code_time");
	}

	@Test
	void persistsScanWithUtcInstantAndCascadesOnQrCodeDeletion() {
		Instant t1 = Instant.parse("2026-12-26T19:00:00Z");
		Instant t2 = Instant.parse("2026-12-26T20:15:00Z");

		Scan first = scanRepository.save(Scan.record(
				qrCode.getId(), t1, "FR", "Lyon", "iOS", "MOBILE", "fr-FR"));
		Scan second = scanRepository.save(Scan.record(
				qrCode.getId(), t2, "BE", "Bruxelles", "Android", "MOBILE", "fr-BE"));

		assertThat(first.getId()).isNotNull();
		assertThat(second.getId()).isGreaterThan(first.getId());
		assertThat(scanRepository.countByQrCodeId(qrCode.getId())).isEqualTo(2L);

		List<Scan> ordered = scanRepository.findByQrCodeIdOrderByScannedAtDesc(qrCode.getId());
		assertThat(ordered).extracting(Scan::getScannedAt).containsExactly(t2, t1);
		assertThat(ordered.get(0).getCountryCode()).isEqualTo("BE");
		assertThat(ordered.get(0).getCity()).isEqualTo("Bruxelles");
		assertThat(ordered.get(0).getOsName()).isEqualTo("Android");
		assertThat(ordered.get(0).getDeviceClass()).isEqualTo("MOBILE");
		assertThat(ordered.get(0).getLanguage()).isEqualTo("fr-BE");

		// Suppression du QR code parent → suppression en cascade SQL ON DELETE CASCADE
		qrCodeRepository.deleteById(qrCode.getId());
		qrCodeRepository.flush();

		assertThat(scanRepository.countByQrCodeId(qrCode.getId())).isZero();
	}

}
