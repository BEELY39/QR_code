package fr.qrcodecraft.api.user;

import java.time.Clock;
import java.time.Instant;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

/**
 * Crée ou retrouve le compte d'une identité Google vérifiée (FR-001 à FR-003, Feature 023).
 * Clé de recherche : l'identifiant Google ({@code sub}), jamais l'e-mail.
 *
 * <p>Toute création de compte exige l'acceptation explicite (Clickwrap) de la version courante
 * des CGU ({@link TermsVersion#CURRENT}), persistée avec son horodatage UTC sans jamais stocker d'IP.
 */
@Service
public class UserService {

	private final UserRepository repository;

	private final Clock clock;

	@Autowired
	public UserService(UserRepository repository) {
		this(repository, Clock.systemUTC());
	}

	UserService(UserRepository repository, Clock clock) {
		this.repository = repository;
		this.clock = clock;
	}

	/** Résultat d'une connexion : le compte, et s'il vient d'être créé. */
	public record LoginResult(User user, boolean newAccount) {
	}

	public LoginResult loginWithGoogle(GoogleIdentity identity, String termsVersion) {
		var now = clock.instant();
		var existing = repository.findByGoogleSubject(identity.subject());
		if (existing.isPresent()) {
			return new LoginResult(refresh(existing.get(), identity, termsVersion, now), false);
		}
		if (!TermsVersion.isCurrent(termsVersion)) {
			throw new GoogleLoginException(GoogleLoginException.Reason.TERMS_NOT_ACCEPTED, null);
		}
		try {
			User created = User.fromGoogle(identity, TermsVersion.CURRENT, now);
			return new LoginResult(repository.saveAndFlush(created), true);
		}
		catch (DataIntegrityViolationException concurrentCreation) {
			// Deux premières connexions simultanées (deux onglets) : l'autre a créé le compte.
			User user = repository.findByGoogleSubject(identity.subject()).orElseThrow(() -> concurrentCreation);
			return new LoginResult(refresh(user, identity, termsVersion, now), false);
		}
	}

	private User refresh(User user, GoogleIdentity identity, String termsVersion, Instant now) {
		user.refreshFrom(identity, now);
		if (TermsVersion.isCurrent(termsVersion) && !TermsVersion.CURRENT.equals(user.getTermsVersion())) {
			user.acceptTerms(TermsVersion.CURRENT, now);
		}
		return repository.save(user);
	}

}
