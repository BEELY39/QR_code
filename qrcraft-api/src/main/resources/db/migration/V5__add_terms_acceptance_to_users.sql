-- Feature 023 : preuve d'acceptation Clickwrap des Conditions d'utilisation (version + horodatage UTC).
-- Principe VII (RGPD) : aucune adresse IP n'est stockée ; la preuve repose sur user_id, terms_version et terms_accepted_at.
ALTER TABLE users
    ADD COLUMN terms_version     varchar(32),
    ADD COLUMN terms_accepted_at timestamptz;
