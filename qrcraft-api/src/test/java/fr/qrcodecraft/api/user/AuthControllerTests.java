package fr.qrcodecraft.api.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.convention.TestBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import fr.qrcodecraft.api.TestcontainersConfiguration;
import fr.qrcodecraft.api.security.TestGoogleKeys;

/**
 * US1 / US4 — {@code POST /api/auth/google} : création avec preuve Clickwrap CGU, connexion,
 * cookie de session, refus de toute preuve invalide ou CGU non acceptées sans toucher aux comptes.
 * Catégorie 3.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class AuthControllerTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository repository;

	/** Remplace le décodeur Google réel par celui de la clé de test, hors ligne. */
	@TestBean(name = "googleIdTokenDecoder", methodName = "testGoogleDecoder")
	private JwtDecoder googleIdTokenDecoder;

	static JwtDecoder testGoogleDecoder() {
		return TestGoogleKeys.decoder();
	}

	@BeforeEach
	void emptyUsers() {
		repository.deleteAll();
	}

	@AfterEach
	void googleBackOnline() {
		TestGoogleKeys.setUnavailable(false);
	}

	private ResultActions login(String credential) throws Exception {
		return login(credential, TermsVersion.CURRENT);
	}

	private ResultActions login(String credential, String termsVersion) throws Exception {
		String body;
		if (credential == null) {
			body = "{}";
		}
		else if (termsVersion == null) {
			body = "{\"credential\":\"" + credential + "\"}";
		}
		else {
			body = "{\"credential\":\"" + credential + "\",\"termsVersion\":\"" + termsVersion + "\"}";
		}
		return mockMvc.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON).content(body));
	}

	@Test
	void firstLoginCreatesAccountPersistsTermsProofAndSetsSessionCookie() throws Exception {
		MvcResult result = login(TestGoogleKeys.validToken("sub-1", "a@example.com"), TermsVersion.CURRENT)
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.newAccount").value(true))
			.andExpect(jsonPath("$.user.email").value("a@example.com"))
			.andExpect(jsonPath("$.user.displayName").value("Prénom Nom"))
			.andExpect(jsonPath("$.user.id").isNotEmpty())
			.andExpect(jsonPath("$.user.termsVersion").value(TermsVersion.CURRENT))
			.andExpect(jsonPath("$.user.termsAcceptedAt").isNotEmpty())
			.andReturn();

		String setCookie = result.getResponse().getHeader(HttpHeaders.SET_COOKIE);
		assertThat(setCookie).startsWith("qrcraft_session=")
			.contains("HttpOnly", "Secure", "SameSite=Strict", "Path=/api", "Max-Age=604800");
		String token = setCookie.substring("qrcraft_session=".length(), setCookie.indexOf(';'));
		assertThat(token).isNotBlank();
		assertThat(result.getResponse().getContentAsString()).doesNotContain(token);
		assertThat(repository.count()).isEqualTo(1);
		User saved = repository.findByGoogleSubject("sub-1").orElseThrow();
		assertThat(saved.getTermsVersion()).isEqualTo(TermsVersion.CURRENT);
		assertThat(saved.getTermsAcceptedAt()).isNotNull();
	}

	@Test
	void firstLoginWithoutTermsVersionIsRejectedWithTermsNotAccepted() throws Exception {
		MvcResult result = login(TestGoogleKeys.validToken("sub-1", "a@example.com"), null)
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error").value("terms_not_accepted"))
			.andReturn();

		assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
		assertThat(repository.count()).isZero();
	}

	@Test
	void firstLoginWithOutdatedTermsVersionIsRejectedWithTermsNotAccepted() throws Exception {
		MvcResult result = login(TestGoogleKeys.validToken("sub-1", "a@example.com"), "2026-12-27")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error").value("terms_not_accepted"))
			.andReturn();

		assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
		assertThat(repository.count()).isZero();
	}

	@Test
	void secondLoginIsNotANewAccountAndDoesNotRequireTermsVersion() throws Exception {
		login(TestGoogleKeys.validToken("sub-1", "a@example.com"), TermsVersion.CURRENT).andExpect(status().isOk());

		login(TestGoogleKeys.validToken("sub-1", "a@example.com"), null)
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.newAccount").value(false))
			.andExpect(jsonPath("$.user.termsVersion").value(TermsVersion.CURRENT));
		assertThat(repository.count()).isEqualTo(1);
	}

	@Test
	void missingCredentialIsABadRequest() throws Exception {
		login(null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("invalid_request"));
		login("").andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("invalid_request"));
		assertThat(repository.count()).isZero();
	}

	@Test
	void tokenSignedByAnotherKeyIsRejected() throws Exception {
		assertInvalidGoogleToken(TestGoogleKeys.tokenSignedByOtherKey("sub-1", "a@example.com"));
	}

	@Test
	void tokenForAnotherApplicationIsRejected() throws Exception {
		assertInvalidGoogleToken(TestGoogleKeys.token(claims(true), "autre-client.apps.googleusercontent.com",
				TestGoogleKeys.ISSUER, Instant.now().plusSeconds(600)));
	}

	@Test
	void tokenFromAnotherIssuerIsRejected() throws Exception {
		assertInvalidGoogleToken(TestGoogleKeys.token(claims(true), TestGoogleKeys.CLIENT_ID, "https://evil.example.com",
				Instant.now().plusSeconds(600)));
	}

	@Test
	void expiredTokenIsRejected() throws Exception {
		assertInvalidGoogleToken(TestGoogleKeys.token(claims(true), TestGoogleKeys.CLIENT_ID, TestGoogleKeys.ISSUER,
				Instant.now().minusSeconds(3600)));
	}

	@Test
	void malformedTokenIsRejected() throws Exception {
		assertInvalidGoogleToken("pas-un-jeton");
	}

	@Test
	void unverifiedEmailIsForbidden() throws Exception {
		login(TestGoogleKeys.token(claims(false), TestGoogleKeys.CLIENT_ID, TestGoogleKeys.ISSUER, Instant.now().plusSeconds(600)))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.error").value("email_not_verified"));
		assertThat(repository.count()).isZero();
	}

	@Test
	void missingEmailVerifiedClaimIsForbidden() throws Exception {
		login(TestGoogleKeys.token(Map.of("sub", "sub-1", "email", "a@example.com"), TestGoogleKeys.CLIENT_ID,
				TestGoogleKeys.ISSUER, Instant.now().plusSeconds(600)))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.error").value("email_not_verified"));
		assertThat(repository.count()).isZero();
	}

	@Test
	void unreachableGoogleKeysGiveServiceUnavailable() throws Exception {
		TestGoogleKeys.setUnavailable(true);

		login(TestGoogleKeys.validToken("sub-1", "a@example.com"))
			.andExpect(status().isServiceUnavailable())
			.andExpect(jsonPath("$.error").value("google_unavailable"));
		assertThat(repository.count()).isZero();
	}

	@Test
	void logoutClearsTheSessionCookie() throws Exception {
		MvcResult result = mockMvc.perform(post("/api/auth/logout")).andExpect(status().isNoContent()).andReturn();

		assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).startsWith("qrcraft_session=;")
			.contains("Max-Age=0", "Path=/api", "HttpOnly", "SameSite=Strict");
	}

	@Test
	void logoutWithASessionAlsoClearsIt() throws Exception {
		String setCookie = login(TestGoogleKeys.validToken("sub-1", "a@example.com"), TermsVersion.CURRENT)
			.andReturn()
			.getResponse()
			.getHeader(HttpHeaders.SET_COOKIE);
		String token = setCookie.substring("qrcraft_session=".length(), setCookie.indexOf(';'));

		MvcResult result = mockMvc.perform(post("/api/auth/logout").cookie(new jakarta.servlet.http.Cookie("qrcraft_session", token)))
			.andExpect(status().isNoContent())
			.andReturn();
		assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).contains("Max-Age=0");
	}

	private void assertInvalidGoogleToken(String credential) throws Exception {
		MvcResult result = login(credential)
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.error").value("invalid_google_token"))
			.andReturn();
		assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
		assertThat(repository.count()).isZero();
	}

	private static Map<String, Object> claims(boolean emailVerified) {
		return Map.of("sub", "sub-1", "email", "a@example.com", "email_verified", emailVerified, "name", "Alice");
	}

}
