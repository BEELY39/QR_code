package fr.qrcodecraft.api.analytics;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoints analytiques protégés par la session QRCraft ({@code /api/analytics/*}) — Ticket 17.2.
 */
@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

	private static final MediaType CSV_UTF8 = MediaType.parseMediaType("text/csv;charset=UTF-8");

	private final AnalyticsService analyticsService;

	public AnalyticsController(AnalyticsService analyticsService) {
		this.analyticsService = analyticsService;
	}

	@GetMapping("/overview")
	public AnalyticsOverviewResponse overview(
			@AuthenticationPrincipal Jwt jwt,
			@RequestParam(defaultValue = "all") String qrCodeId,
			@RequestParam(defaultValue = "7j") String period,
			@RequestParam(defaultValue = AnalyticsService.DEFAULT_TIME_ZONE) String tz) {
		return analyticsService.getOverview(userId(jwt), qrCodeId, period, tz);
	}

	@GetMapping("/export")
	public ResponseEntity<byte[]> export(
			@AuthenticationPrincipal Jwt jwt,
			@RequestParam(defaultValue = "all") String qrCodeId,
			@RequestParam(defaultValue = "7j") String period,
			@RequestParam(defaultValue = AnalyticsService.DEFAULT_TIME_ZONE) String tz,
			@RequestParam(defaultValue = "csv") String format) {
		if (!"csv".equalsIgnoreCase(format)) {
			throw new InvalidAnalyticsRequestException("Seul l'export CSV est supporté par cet endpoint");
		}
		String csvContent = analyticsService.exportCsv(userId(jwt), qrCodeId, period, tz);
		String filename = "qrcraft-analytics-" + period.replaceAll("[^a-zA-Z0-9_-]", "") + ".csv";

		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(CSV_UTF8);
		headers.setContentDisposition(ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build());
		return ResponseEntity.ok()
			.headers(headers)
			.body(csvContent.getBytes(StandardCharsets.UTF_8));
	}

	private static UUID userId(Jwt jwt) {
		return UUID.fromString(jwt.getSubject());
	}

}
