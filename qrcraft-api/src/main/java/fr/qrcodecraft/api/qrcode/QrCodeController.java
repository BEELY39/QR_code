package fr.qrcodecraft.api.qrcode;

import java.net.URI;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

/**
 * Endpoints CRUD des QR codes enregistrés ({@code /api/qr-codes}), protégés par la session
 * QRCraft (contracts/qr-codes-api.md).
 */
@RestController
@RequestMapping("/api/qr-codes")
public class QrCodeController {

	private final QrCodeService service;

	public QrCodeController(QrCodeService service) {
		this.service = service;
	}

	@GetMapping
	public QrCodePageResponse list(
			@AuthenticationPrincipal Jwt jwt,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		return service.list(userId(jwt), page, size);
	}

	@GetMapping("/{id}")
	public QrCodeResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return service.get(userId(jwt), id);
	}

	@PostMapping
	public ResponseEntity<QrCodeResponse> create(
			@AuthenticationPrincipal Jwt jwt,
			@Valid @RequestBody SaveQrCodeRequest request) {
		QrCodeResponse created = service.create(userId(jwt), request);
		return ResponseEntity.created(URI.create("/api/qr-codes/" + created.id())).body(created);
	}

	@PutMapping("/{id}")
	public QrCodeResponse update(
			@AuthenticationPrincipal Jwt jwt,
			@PathVariable UUID id,
			@Valid @RequestBody SaveQrCodeRequest request) {
		return service.update(userId(jwt), id, request);
	}

	@DeleteMapping("/{id}")
	public ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		service.delete(userId(jwt), id);
		return ResponseEntity.noContent().build();
	}

	private static UUID userId(Jwt jwt) {
		return UUID.fromString(jwt.getSubject());
	}

}
