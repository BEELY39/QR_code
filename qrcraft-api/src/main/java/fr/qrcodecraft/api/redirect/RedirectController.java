package fr.qrcodecraft.api.redirect;

import java.net.URI;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

import fr.qrcodecraft.api.qrcode.QrKind;
import fr.qrcodecraft.api.scan.RawScanEvent;
import fr.qrcodecraft.api.scan.ScanTrackingService;
import jakarta.servlet.http.HttpServletRequest;

/**
 * Endpoint public de redirection {@code GET/HEAD /r/{shortCode}} (Tickets 16.2 & 16.3).
 *
 * <p>Garanties :
 * <ul>
 *   <li>Retourne toujours {@code 302 Found} (jamais {@code 301}) pour les QR de type {@code URL}.</li>
 *   <li>Extrait synchronement un {@link RawScanEvent} immuable dans le thread HTTP avant de déléguer
 *       l'enregistrement à l'exécuteur asynchrone (jamais de {@code HttpServletRequest} en {@code @Async}).</li>
 *   <li>Les requêtes {@code HEAD} ne déclenchent aucun enregistrement de scan.</li>
 * </ul>
 */
@RestController
public class RedirectController {

	private static final MediaType UTF8_PLAIN_TEXT = MediaType.parseMediaType("text/plain;charset=UTF-8");

	private final RedirectRuleService redirectRuleService;

	private final ScanTrackingService scanTrackingService;

	public RedirectController(RedirectRuleService redirectRuleService, ScanTrackingService scanTrackingService) {
		this.redirectRuleService = redirectRuleService;
		this.scanTrackingService = scanTrackingService;
	}

	@GetMapping("/r/{shortCode}")
	public ResponseEntity<?> redirectGet(@PathVariable String shortCode, HttpServletRequest request) {
		RedirectRule rule = redirectRuleService.resolve(shortCode);
		RawScanEvent event = new RawScanEvent(
				rule.qrCodeId(),
				request.getRemoteAddr(),
				request.getHeader(HttpHeaders.USER_AGENT),
				request.getHeader(HttpHeaders.ACCEPT_LANGUAGE),
				Instant.now().truncatedTo(ChronoUnit.MICROS));
		scanTrackingService.recordAsync(event);
		return buildResponse(rule);
	}

	@RequestMapping(value = "/r/{shortCode}", method = RequestMethod.HEAD)
	public ResponseEntity<?> redirectHead(@PathVariable String shortCode) {
		RedirectRule rule = redirectRuleService.resolve(shortCode);
		return buildResponse(rule);
	}

	private ResponseEntity<?> buildResponse(RedirectRule rule) {
		if (rule.kind() == QrKind.URL) {
			return ResponseEntity.status(HttpStatus.FOUND)
				.location(URI.create(rule.targetUrl()))
				.build();
		}
		return ResponseEntity.ok()
			.contentType(UTF8_PLAIN_TEXT)
			.body(rule.textContent());
	}

}
