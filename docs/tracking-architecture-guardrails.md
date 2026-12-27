# Rectificatif d'architecture & garde-fous — Tracking QR Codes (QRCraft)

> **Contexte** : `qrcraft-api/` (Spring Boot 4.1.2 / Java 21 / PostgreSQL 17 / Flyway) · **Infrastructure cible** : VPS OVH 4 Go (Dokploy)
> **Objectif** : sécuriser l'implémentation du tracking (Sprint 016), des statistiques SQL (Sprint 017) et du budget mémoire (Sprint 019).
> **Référence commune** : les règles strictes ci-dessous sont également reprises directement dans [`AGENTS.md`](../AGENTS.md) (lu par Claude Code via `CLAUDE.md` et par Antigravity à chaque sprint).

---

## 1. Bilan rapide de l'existant

Le socle déjà en place est sain et protège déjà contre la majorité des erreurs classiques :

- Hibernate verrouillé (`ddl-auto=validate`, `open-in-view=false`) et schéma piloté par Flyway.
- `server.forward-headers-strategy=framework` actif pour lire la vraie IP client derrière Traefik/Dokploy.
- `ScanContextService` déjà codé (Yauaa + DB-IP Lite) avec rejet immédiat de l'IP (conformité RGPD).
- Cache Caffeine `redirect-rules` déjà déclaré (max 10 000 entrées, TTL 5 min).
- Tests d'intégration exécutés sur un vrai PostgreSQL 17 via Testcontainers.

**Vérification immédiate dans le code actuel (26 déc. 2026)** :
- `GeoIpResolver.java` : **déjà conforme** (`@Component` Singleton, un seul `Reader` `MEMORY_MAPPED`, fermé en `@PreDestroy`).
- `DeviceResolver.java` (ligne 38) : **à rectifier dès le Ticket 16.1 / 16.3** — utilise actuellement `.withCache(10_000)` → à ramener à `.withCache(1_000)`.

---

## 2. Les 4 points à rectifier avant / pendant le Sprint 016

### 2.1. Budget RAM (512 Mo) face à l'empreinte de Yauaa

- **Constat** : Avec `-XX:MaxRAMPercentage=75` dans un conteneur limité à 512 Mo, la heap Java dispose de ~384 Mo et le reste du processus (Metaspace, JIT, mémoire native, fichier `.mmdb` mappé) n'a que ~128 Mo. Or, Yauaa consomme déjà ~110 Mo de heap à lui seul.
- **Rectification** :
  - Ramener le cache interne de Yauaa dans `DeviceResolver.java` à **`.withCache(1_000)`** (au lieu de `10_000`).
  - Conserver le `Reader` MaxMind/DB-IP Lite en `@Component` Singleton réutilisé (jamais instancié par requête).
  - Ne pas attendre le Sprint 019 pour mesurer la consommation réelle : exécuter un contrôle `docker stats` sous charge légère dès la fin du Sprint 016. Si la RAM flirte avec la limite, passer le plafond du conteneur à **768 Mo** (largement absorbable sur un VPS de 4 Go) plutôt que risquer des `OOMKilled`.

### 2.2. Dimensionnement du pool asynchrone face à HikariCP (max 5)

- **Constat** : Le pool de connexions PostgreSQL (HikariCP) est plafonné à **5 connexions** (base mutualisée Dokploy). Un pool asynchrone de 2 à 4 threads écrivant des scans peut consommer jusqu'à 80 % des connexions lors d'un pic et bloquer toute l'API (`/api/auth/*`, `/api/qr-codes`, `/api/analytics/*`).
- **Rectification** :
  - **Option A (MVP simple et sûr)** : Brider l'exécuteur dédié aux scans à **1 à 2 threads maximum**, une file bornée (ex. `queueCapacity = 500`) et une politique de rejet `ThreadPoolExecutor.DiscardPolicy` (en cas de pic ou d'attaque, on perd la stat plutôt que de faire tomber la redirection ou la BDD).
  - **Option B (Haute résilience aux pics)** : Empiler les événements dans une `ArrayBlockingQueue` bornée (ex. 1 000 entrées) vidée toutes les 2 à 5 secondes via un seul `JdbcTemplate.batchUpdate()`. Coût garanti : **1 seule connexion HikariCP** quel que soit le trafic.

### 2.3. Extraction synchrone du contexte HTTP & filtrage des bots

- **Constat** : Passer `HttpServletRequest` à une méthode `@Async` est une cause fréquente de bugs/crashs en production car Tomcat recycle l'objet dès l'envoi de la réponse `302`. De plus, les aperçus de liens (WhatsApp, iMessage, Slack) et crawlers polluent la table `scans`.
- **Rectification — Séquence stricte sur `GET /r/{shortCode}`** :
  1. **Thread HTTP (synchrone)** :
     - Résoudre la cible via le cache Caffeine `redirect-rules` (fallback SQL léger).
     - Vérifier que l'URL de redirection utilise uniquement `http://` ou `https://` (protection anti-Open Redirect / `javascript:`).
     - Si la méthode HTTP n'est pas `HEAD`, extraire uniquement un `record` immuable léger : `(qrCodeId, remoteAddr, userAgent, acceptLanguage, Instant.now())`.
     - Soumettre ce `record` à l'exécuteur asynchrone et renvoyer immédiatement **`302 Found`** (jamais `301`).
  2. **Thread asynchrone (arrière-plan)** :
     - Appeler `ScanContextService` pour obtenir `DeviceInfo`, `GeoLocation` et `language`, puis laisser l'IP être collectée (zéro persistance, zéro log) — **jamais sous `@Transactional`**.
     - Si le scan est détecté comme bot (`isBot == true`), ne rien insérer en base.
     - Sinon, insérer la ligne dans `scans` sans relation JPA `@ManyToOne`.

### 2.4. Fuseaux horaires sur les statistiques horaires (Sprint 017)

- **Constat** : Les horodatages sont stockés en UTC (`Instant` / `TIMESTAMPTZ`). Un regroupement SQL naïf (`EXTRACT(HOUR FROM scanned_at)`) décalera les courbes par heure et les « 4 moments de la journée » de 1 h en hiver et 2 h en été pour un utilisateur en France.
- **Rectification** :
  - Accepter un paramètre optionnel `tz` sur `/api/analytics/*` (ex. `Europe/Paris` par défaut), strictement validé côté Java via `ZoneId.of(tz)`.
  - Effectuer les regroupements horaires côté PostgreSQL avec `scanned_at AT TIME ZONE :tz`.

---

## 3. Plan d'exécution découpé — Sprint 016

Découper le Sprint 016 en **3 tickets séquentiels**, chacun validé par `./mvnw clean verify` :

### Ticket 16.1 — Schéma `V3__create_scans.sql` & couche d'écriture
- Créer la migration Flyway `V3__create_scans.sql` :
  - `id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`
  - `qr_code_id UUID NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE`
  - `scanned_at TIMESTAMPTZ NOT NULL`
  - `country_code CHAR(2)`
  - `city VARCHAR(120)`
  - `os_name VARCHAR(64)`
  - `device_class VARCHAR(32)`
  - `language VARCHAR(16)`
  - Index composite obligatoire : `CREATE INDEX idx_scans_qr_code_time ON scans (qr_code_id, scanned_at DESC);`
  - Aucune colonne d'adresse IP.
- Pas d'association Hibernate `@ManyToOne` vers `QrCode` dans l'entité/modèle `Scan` (uniquement `UUID qrCodeId`).

### Ticket 16.2 — Redirection publique `GET /r/{shortCode}` & cache Caffeine
- Autoriser `GET /r/{shortCode}` (et `HEAD /r/{shortCode}`) en public dans `SecurityConfig`.
- Mettre en cache dans `redirect-rules` un `record` minimal `(UUID qrCodeId, String shortCode, QrKind kind, String targetUrl)` — jamais l'entité JPA `QrCode`.
- Ajouter l'éviction explicite du cache (`@CacheEvict` ou `CacheManager`) sur `PUT` et `DELETE` dans `QrCodeService` (clé = `shortCode`).
- Retourner `302 Found` avec header `Location` pour les QR de type `url` (et comportement dédié prévu pour `text`/`wifi`), ou `404` si le `shortCode` est inconnu.

### Ticket 16.3 — Tracking asynchrone & tests d'intégration
- Ramener le cache Yauaa de `DeviceResolver.java` de `10_000` à `1_000`.
- Configurer un bean exécuteur dédié (`scanTrackingExecutor`) borné : `corePoolSize=1`, `maxPoolSize=2`, `queueCapacity=500`, `RejectedExecutionHandler = DiscardPolicy`.
- Brancher le flux `record` → `ScanContextService` → filtrage bot → insertion en base.
- Écrire les tests d'intégration Testcontainers couvrant :
  - Redirection `302` réussie + persistance asynchrone d'1 ligne dans `scans`.
  - Requête `HEAD` → pas d'insertion en base.
  - Requête avec User-Agent de bot → redirection `302` mais `0` insertion en base.
  - Mise à jour/suppression d'un QR code → invalidation effective du cache `redirect-rules`.

---

## 4. Checklist de validation avant de passer au Sprint 017

- [X] Sprints 014 et 015 commités/fusionnés proprement sur `dev`.
- [X] Cache interne de Yauaa vérifié et borné (`<= 1_000`) dans `DeviceResolver.java`.
- [X] Migration `V3__create_scans.sql` validée par Flyway + Testcontainers (avec index `(qr_code_id, scanned_at DESC)`).
- [X] Cache `redirect-rules` stocke uniquement un `record` léger et est invalidé sur `PUT`/`DELETE`.
- [X] Pool async borné (`<= 2` threads + `DiscardPolicy`) vérifié, aucun `HttpServletRequest` passé en async.
- [X] Tests verts sur `302`, bots ignorés, `HEAD` ignorés et zéro IP en base/logs (130 tests `.\mvnw.cmd clean verify` verts).
- [X] Mesure mémoire réelle (`docker stats`) effectuée sur l'image `qrcraft-api/Dockerfile` : **`440.7 MiB / 512 MiB` (86,07 %, boot 9 s, non-root `app`, sans `.mmdb`)** → arbitrage acté à **`768 MiB`** sur Dokploy (voir `docs/dokploy-deployment.md`).
