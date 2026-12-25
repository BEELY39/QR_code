package fr.qrcodecraft.api.qrcode;

import java.security.SecureRandom;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Génère une clé publique courte aléatoire de 8 caractères Base62 (FR-003), utilisée pour composer
 * le lien d'indexation {@code /r/{shortCode}}.
 */
@Component
public class ShortCodeGenerator {

	public static final int LENGTH = 8;

	public static final String ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

	private final SecureRandom random;

	@Autowired
	public ShortCodeGenerator() {
		this(new SecureRandom());
	}

	public ShortCodeGenerator(SecureRandom random) {
		this.random = random;
	}

	public String generate() {
		char[] chars = new char[LENGTH];
		for (int i = 0; i < LENGTH; i++) {
			chars[i] = ALPHABET.charAt(random.nextInt(ALPHABET.length()));
		}
		return new String(chars);
	}

}
