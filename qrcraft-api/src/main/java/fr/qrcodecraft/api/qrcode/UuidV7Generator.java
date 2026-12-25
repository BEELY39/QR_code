package fr.qrcodecraft.api.qrcode;

import java.security.SecureRandom;
import java.time.Clock;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Génère des identifiants internes UUIDv7 (RFC 9562) horodatés sur l'époque Unix 1970 (FR-003).
 *
 * <p>Structure : 48 bits d'horodatage en millisecondes, version {@code 0x7}, 12 bits aléatoires,
 * variant RFC {@code 0b10} et 62 bits aléatoires.
 */
@Component
public class UuidV7Generator {

	private final Clock clock;

	private final SecureRandom random;

	@Autowired
	public UuidV7Generator() {
		this(Clock.systemUTC(), new SecureRandom());
	}

	public UuidV7Generator(Clock clock, SecureRandom random) {
		this.clock = clock;
		this.random = random;
	}

	public UUID generate() {
		long unixTsMillis = clock.millis() & 0xFFFFFFFFFFFFL;
		long randA = random.nextInt(1 << 12) & 0xFFFL;
		long msb = (unixTsMillis << 16) | (0x7L << 12) | randA;
		long lsb = (random.nextLong() & 0x3FFFFFFFFFFFFFFFL) | 0x8000000000000000L;
		return new UUID(msb, lsb);
	}

	/** Extrait l'horodatage Unix en millisecondes des 48 bits de poids fort d'un UUIDv7. */
	public static long extractEpochMillis(UUID uuid) {
		return uuid.getMostSignificantBits() >>> 16;
	}

}
