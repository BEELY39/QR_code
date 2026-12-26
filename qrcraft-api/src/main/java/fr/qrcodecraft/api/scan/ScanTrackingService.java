package fr.qrcodecraft.api.scan;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import fr.qrcodecraft.api.scan.context.ScanContext;
import fr.qrcodecraft.api.scan.context.ScanContextService;

/**
 * Enregistrement asynchrone, filtré et conforme RGPD des scans (Ticket 16.3).
 *
 * <p>Garanties :
 * <ul>
 *   <li>Aucune annotation {@code @Transactional} autour du parsing Yauaa/MaxMind afin de ne pas
 *       immobiliser de connexion HikariCP pendant l'analyse.</li>
 *   <li>Les robots et prévisualiseurs de liens ({@code device.bot() == true}) sont écartés.</li>
 *   <li>L'adresse IP n'est ni persistée ni journalisée, y compris en cas d'erreur.</li>
 * </ul>
 */
@Service
public class ScanTrackingService {

	private static final Logger log = LoggerFactory.getLogger(ScanTrackingService.class);

	private static final int MAX_COUNTRY_LENGTH = 2;

	private static final int MAX_CITY_LENGTH = 120;

	private static final int MAX_OS_LENGTH = 64;

	private static final int MAX_DEVICE_CLASS_LENGTH = 32;

	private static final int MAX_LANGUAGE_LENGTH = 16;

	private final ScanContextService scanContextService;

	private final ScanRepository scanRepository;

	public ScanTrackingService(ScanContextService scanContextService, ScanRepository scanRepository) {
		this.scanContextService = scanContextService;
		this.scanRepository = scanRepository;
	}

	@Async(ScanTrackingConfig.EXECUTOR_BEAN)
	public void recordAsync(RawScanEvent event) {
		process(event);
	}

	void process(RawScanEvent event) {
		if (event == null || event.qrCodeId() == null) {
			return;
		}
		try {
			// Parsing hors transaction : libère HikariCP pendant Yauaa + DB-IP Lite.
			ScanContext context = scanContextService.resolve(
					event.remoteAddr(), event.userAgent(), event.acceptLanguage());

			if (context.device().bot()) {
				return;
			}

			Instant scannedAt = (event.scannedAt() != null ? event.scannedAt() : Instant.now())
				.truncatedTo(ChronoUnit.MICROS);

			String countryCode = truncate(context.location().countryCode().orElse(null), MAX_COUNTRY_LENGTH);
			String city = truncate(context.location().city().orElse(null), MAX_CITY_LENGTH);
			String osName = truncate(context.device().os().orElse(null), MAX_OS_LENGTH);
			String deviceClass = truncate(context.device().type().name(), MAX_DEVICE_CLASS_LENGTH);
			String language = truncate(context.language().orElse(null), MAX_LANGUAGE_LENGTH);

			Scan scan = Scan.record(event.qrCodeId(), scannedAt, countryCode, city, osName, deviceClass, language);
			scanRepository.save(scan);
		}
		catch (RuntimeException ex) {
			// Journalisation sans aucune adresse IP ni en-tête identifiant.
			log.warn("Échec d'enregistrement asynchrone du scan pour qrCodeId={} ({})",
					event.qrCodeId(), ex.getClass().getSimpleName());
		}
	}

	private static String truncate(String value, int maxLength) {
		if (value == null || value.isBlank()) {
			return null;
		}
		String trimmed = value.trim();
		return trimmed.length() <= maxLength ? trimmed : trimmed.substring(0, maxLength);
	}

}
