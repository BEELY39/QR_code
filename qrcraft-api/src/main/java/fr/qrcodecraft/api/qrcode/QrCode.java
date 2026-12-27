package fr.qrcodecraft.api.qrcode;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.domain.Persistable;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;

/**
 * QR code enregistré d'un compte utilisateur (table {@code qr_codes}, migration V2).
 *
 * <p>Seuls les champs saisis ({@code payload}, {@code design}) sont persistés en {@code jsonb} ;
 * aucune image QR n'est stockée côté serveur (FR-004).
 */
@Entity
@Table(name = "qr_codes")
public class QrCode implements Persistable<UUID> {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false, updatable = false)
	private UUID userId;

	@Column(name = "short_code", nullable = false, unique = true, updatable = false, length = 8)
	private String shortCode;

	@Column(nullable = false, length = 120)
	private String label;

	@Column(nullable = false, length = 16)
	private String kind;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(nullable = false, columnDefinition = "jsonb")
	private String payload;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(nullable = false, columnDefinition = "jsonb")
	private String design;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@Transient
	private boolean isNew;

	protected QrCode() {
		// Requis par JPA.
	}

	private QrCode(UUID id, UUID userId, String shortCode, String label, QrKind kind, String payload, String design,
			Instant now) {
		this.id = id;
		this.userId = userId;
		this.shortCode = shortCode;
		this.label = label;
		this.kind = kind.value();
		this.payload = payload;
		this.design = design;
		this.createdAt = now;
		this.updatedAt = now;
		this.isNew = true;
	}

	public static QrCode create(UUID id, UUID userId, String shortCode, String label, QrKind kind, String payload,
			String design, Instant now) {
		return new QrCode(id, userId, shortCode, label, kind, payload, design, now);
	}

	/** Met à jour le contenu et le design sans jamais toucher à {@code id}, {@code shortCode} ni {@code createdAt}. */
	public void update(String label, QrKind kind, String payload, String design, Instant now) {
		this.label = label;
		this.kind = kind.value();
		this.payload = payload;
		this.design = design;
		this.updatedAt = now;
	}

	@PostLoad
	@PostPersist
	void markNotNew() {
		this.isNew = false;
	}

	@Override
	public UUID getId() {
		return id;
	}

	@Override
	public boolean isNew() {
		return isNew;
	}

	public UUID getUserId() {
		return userId;
	}

	public String getShortCode() {
		return shortCode;
	}

	public String getLabel() {
		return label;
	}

	public QrKind getKind() {
		return QrKind.fromValue(kind);
	}

	public String getPayload() {
		return payload;
	}

	public String getDesign() {
		return design;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

}
