package fr.qrcodecraft.api.redirect;

import java.util.UUID;

import fr.qrcodecraft.api.qrcode.QrKind;

/**
 * Règle de redirection légère stockée dans le cache Caffeine {@code redirect-rules}
 * (Ticket 16.2). Aucune entité JPA n'est jamais mise en cache.
 *
 * @param qrCodeId    identifiant UUIDv7 du QR code
 * @param shortCode   clé courte publique Base62 (8 caractères)
 * @param kind        type du QR code ({@code URL}, {@code TEXT}, {@code WIFI})
 * @param targetUrl   URL de destination validée ({@code http://} ou {@code https://}), non nulle uniquement pour {@code URL}
 * @param textContent contenu texte sûr à servir en {@code text/plain;charset=UTF-8} pour {@code TEXT} ou {@code WIFI}
 */
public record RedirectRule(
		UUID qrCodeId,
		String shortCode,
		QrKind kind,
		String targetUrl,
		String textContent) {
}
