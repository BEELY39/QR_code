package fr.qrcodecraft.api.scan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import fr.qrcodecraft.api.scan.context.DeviceInfo;
import fr.qrcodecraft.api.scan.context.DeviceType;
import fr.qrcodecraft.api.scan.context.GeoLocation;
import fr.qrcodecraft.api.scan.context.ScanContext;
import fr.qrcodecraft.api.scan.context.ScanContextService;

/**
 * Tests unitaires de {@link ScanTrackingService} (filtrage bots, conformité RGPD,
 * troncature des champs SQL, tolérance aux entrées manquantes) — Ticket 16.3, Catégorie 2.
 */
class ScanTrackingServiceTests {

	private ScanContextService scanContextService;

	private ScanRepository scanRepository;

	private ScanTrackingService service;

	@BeforeEach
	void setUp() {
		scanContextService = mock(ScanContextService.class);
		scanRepository = mock(ScanRepository.class);
		service = new ScanTrackingService(scanContextService, scanRepository);
	}

	@Test
	void persistsNonBotScanWithResolvedMetadataAndTruncatedFields() {
		UUID qrId = UUID.randomUUID();
		Instant scannedAt = Instant.parse("2026-12-26T20:10:00Z");
		String veryLongCity = "A".repeat(200);

		when(scanContextService.resolve("81.2.69.142", "Mozilla/5.0 iPhone", "fr-FR,fr;q=0.9"))
			.thenReturn(new ScanContext(
					new GeoLocation(Optional.of(veryLongCity), Optional.of("FR"), Optional.of("France")),
					new DeviceInfo(Optional.of("iOS"), DeviceType.MOBILE, false),
					Optional.of("fr-FR")));

		service.process(new RawScanEvent(qrId, "81.2.69.142", "Mozilla/5.0 iPhone", "fr-FR,fr;q=0.9", scannedAt));

		ArgumentCaptor<Scan> captor = ArgumentCaptor.forClass(Scan.class);
		verify(scanRepository).save(captor.capture());

		Scan saved = captor.getValue();
		assertThat(saved.getQrCodeId()).isEqualTo(qrId);
		assertThat(saved.getScannedAt()).isEqualTo(scannedAt);
		assertThat(saved.getCountryCode()).isEqualTo("FR");
		assertThat(saved.getCity()).hasSize(120);
		assertThat(saved.getOsName()).isEqualTo("iOS");
		assertThat(saved.getDeviceClass()).isEqualTo("MOBILE");
		assertThat(saved.getLanguage()).isEqualTo("fr-FR");
	}

	@Test
	void ignoresBotScanAndDoesNotWriteToDatabase() {
		UUID qrId = UUID.randomUUID();
		when(scanContextService.resolve("66.249.66.1", "Googlebot/2.1", null))
			.thenReturn(new ScanContext(
					GeoLocation.unknown(),
					new DeviceInfo(Optional.empty(), DeviceType.DESKTOP, true),
					Optional.empty()));

		service.process(new RawScanEvent(qrId, "66.249.66.1", "Googlebot/2.1", null, Instant.now()));

		verify(scanRepository, never()).save(any());
	}

	@Test
	void ignoresNullEventSafely() {
		service.process(null);
		verify(scanRepository, never()).save(any());
	}

}
