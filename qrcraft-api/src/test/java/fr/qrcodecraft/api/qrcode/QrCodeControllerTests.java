package fr.qrcodecraft.api.qrcode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.matchesRegex;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import fr.qrcodecraft.api.TestcontainersConfiguration;
import fr.qrcodecraft.api.security.TokenService;
import fr.qrcodecraft.api.user.GoogleIdentity;
import fr.qrcodecraft.api.user.User;
import fr.qrcodecraft.api.user.UserRepository;
import jakarta.servlet.http.Cookie;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Tests d'intégration complets de {@code /api/qr-codes} (CRUD, validation, pagination, isolation,
 * immuabilité de la clé courte). Catégorie 3.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class QrCodeControllerTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private QrCodeRepository qrCodeRepository;

	@Autowired
	private TokenService tokenService;

	@Autowired
	private JsonMapper jsonMapper;

	private User alice;

	private User bob;

	@BeforeEach
	void setUp() {
		qrCodeRepository.deleteAll();
		userRepository.deleteAll();
		Instant now = Instant.now();
		alice = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-ctrl-alice", "alice@example.com", true, "Alice", null), now));
		bob = userRepository.save(User.fromGoogle(
				new GoogleIdentity("sub-ctrl-bob", "bob@example.com", true, "Bob", null), now));
	}

	private Cookie sessionFor(User user) {
		return new Cookie("qrcraft_session", tokenService.issue(user.getId().toString(), Map.of()));
	}

	private static String validUrlBody(String label, String url) {
		return """
				{
				  "label": "%s",
				  "kind": "url",
				  "payload": { "kind": "url", "url": "%s" },
				  "design": {
				    "paletteId": "violet-pop",
				    "dotsStyle": "rounded",
				    "dotsColor": { "kind": "single", "color": "#412ce7" },
				    "cornersColor": "#412ce7",
				    "backgroundColor": "#ffffff",
				    "customLogoBase64": null,
				    "frame": {
				      "style": "simple-bottom",
				      "text": "SCAN ME",
				      "font": "Roboto",
				      "frameColor": "#000000",
				      "textColor": "#ffffff"
				    }
				  }
				}
				""".formatted(label, url);
	}

	@Test
	void anonymousRequestsAreRejectedWith401() throws Exception {
		mockMvc.perform(get("/api/qr-codes")).andExpect(status().isUnauthorized());
		mockMvc.perform(post("/api/qr-codes")
				.contentType(MediaType.APPLICATION_JSON)
				.content(validUrlBody("Test", "https://qrcode-craft.fr")))
			.andExpect(status().isUnauthorized());
	}

	@Test
	void createListGetUpdateDeleteFullLifecycle() throws Exception {
		Cookie aliceCookie = sessionFor(alice);

		// 1. CREATE
		MvcResult createdResult = mockMvc.perform(post("/api/qr-codes")
				.cookie(aliceCookie)
				.contentType(MediaType.APPLICATION_JSON)
				.content(validUrlBody("Menu été", "https://monbistro.fr/menu")))
			.andExpect(status().isCreated())
			.andExpect(header().exists("Location"))
			.andExpect(jsonPath("$.id").isNotEmpty())
			.andExpect(jsonPath("$.shortCode").value(matchesRegex("^[0-9A-Za-z]{8}$")))
			.andExpect(jsonPath("$.shortUrl").value(matchesRegex("^https://qrcode-craft\\.fr/r/[0-9A-Za-z]{8}$")))
			.andExpect(jsonPath("$.label").value("Menu été"))
			.andExpect(jsonPath("$.kind").value("url"))
			.andExpect(jsonPath("$.payload.url").value("https://monbistro.fr/menu"))
			.andExpect(jsonPath("$.design.dotsStyle").value("rounded"))
			.andReturn();

		JsonNode created = jsonMapper.readTree(createdResult.getResponse().getContentAsString());
		String id = created.get("id").asString();
		String shortCode = created.get("shortCode").asString();
		String shortUrl = created.get("shortUrl").asString();
		assertThat(shortUrl).isEqualTo("https://qrcode-craft.fr/r/" + shortCode);
		assertThat(createdResult.getResponse().getHeader("Location")).isEqualTo("/api/qr-codes/" + id);

		// 2. READ (liste paginée)
		mockMvc.perform(get("/api/qr-codes").cookie(aliceCookie))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.items.length()").value(1))
			.andExpect(jsonPath("$.items[0].id").value(id))
			.andExpect(jsonPath("$.totalItems").value(1))
			.andExpect(jsonPath("$.page").value(0))
			.andExpect(jsonPath("$.size").value(20));

		// 3. READ (détail)
		mockMvc.perform(get("/api/qr-codes/{id}", id).cookie(aliceCookie))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.shortCode").value(shortCode))
			.andExpect(jsonPath("$.design.frame.text").value("SCAN ME"));

		// 4. UPDATE (changement de type url -> text, shortCode strictement conservé)
		String updateBody = """
				{
				  "label": "Message terrasse",
				  "kind": "text",
				  "payload": { "kind": "text", "content": "Ouvert jusqu'à 23h" },
				  "design": {
				    "paletteId": "sunset-coral",
				    "dotsStyle": "dots",
				    "dotsColor": { "kind": "single", "color": "#b4252d" },
				    "cornersColor": "#fe5b5b",
				    "backgroundColor": "#ffffff",
				    "customLogoBase64": null,
				    "frame": {
				      "style": "none",
				      "text": "",
				      "font": "Roboto",
				      "frameColor": "#000000",
				      "textColor": "#ffffff"
				    }
				  }
				}
				""";

		mockMvc.perform(put("/api/qr-codes/{id}", id)
				.cookie(aliceCookie)
				.contentType(MediaType.APPLICATION_JSON)
				.content(updateBody))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.id").value(id))
			.andExpect(jsonPath("$.shortCode").value(shortCode))
			.andExpect(jsonPath("$.shortUrl").value(shortUrl))
			.andExpect(jsonPath("$.label").value("Message terrasse"))
			.andExpect(jsonPath("$.kind").value("text"))
			.andExpect(jsonPath("$.payload.content").value("Ouvert jusqu'à 23h"))
			.andExpect(jsonPath("$.design.dotsStyle").value("dots"));

		// 5. DELETE
		mockMvc.perform(delete("/api/qr-codes/{id}", id).cookie(aliceCookie))
			.andExpect(status().isNoContent());

		mockMvc.perform(get("/api/qr-codes/{id}", id).cookie(aliceCookie))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.error").value("qr_code_not_found"));
	}

	@Test
	void otherAccountGets404OnGetUpdateAndDelete() throws Exception {
		Cookie aliceCookie = sessionFor(alice);
		Cookie bobCookie = sessionFor(bob);

		MvcResult createdResult = mockMvc.perform(post("/api/qr-codes")
				.cookie(aliceCookie)
				.contentType(MediaType.APPLICATION_JSON)
				.content(validUrlBody("Privé Alice", "https://alice.example")))
			.andExpect(status().isCreated())
			.andReturn();

		String id = jsonMapper.readTree(createdResult.getResponse().getContentAsString()).get("id").asString();

		mockMvc.perform(get("/api/qr-codes").cookie(bobCookie))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.items.length()").value(0));

		mockMvc.perform(get("/api/qr-codes/{id}", id).cookie(bobCookie))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.error").value("qr_code_not_found"));

		mockMvc.perform(put("/api/qr-codes/{id}", id)
				.cookie(bobCookie)
				.contentType(MediaType.APPLICATION_JSON)
				.content(validUrlBody("Hack", "https://evil.example")))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.error").value("qr_code_not_found"));

		mockMvc.perform(delete("/api/qr-codes/{id}", id).cookie(bobCookie))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.error").value("qr_code_not_found"));
	}

	@Test
	void invalidInputAndMalformedUuidReturn400InvalidRequest() throws Exception {
		Cookie aliceCookie = sessionFor(alice);

		mockMvc.perform(post("/api/qr-codes")
				.cookie(aliceCookie)
				.contentType(MediaType.APPLICATION_JSON)
				.content(validUrlBody("   ", "https://ok.example")))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error").value("invalid_request"));

		mockMvc.perform(post("/api/qr-codes")
				.cookie(aliceCookie)
				.contentType(MediaType.APPLICATION_JSON)
				.content(validUrlBody("Bad scheme", "javascript:alert(1)")))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error").value("invalid_request"));

		mockMvc.perform(get("/api/qr-codes/pas-un-uuid").cookie(aliceCookie))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error").value("invalid_request"));

		mockMvc.perform(get("/api/qr-codes/{id}", UUID.randomUUID()).cookie(aliceCookie))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.error").value("qr_code_not_found"));
	}

	@Test
	void pageSizeIsCappedAt50() throws Exception {
		mockMvc.perform(get("/api/qr-codes?page=0&size=500").cookie(sessionFor(alice)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.size").value(50));
	}

}
