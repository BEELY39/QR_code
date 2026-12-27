package fr.qrcodecraft.api.scan;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

/** Accès aux enregistrements de scans anonymes (Ticket 16.1). */
public interface ScanRepository extends JpaRepository<Scan, Long> {

	long countByQrCodeId(UUID qrCodeId);

	List<Scan> findByQrCodeIdOrderByScannedAtDesc(UUID qrCodeId);

}
