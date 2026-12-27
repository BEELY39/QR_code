-- Feature 016 (Ticket 16.1) : journal des scans anonymes (RGPD : aucune colonne IP).
-- Horodatage UTC en TIMESTAMPTZ, index composite obligatoire sur (qr_code_id, scanned_at DESC),
-- suppression en cascade SQL lors de la suppression du QR code parent.
CREATE TABLE scans (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    qr_code_id   UUID        NOT NULL REFERENCES qr_codes (id) ON DELETE CASCADE,
    scanned_at   TIMESTAMPTZ NOT NULL,
    country_code CHAR(2),
    city         VARCHAR(120),
    os_name      VARCHAR(64),
    device_class VARCHAR(32),
    language     VARCHAR(16)
);

CREATE INDEX idx_scans_qr_code_time
    ON scans (qr_code_id, scanned_at DESC);
