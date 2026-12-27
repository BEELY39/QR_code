package fr.qrcodecraft.api.qrcode;

import java.net.URI;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import fr.qrcodecraft.api.config.CacheConfig;
import tools.jackson.databind.json.JsonMapper;

/**
 * Logique métier CRUD des QR codes enregistrés (FR-002 à FR-011).
 *
 * <p>Garanties : double identifiant immuable (UUIDv7 + clé courte Base62 de 8 caractères),
 * stockage JSONB des champs saisis uniquement (zéro image QR serveur), validation stricte et
 * isolation absolue par {@code userId}.
 */
@Service
public class QrCodeService {

	private static final int MAX_LABEL_LENGTH = 120;

	private static final int MAX_URL_LENGTH = 2048;

	private static final int MAX_TEXT_LENGTH = 2000;

	private static final int MAX_SSID_LENGTH = 64;

	private static final int MAX_WIFI_PASSWORD_LENGTH = 128;

	private static final int MAX_LOGO_BASE64_LENGTH = 350_000;

	private static final int MAX_PAGE_SIZE = 50;

	private static final int DEFAULT_PAGE_SIZE = 20;

	private static final int MAX_SHORT_CODE_ATTEMPTS = 5;

	private static final Pattern HEX_COLOR = Pattern.compile("^#[0-9a-fA-F]{6}$");

	private static final Pattern LOGO_DATA_URI = Pattern
		.compile("^data:image/(png|jpeg|jpg|webp|svg\\+xml);base64,[A-Za-z0-9+/=\\r\\n]+$");

	private static final Set<String> ALLOWED_DOT_STYLES = Set.of("dots", "rounded", "classy", "classy-rounded",
			"square", "extra-rounded");

	private static final Set<String> ALLOWED_FRAME_STYLES = Set.of("none", "simple-bottom", "badge-bottom",
			"rounded-border");

	private static final Set<String> ALLOWED_GRADIENT_TYPES = Set.of("linear", "radial");

	private final QrCodeRepository repository;

	private final UuidV7Generator uuidV7Generator;

	private final ShortCodeGenerator shortCodeGenerator;

	private final QrCodeProperties properties;

	private final JsonMapper jsonMapper;

	private final CacheManager cacheManager;

	private final Clock clock;

	@Autowired
	public QrCodeService(QrCodeRepository repository, UuidV7Generator uuidV7Generator,
			ShortCodeGenerator shortCodeGenerator, QrCodeProperties properties, JsonMapper jsonMapper,
			CacheManager cacheManager) {
		this(repository, uuidV7Generator, shortCodeGenerator, properties, jsonMapper, cacheManager, Clock.systemUTC());
	}

	QrCodeService(QrCodeRepository repository, UuidV7Generator uuidV7Generator, ShortCodeGenerator shortCodeGenerator,
			QrCodeProperties properties, JsonMapper jsonMapper, CacheManager cacheManager, Clock clock) {
		this.repository = repository;
		this.uuidV7Generator = uuidV7Generator;
		this.shortCodeGenerator = shortCodeGenerator;
		this.properties = properties;
		this.jsonMapper = jsonMapper;
		this.cacheManager = cacheManager;
		this.clock = clock;
	}

	public QrCodeResponse create(UUID userId, SaveQrCodeRequest request) {
		ValidatedInput validated = validateAndNormalize(request);
		String payloadJson = serialize(validated.payload());
		String designJson = serialize(validated.design());
		Instant now = clock.instant().truncatedTo(ChronoUnit.MICROS);

		DataIntegrityViolationException lastCollision = null;
		for (int attempt = 0; attempt < MAX_SHORT_CODE_ATTEMPTS; attempt++) {
			String shortCode = shortCodeGenerator.generate();
			if (repository.existsByShortCode(shortCode)) {
				continue;
			}
			UUID id = uuidV7Generator.generate();
			QrCode entity = QrCode.create(id, userId, shortCode, validated.label(), validated.kind(), payloadJson,
					designJson, now);
			try {
				return toResponse(repository.saveAndFlush(entity));
			}
			catch (DataIntegrityViolationException collision) {
				lastCollision = collision;
			}
		}
		throw lastCollision != null ? lastCollision
				: new IllegalStateException("Impossible de générer une clé courte unique");
	}

	@Transactional(readOnly = true)
	public QrCodePageResponse list(UUID userId, int page, int size) {
		int safePage = Math.max(0, page);
		int safeSize = size <= 0 ? DEFAULT_PAGE_SIZE : Math.min(size, MAX_PAGE_SIZE);
		Page<QrCode> result = repository.findByUserIdOrderByUpdatedAtDescIdDesc(userId,
				PageRequest.of(safePage, safeSize));
		List<QrCodeResponse> items = result.getContent().stream().map(this::toResponse).toList();
		return new QrCodePageResponse(items, safePage, safeSize, result.getTotalElements(), result.getTotalPages());
	}

	@Transactional(readOnly = true)
	public QrCodeResponse get(UUID userId, UUID id) {
		QrCode entity = repository.findByIdAndUserId(id, userId).orElseThrow(QrCodeNotFoundException::new);
		return toResponse(entity);
	}

	@Transactional
	public QrCodeResponse update(UUID userId, UUID id, SaveQrCodeRequest request) {
		QrCode entity = repository.findByIdAndUserId(id, userId).orElseThrow(QrCodeNotFoundException::new);
		ValidatedInput validated = validateAndNormalize(request);
		entity.update(validated.label(), validated.kind(), serialize(validated.payload()), serialize(validated.design()),
				clock.instant().truncatedTo(ChronoUnit.MICROS));
		QrCode saved = repository.save(entity);
		evictRedirectRule(saved.getShortCode());
		return toResponse(saved);
	}

	@Transactional
	public void delete(UUID userId, UUID id) {
		QrCode entity = repository.findByIdAndUserId(id, userId).orElseThrow(QrCodeNotFoundException::new);
		String shortCode = entity.getShortCode();
		repository.delete(entity);
		evictRedirectRule(shortCode);
	}

	private void evictRedirectRule(String shortCode) {
		if (cacheManager == null || shortCode == null) {
			return;
		}
		Cache cache = cacheManager.getCache(CacheConfig.REDIRECT_RULES);
		if (cache != null) {
			cache.evict(shortCode);
		}
	}

	private record ValidatedInput(String label, QrKind kind, QrPayloadDto payload, QrDesignDto design) {
	}

	private ValidatedInput validateAndNormalize(SaveQrCodeRequest request) {
		if (request == null || request.kind() == null || request.payload() == null || request.design() == null) {
			throw new InvalidQrCodeException("Champs obligatoires absents");
		}
		String label = request.label() == null ? "" : request.label().trim();
		if (label.isEmpty() || label.length() > MAX_LABEL_LENGTH) {
			throw new InvalidQrCodeException("Libellé invalide");
		}
		if (request.kind() != request.payload().kind()) {
			throw new InvalidQrCodeException("Incohérence entre le type et la charge utile");
		}
		QrPayloadDto normalizedPayload = validatePayload(request.payload());
		QrDesignDto normalizedDesign = validateDesign(request.design());
		return new ValidatedInput(label, request.kind(), normalizedPayload, normalizedDesign);
	}

	private QrPayloadDto validatePayload(QrPayloadDto payload) {
		return switch (payload) {
			case QrPayloadDto.UrlPayload urlPayload -> {
				String raw = urlPayload.url() == null ? "" : urlPayload.url().trim();
				if (raw.isEmpty() || raw.length() > MAX_URL_LENGTH) {
					throw new InvalidQrCodeException("URL vide ou trop longue");
				}
				URI uri;
				try {
					uri = URI.create(raw);
				}
				catch (IllegalArgumentException invalid) {
					throw new InvalidQrCodeException("URL mal formée");
				}
				String scheme = uri.getScheme();
				if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
					throw new InvalidQrCodeException("Seuls les protocoles http et https sont autorisés");
				}
				if (uri.getHost() == null || uri.getHost().isBlank()) {
					throw new InvalidQrCodeException("Nom d'hôte absent dans l'URL");
				}
				yield new QrPayloadDto.UrlPayload(raw);
			}
			case QrPayloadDto.TextPayload textPayload -> {
				String content = textPayload.content() == null ? "" : textPayload.content().trim();
				if (content.isEmpty() || content.length() > MAX_TEXT_LENGTH) {
					throw new InvalidQrCodeException("Texte vide ou trop long");
				}
				yield new QrPayloadDto.TextPayload(content);
			}
			case QrPayloadDto.WifiPayload wifiPayload -> {
				String ssid = wifiPayload.ssid() == null ? "" : wifiPayload.ssid().trim();
				if (ssid.isEmpty() || ssid.length() > MAX_SSID_LENGTH || wifiPayload.encryption() == null) {
					throw new InvalidQrCodeException("Configuration Wi-Fi invalide");
				}
				String password = wifiPayload.password() == null ? "" : wifiPayload.password();
				if (password.length() > MAX_WIFI_PASSWORD_LENGTH) {
					throw new InvalidQrCodeException("Mot de passe Wi-Fi trop long");
				}
				String effectivePassword = wifiPayload.encryption() == WifiEncryption.NOPASS ? "" : password;
				yield new QrPayloadDto.WifiPayload(ssid, wifiPayload.encryption(), effectivePassword,
						wifiPayload.hidden());
			}
		};
	}

	private QrDesignDto validateDesign(QrDesignDto design) {
		String paletteId = design.paletteId() == null ? "" : design.paletteId().trim();
		if (paletteId.isEmpty() || paletteId.length() > 40) {
			throw new InvalidQrCodeException("Identifiant de palette invalide");
		}
		if (design.dotsStyle() == null || !ALLOWED_DOT_STYLES.contains(design.dotsStyle())) {
			throw new InvalidQrCodeException("Style de points non autorisé");
		}
		validateColorConfig(design.dotsColor());
		requireHexColor(design.cornersColor(), "cornersColor");
		requireHexColor(design.backgroundColor(), "backgroundColor");

		String logo = design.customLogoBase64();
		if (logo != null) {
			String trimmedLogo = logo.trim();
			if (trimmedLogo.isEmpty()) {
				logo = null;
			}
			else if (trimmedLogo.length() > MAX_LOGO_BASE64_LENGTH || !LOGO_DATA_URI.matcher(trimmedLogo).matches()) {
				throw new InvalidQrCodeException("Logo personnalisé invalide ou trop volumineux");
			}
			else {
				logo = trimmedLogo;
			}
		}

		QrFrameDto frame = design.frame();
		if (frame == null || frame.style() == null || !ALLOWED_FRAME_STYLES.contains(frame.style())) {
			throw new InvalidQrCodeException("Style de cadre invalide");
		}
		String frameText = frame.text() == null ? "" : frame.text().trim();
		String frameFont = frame.font() == null ? "Roboto" : frame.font().trim();
		if (frameText.length() > 60 || frameFont.isEmpty() || frameFont.length() > 40) {
			throw new InvalidQrCodeException("Paramètres texte/police du cadre invalides");
		}
		requireHexColor(frame.frameColor(), "frameColor");
		requireHexColor(frame.textColor(), "textColor");

		return new QrDesignDto(paletteId, design.dotsStyle(), design.dotsColor(), design.cornersColor(),
				design.backgroundColor(), logo,
				new QrFrameDto(frame.style(), frameText, frameFont, frame.frameColor(), frame.textColor()));
	}

	private void validateColorConfig(QrColorConfigDto colorConfig) {
		if (colorConfig == null) {
			throw new InvalidQrCodeException("Couleur des points absente");
		}
		switch (colorConfig) {
			case QrColorConfigDto.SingleColor single -> requireHexColor(single.color(), "dotsColor");
			case QrColorConfigDto.GradientColor gradientColor -> {
				QrColorConfigDto.Gradient g = gradientColor.gradient();
				if (g == null || g.type() == null || !ALLOWED_GRADIENT_TYPES.contains(g.type())
						|| g.colorStops() == null || g.colorStops().size() < 2 || g.colorStops().size() > 5) {
					throw new InvalidQrCodeException("Dégradé invalide");
				}
				for (QrColorConfigDto.ColorStop stop : g.colorStops()) {
					if (stop == null || stop.offset() < 0.0 || stop.offset() > 1.0) {
						throw new InvalidQrCodeException("Arrêt de dégradé invalide");
					}
					requireHexColor(stop.color(), "colorStop");
				}
			}
		}
	}

	private void requireHexColor(String value, String field) {
		if (value == null || !HEX_COLOR.matcher(value).matches()) {
			throw new InvalidQrCodeException("Couleur hexadécimale invalide : " + field);
		}
	}

	private String serialize(Object value) {
		return jsonMapper.writeValueAsString(value);
	}

	private QrCodeResponse toResponse(QrCode entity) {
		QrPayloadDto payload = jsonMapper.readValue(entity.getPayload(), QrPayloadDto.class);
		QrDesignDto design = jsonMapper.readValue(entity.getDesign(), QrDesignDto.class);
		return new QrCodeResponse(
				entity.getId(),
				entity.getShortCode(),
				properties.shortUrlFor(entity.getShortCode()),
				entity.getLabel(),
				entity.getKind(),
				payload,
				design,
				entity.getCreatedAt(),
				entity.getUpdatedAt());
	}

}
