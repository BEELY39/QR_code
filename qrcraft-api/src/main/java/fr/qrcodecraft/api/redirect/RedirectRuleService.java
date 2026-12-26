package fr.qrcodecraft.api.redirect;

import java.net.URI;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import fr.qrcodecraft.api.config.CacheConfig;
import fr.qrcodecraft.api.qrcode.InvalidQrCodeException;
import fr.qrcodecraft.api.qrcode.QrCode;
import fr.qrcodecraft.api.qrcode.QrCodeNotFoundException;
import fr.qrcodecraft.api.qrcode.QrCodeRepository;
import fr.qrcodecraft.api.qrcode.QrKind;
import fr.qrcodecraft.api.qrcode.QrPayloadDto;
import tools.jackson.databind.json.JsonMapper;

/**
 * Résolution mise en cache des règles de redirection {@code /r/{shortCode}} (Ticket 16.2).
 *
 * <p>Ne stocke jamais d'entité JPA dans Caffeine : uniquement le record léger {@link RedirectRule}.
 * Valide systématiquement le protocole {@code http://} ou {@code https://} en défense en profondeur
 * contre les redirections ouvertes et les schémas dangereux ({@code javascript:}, {@code data:}).
 */
@Service
public class RedirectRuleService {

	private final QrCodeRepository qrCodeRepository;

	private final JsonMapper jsonMapper;

	public RedirectRuleService(QrCodeRepository qrCodeRepository, JsonMapper jsonMapper) {
		this.qrCodeRepository = qrCodeRepository;
		this.jsonMapper = jsonMapper;
	}

	@Transactional(readOnly = true)
	@Cacheable(cacheNames = CacheConfig.REDIRECT_RULES, key = "#shortCode")
	public RedirectRule resolve(String shortCode) {
		if (shortCode == null || shortCode.isBlank() || shortCode.length() > 16) {
			throw new QrCodeNotFoundException();
		}
		QrCode qrCode = qrCodeRepository.findByShortCode(shortCode).orElseThrow(QrCodeNotFoundException::new);
		QrPayloadDto payload = jsonMapper.readValue(qrCode.getPayload(), QrPayloadDto.class);
		return toRule(qrCode, payload);
	}

	private RedirectRule toRule(QrCode qrCode, QrPayloadDto payload) {
		return switch (payload) {
			case QrPayloadDto.UrlPayload urlPayload -> {
				String validatedUrl = requireHttpUrl(urlPayload.url());
				yield new RedirectRule(qrCode.getId(), qrCode.getShortCode(), QrKind.URL, validatedUrl, null);
			}
			case QrPayloadDto.TextPayload textPayload -> new RedirectRule(
					qrCode.getId(), qrCode.getShortCode(), QrKind.TEXT, null, textPayload.content());
			case QrPayloadDto.WifiPayload wifiPayload -> {
				String summary = "Réseau Wi-Fi : " + wifiPayload.ssid()
						+ " (Sécurité : " + wifiPayload.encryption().name() + ")";
				yield new RedirectRule(qrCode.getId(), qrCode.getShortCode(), QrKind.WIFI, null, summary);
			}
		};
	}

	private static String requireHttpUrl(String rawUrl) {
		if (rawUrl == null || rawUrl.isBlank()) {
			throw new InvalidQrCodeException("URL de redirection absente");
		}
		String trimmed = rawUrl.trim();
		URI uri;
		try {
			uri = URI.create(trimmed);
		}
		catch (IllegalArgumentException invalid) {
			throw new InvalidQrCodeException("URL de redirection mal formée");
		}
		String scheme = uri.getScheme();
		if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
			throw new InvalidQrCodeException("Protocole de redirection interdit (seuls http et https sont autorisés)");
		}
		if (uri.getHost() == null || uri.getHost().isBlank()) {
			throw new InvalidQrCodeException("Nom d'hôte absent dans l'URL de redirection");
		}
		return trimmed;
	}

}
