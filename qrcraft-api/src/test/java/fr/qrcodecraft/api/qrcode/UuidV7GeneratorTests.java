package fr.qrcodecraft.api.qrcode;

import static org.assertj.core.api.Assertions.assertThat;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;

/**
 * Tests unitaires du générateur d'identifiant interne UUIDv7 horodaté Epoch 1970 (FR-003).
 * Catégorie 2.
 */
class UuidV7GeneratorTests {

	@Test
	void generatesRfc9562Version7WithExpectedEpochTimestamp() {
		Instant fixed = Instant.parse("2026-12-19T03:00:00.123Z");
		UuidV7Generator generator = new UuidV7Generator(Clock.fixed(fixed, ZoneOffset.UTC), new SecureRandom());

		UUID id = generator.generate();

		assertThat(id.version()).isEqualTo(7);
		assertThat(id.variant()).isEqualTo(2);
		assertThat(UuidV7Generator.extractEpochMillis(id)).isEqualTo(fixed.toEpochMilli());
	}

	@Test
	void laterInstantProducesLexicographicallyGreaterUuid() {
		Instant t1 = Instant.parse("2026-12-19T03:00:00.000Z");
		Instant t2 = Instant.parse("2026-12-19T03:00:05.000Z");

		UUID first = new UuidV7Generator(Clock.fixed(t1, ZoneOffset.UTC), new SecureRandom()).generate();
		UUID second = new UuidV7Generator(Clock.fixed(t2, ZoneOffset.UTC), new SecureRandom()).generate();

		assertThat(second.toString()).isGreaterThan(first.toString());
	}

	@Test
	void generatesUniqueValuesAcrossThousandCallsAtSameMillisecond() {
		Instant fixed = Instant.parse("2026-12-19T03:00:00.000Z");
		UuidV7Generator generator = new UuidV7Generator(Clock.fixed(fixed, ZoneOffset.UTC), new SecureRandom());

		Set<UUID> seen = new HashSet<>();
		for (int i = 0; i < 1000; i++) {
			seen.add(generator.generate());
		}

		assertThat(seen).hasSize(1000);
	}

}
