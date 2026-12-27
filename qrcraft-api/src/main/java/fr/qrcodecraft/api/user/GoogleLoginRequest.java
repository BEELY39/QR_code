package fr.qrcodecraft.api.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Corps de {@code POST /api/auth/google}.
 *
 * @param credential   jeton d'identité remis par la fenêtre Google
 * @param termsVersion version des CGU acceptée par Clickwrap (obligatoire à la création de compte)
 */
public record GoogleLoginRequest(@NotBlank String credential, @Size(max = 32) String termsVersion) {

	public GoogleLoginRequest(String credential) {
		this(credential, null);
	}

}
