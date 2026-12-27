package fr.qrcodecraft.api.qrcode;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.Test;

/**
 * Tests unitaires du générateur de clé publique courte Base62 de 8 caractères (FR-003).
 * Catégorie 2.
 */
class ShortCodeGeneratorTests {

	private final ShortCodeGenerator generator = new ShortCodeGenerator();

	@Test
	void generatesEightAlphanumericBase62Characters() {
		for (int i = 0; i < 200; i++) {
			String code = generator.generate();
			assertThat(code).matches("^[0-9A-Za-z]{8}$");
		}
	}

	@Test
	void generatesUniqueCodesAcrossThousandCalls() {
		Set<String> seen = new HashSet<>();
		for (int i = 0; i < 1000; i++) {
			seen.add(generator.generate());
		}

		assertThat(seen).hasSize(1000);
	}

}
