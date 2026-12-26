package fr.qrcodecraft.api.scan;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Enregistrement d'un scan anonyme d'un QR code dynamique (Ticket 16.1).
 *
 * <p>Garanties d'architecture et RGPD :
 * <ul>
 *   <li>Aucune colonne ni champ d'adresse IP.</li>
 *   <li>Aucune association JPA {@code @ManyToOne} vers {@code QrCode} : seul l'UUID
 *       {@code qr_code_id} est stocké avec contrainte SQL {@code ON DELETE CASCADE}.</li>
 *   <li>Horodatage exclusivement en {@link Instant} UTC ({@code TIMESTAMPTZ}).</li>
 * </ul>
 */
@Entity
@Table(name = "scans")
public class Scan {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "qr_code_id", nullable = false, updatable = false)
	private UUID qrCodeId;

	@Column(name = "scanned_at", nullable = false, updatable = false)
	private Instant scannedAt;

	@JdbcTypeCode(SqlTypes.CHAR)
	@Column(name = "country_code", length = 2, columnDefinition = "char(2)")
	private String countryCode;

	@Column(name = "city", length = 120)
	private String city;

	@Column(name = "os_name", length = 64)
	private String osName;

	@Column(name = "device_class", length = 32)
	private String deviceClass;

	@Column(name = "language", length = 16)
	private String language;

	protected Scan() {
	}

	private Scan(UUID qrCodeId, Instant scannedAt, String countryCode, String city, String osName, String deviceClass,
			String language) {
		this.qrCodeId = Objects.requireNonNull(qrCodeId, "qrCodeId est obligatoire");
		this.scannedAt = Objects.requireNonNull(scannedAt, "scannedAt est obligatoire");
		this.countryCode = countryCode;
		this.city = city;
		this.osName = osName;
		this.deviceClass = deviceClass;
		this.language = language;
	}

	public static Scan record(UUID qrCodeId, Instant scannedAt, String countryCode, String city, String osName,
			String deviceClass, String language) {
		return new Scan(qrCodeId, scannedAt, countryCode, city, osName, deviceClass, language);
	}

	public Long getId() {
		return id;
	}

	public UUID getQrCodeId() {
		return qrCodeId;
	}

	public Instant getScannedAt() {
		return scannedAt;
	}

	public String getCountryCode() {
		return countryCode;
	}

	public String getCity() {
		return city;
	}

	public String getOsName() {
		return osName;
	}

	public String getDeviceClass() {
		return deviceClass;
	}

	public String getLanguage() {
		return language;
	}

}
