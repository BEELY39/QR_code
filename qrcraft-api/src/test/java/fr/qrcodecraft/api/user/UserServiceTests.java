package fr.qrcodecraft.api.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import fr.qrcodecraft.api.TestcontainersConfiguration;

/**
 * US1 / US4 — création ou mise à jour du compte depuis l'identité Google, sans doublon,
 * avec preuve d'acceptation Clickwrap des CGU (version + horodatage UTC, zéro IP). Catégorie 2.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class UserServiceTests {

	private static final Instant T0 = Instant.parse("2026-11-14T10:00:00Z");

	@Autowired
	private UserRepository repository;

	private UserService serviceAt(Instant now) {
		return new UserService(repository, Clock.fixed(now, ZoneOffset.UTC));
	}

	private static GoogleIdentity identity(String email, String name, String picture) {
		return new GoogleIdentity("google-sub-1", email, true, name, picture);
	}

	@Test
	void firstLoginCreatesTheAccountWithTermsAcceptanceProof() {
		UserService.LoginResult result = serviceAt(T0)
			.loginWithGoogle(identity("a@example.com", "Alice", "https://img/a"), TermsVersion.CURRENT);

		assertThat(result.newAccount()).isTrue();
		User user = repository.findByGoogleSubject("google-sub-1").orElseThrow();
		assertThat(user.getEmail()).isEqualTo("a@example.com");
		assertThat(user.getDisplayName()).isEqualTo("Alice");
		assertThat(user.getPictureUrl()).isEqualTo("https://img/a");
		assertThat(user.getCreatedAt()).isEqualTo(T0);
		assertThat(user.getLastLoginAt()).isEqualTo(T0);
		assertThat(user.getTermsVersion()).isEqualTo(TermsVersion.CURRENT);
		assertThat(user.getTermsAcceptedAt()).isEqualTo(T0);
	}

	@Test
	void firstLoginWithoutCurrentTermsVersionIsRejectedWithoutCreatingAccount() {
		assertThatThrownBy(() -> serviceAt(T0).loginWithGoogle(identity("a@example.com", "Alice", null), null))
			.isInstanceOf(GoogleLoginException.class)
			.extracting(ex -> ((GoogleLoginException) ex).reason())
			.isEqualTo(GoogleLoginException.Reason.TERMS_NOT_ACCEPTED);

		assertThatThrownBy(() -> serviceAt(T0).loginWithGoogle(identity("a@example.com", "Alice", null), "2026-12-27"))
			.isInstanceOf(GoogleLoginException.class)
			.extracting(ex -> ((GoogleLoginException) ex).reason())
			.isEqualTo(GoogleLoginException.Reason.TERMS_NOT_ACCEPTED);

		assertThat(TermsVersion.CURRENT).isEqualTo("2026-12-28");

		assertThat(repository.count()).isZero();
	}

	@Test
	void nextLoginFindsTheSameAccountAndRefreshesProfileWithoutRequiringTermsAgain() {
		User created = serviceAt(T0)
			.loginWithGoogle(identity("a@example.com", "Alice", "https://img/a"), TermsVersion.CURRENT)
			.user();
		Instant later = T0.plus(3, ChronoUnit.DAYS);

		UserService.LoginResult result = serviceAt(later)
			.loginWithGoogle(identity("a@example.com", "Alice B.", "https://img/b"), null);

		assertThat(result.newAccount()).isFalse();
		assertThat(result.user().getId()).isEqualTo(created.getId());
		User user = repository.findById(created.getId()).orElseThrow();
		assertThat(user.getDisplayName()).isEqualTo("Alice B.");
		assertThat(user.getPictureUrl()).isEqualTo("https://img/b");
		assertThat(user.getCreatedAt()).isEqualTo(T0);
		assertThat(user.getLastLoginAt()).isEqualTo(later);
		assertThat(user.getTermsVersion()).isEqualTo(TermsVersion.CURRENT);
		assertThat(user.getTermsAcceptedAt()).isEqualTo(T0);
	}

	@Test
	void legacyAccountAcceptingCurrentTermsPersistsVersionAndTimestamp() {
		User legacy = repository.saveAndFlush(User.fromGoogle(identity("a@example.com", "Alice", null), T0));
		assertThat(legacy.getTermsVersion()).isNull();
		assertThat(legacy.getTermsAcceptedAt()).isNull();

		Instant later = T0.plus(1, ChronoUnit.DAYS);
		UserService.LoginResult result = serviceAt(later)
			.loginWithGoogle(identity("a@example.com", "Alice", null), TermsVersion.CURRENT);

		assertThat(result.newAccount()).isFalse();
		User refreshed = repository.findById(legacy.getId()).orElseThrow();
		assertThat(refreshed.getTermsVersion()).isEqualTo(TermsVersion.CURRENT);
		assertThat(refreshed.getTermsAcceptedAt()).isEqualTo(later);
	}

	@Test
	void changedEmailStillFindsTheAccountByGoogleSubject() {
		User created = serviceAt(T0)
			.loginWithGoogle(identity("old@example.com", "Alice", null), TermsVersion.CURRENT)
			.user();

		User again = serviceAt(T0.plusSeconds(60))
			.loginWithGoogle(identity("new@example.com", "Alice", null), null)
			.user();

		assertThat(again.getId()).isEqualTo(created.getId());
		assertThat(repository.findById(created.getId()).orElseThrow().getEmail()).isEqualTo("new@example.com");
	}

	@Test
	void twentyLoginsNeverCreateDuplicates() {
		for (int i = 0; i < 20; i++) {
			serviceAt(T0.plusSeconds(i)).loginWithGoogle(identity("a@example.com", "Alice", null), TermsVersion.CURRENT);
		}

		assertThat(repository.count()).isEqualTo(1);
	}

}
