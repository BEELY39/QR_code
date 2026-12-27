-- Feature 014 : QR codes enregistrés par compte utilisateur.
-- Aucune image QR stockée : uniquement les champs saisis (payload, design) indexés par UUIDv7 et short_code.
CREATE TABLE qr_codes (
    id         uuid         PRIMARY KEY,
    user_id    uuid         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    short_code varchar(8)   NOT NULL,
    label      varchar(120) NOT NULL,
    kind       varchar(16)  NOT NULL,
    payload    jsonb        NOT NULL,
    design     jsonb        NOT NULL,
    created_at timestamptz  NOT NULL,
    updated_at timestamptz  NOT NULL,
    CONSTRAINT uk_qr_codes_short_code UNIQUE (short_code),
    CONSTRAINT chk_qr_codes_kind CHECK (kind IN ('url', 'text', 'wifi'))
);

CREATE INDEX idx_qr_codes_user_updated
    ON qr_codes (user_id, updated_at DESC, id DESC);
