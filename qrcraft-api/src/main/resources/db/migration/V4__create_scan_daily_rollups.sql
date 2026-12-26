-- Feature 017 (Ticket 17.1) : agrégats journaliers pour la rétention au-delà de 12 mois.
-- Permet de purger les scans détaillés anciens tout en conservant les totaux par jour.
CREATE TABLE scan_daily_rollups (
    qr_code_id UUID   NOT NULL REFERENCES qr_codes (id) ON DELETE CASCADE,
    scan_date  DATE   NOT NULL,
    scan_count BIGINT NOT NULL CHECK (scan_count >= 0),
    PRIMARY KEY (qr_code_id, scan_date)
);
