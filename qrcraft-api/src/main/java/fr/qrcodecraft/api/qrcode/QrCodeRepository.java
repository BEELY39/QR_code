package fr.qrcodecraft.api.qrcode;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/** Accès aux QR codes enregistrés, toujours scopé sur le propriétaire {@code userId} (FR-010). */
public interface QrCodeRepository extends JpaRepository<QrCode, UUID> {

	Page<QrCode> findByUserIdOrderByUpdatedAtDescIdDesc(UUID userId, Pageable pageable);

	Optional<QrCode> findByIdAndUserId(UUID id, UUID userId);

	Optional<QrCode> findByShortCode(String shortCode);

	boolean existsByShortCode(String shortCode);

	long deleteByIdAndUserId(UUID id, UUID userId);

}
