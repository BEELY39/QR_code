# Instructions pour les agents (Claude Code, Antigravity)

Ce fichier est **la source commune** des deux agents. `CLAUDE.md` ne fait que l'importer.
Toute décision qui conditionne la suite du travail s'écrit ici, dans la constitution ou dans la spec
de la feature, jamais uniquement dans la mémoire privée d'un agent (constitution, principe VIII).

## Le projet

QRCraft : générateur de QR codes personnalisés (SVG vectoriel), site public prérendu, et bientôt un
espace connecté (QR dynamiques, campagnes, statistiques de scan).

| Dossier | Contenu |
|---|---|
| `frontend/` | Angular 21 standalone + Signals, SSR/SSG, Tailwind v4, tests Vitest via `ng test` |
| `qrcraft-api/` | Back-end Spring Boot 4.1 / Java 21 / Maven (socle 012, authentification 013) |
| `specs/NNN-*/` | Artefacts Spec Kit par feature : `spec.md`, `plan.md`, `tasks.md`, `contracts/`, `checklists/` |
| `.specify/` | Constitution (`memory/constitution.md`), gabarits et scripts Spec Kit, communs aux deux agents |
| `.claude/skills/`, `.agents/skills/` | Commandes Spec Kit de Claude Code et d'Antigravity, même version, mêmes noms |
| `modul_test/qrcraft-design-handoff/` | Maquettes de la refonte ; `models/stats.models.ts` = forme des réponses d'API attendues |

## Règles qui priment

**Lire `.specify/memory/constitution.md` avant toute spec, tout plan ou tout code.** En résumé :

- QR statiques générés à 100 % dans le navigateur ; le back-end ne sert qu'au dynamique (redirection
  `/r/{shortCode}`, comptes, campagnes, statistiques).
- Angular : tout élément créé via `ng generate` ; découpage service / smart / dumb ; pas de `any`.
- Génération par CLI et cycle de sprint (tests → code → build → tests) : voir « Directives de
  développement » ci-dessous — elles priment.
- Styles : Tailwind v4 et les tokens `qc-*` de `frontend/src/styles.css` ; CSS natif en dernier recours.
- Back-end : controller → service → repository, DTO en records, Flyway seul maître du schéma, pool
  Postgres à 5, threads virtuels, caches bornés, seul `/actuator/health` exposé, secrets en variables
  d'environnement, **adresse IP jamais stockée ni journalisée**.
- Toute dépendance non listée dans la constitution exige d'abord un amendement (`/speckit-constitution`).

## Commandes

Front-end, depuis `frontend/` :

- `npm start` : serveur de développement (port 4200)
- `npm run lint` : contrôle de typage
- `npm run test:ci` : tests (ne pas lancer `npx vitest` directement : les globals ne sont pas chargés)
- `npm run build` : build et prérendu des routes

Back-end, depuis `qrcraft-api/` (Docker Desktop démarré pour les tests de base de données) :

- `./mvnw test` (ou `mvnw.cmd test` sous PowerShell)
- `./mvnw spring-boot:run` (port 8081 ; le site de dev, `npm start`, l'appelle sur `http://localhost:8081`)

## Workflow Spec Kit

`/speckit-specify` → `/speckit-clarify` (facultatif) → `/speckit-plan` → `/speckit-tasks` →
**`/speckit-taskstoissues` (obligatoire)** → `/speckit-implement`. La feature active est indiquée par
`.specify/feature.json`.

- **Enchaînement continu après clarification** : dès que les questions de clarification sont
  tranchées (ou s'il n'y en a aucune), l'agent **enchaîne directement** les étapes suivantes du
  sprint (`plan` → `tasks` → **`taskstoissues`** → `implement`, build et tests inclus) sans marquer
  de pause ni demander de feu vert intermédiaire. Seules les actions Git/GitHub soumises à accord
  explicite (push, fusion de PR, fermeture d'issues) attendent la validation de l'utilisateur.
- **Traçabilité GitHub avant le code** : aucune implémentation ne démarre tant que le jalon
  (milestone), l'epic et les issues GitHub de la feature n'ont pas été créés et reportés dans le
  tableau « Suivi GitHub » de `tasks.md` (en français pur UTF-8, via script Node.js sous Windows
  pour éviter toute corruption d'accents).

**Reprise par l'autre agent** : l'avancement se lit dans `specs/NNN-*/tasks.md`. Cocher chaque tâche dès
qu'elle est terminée ; l'agent qui reprend part des cases non cochées et ne refait pas les autres.

## Directives de développement (règles de l'utilisateur, prioritaires)

### Génération par CLI — aucune création manuelle quand un générateur existe

- Tout squelette (composant, service, contrôleur, entité, garde, intercepteur, classe de test…) est
  **généré par le CLI officiel** quand il en existe un ; on édite ensuite le fichier généré pour y
  mettre la logique. Création à la main (éditeur, `touch`…) interdite dans ce cas.
- **Exception** : création manuelle tolérée uniquement quand aucun générateur ne couvre ce type de
  fichier (fichier de configuration spécifique, DTO simple, migration SQL…).
- Avant de créer un fichier, vérifier les générateurs disponibles dans le projet.

Générateurs disponibles (vérifié le 2026-11-14) :

| Projet | Générateur | Usage |
|---|---|---|
| `frontend/` | Angular CLI 21.2 (`npx ng generate …`) | composants, services, gardes, intercepteurs, directives, pipes, environnements — **toujours** |
| `qrcraft-api/` | aucun générateur de classe installé (ni Spring Boot CLI, ni JHipster, ni Yeoman ; le wrapper Maven ne génère pas de classe isolée) | **exception** : classes Java (entités, repositories, services, contrôleurs, DTO, tests) et migrations Flyway créées à la main, dans les paquets existants et selon leurs conventions |

Si un générateur Java est ajouté au projet un jour, il devient obligatoire et ce tableau est mis à jour.

### Cycle d'un sprint — ordre impératif, aucune étape sautée

1. **Squelettes et tests (avant le code)** : générer par CLI les fichiers nécessaires, puis écrire les
   tests unitaires (logique métier) et d'intégration (`@SpringBootTest`, `@WebMvcTest`, tests de
   composants) **directement à partir de la spec Spec Kit**. Ces tests définissent le comportement
   attendu avant toute implémentation (pas de phase « rouge » artificielle).
2. **Code** : implémenter la fonctionnalité dans les fichiers générés jusqu'à satisfaire la spec, en
   respectant l'architecture et les conventions.
3. **Build — bloquant** : lancer le build. En échec (compilation, typage, packaging) : **interdit** de
   lancer les tests ou de passer à la suite ; corriger le code et relancer jusqu'au succès complet.
4. **Tests — bloquant** : lancer toute la suite (unitaires + intégration) pour vérifier que
   l'implémentation fonctionne. En cas d'échec, corriger le code, relancer le build (étape 3), puis
   les tests (étape 4). Tout vert : sprint validé.

#### Immutabilité des tests (règle anti-biais)

- Les tests écrits à l'étape 1 forment le **contrat de validation** du sprint : ils sont **gelés** dès
  le passage à l'étape 2.
- À l'étape 4, si un test échoue, c'est que l'implémentation a un défaut : **on corrige le code, jamais
  le test pour le faire passer**.
- Strictement interdit : assouplir une assertion, supprimer un cas limite, désactiver un test
  (`@Disabled`, `.skip`) ou réécrire un test pour coller au comportement du code produit.
- **Seule exception** : une erreur manifeste dans le test lui-même (faute de syntaxe/setup, ou
  contradiction avérée avec la spec). Dans ce cas, l'agent le **signale et le justifie explicitement**
  à l'utilisateur avant toute modification.

| Projet | Étape 3 — build | Étape 4 — tests |
|---|---|---|
| `qrcraft-api/` | `./mvnw clean package -DskipTests` | `./mvnw clean verify` (Docker Desktop démarré) |
| `frontend/` | `npm run lint && npm run build` (typage puis build) | `npm run test:ci` |

Sous PowerShell, `./mvnw` → `.\mvnw.cmd`. Le projet utilise le wrapper Maven : `mvn` n'est pas
installé globalement.

### Verrouillage entre sprints

Tant que le build ou les tests du sprint en cours ne sont pas au vert, il est **interdit** de démarrer
un nouveau sprint ou d'initialiser une nouvelle spécification. La boucle complète
(CLI + tests → code → build → tests) est répétée intégralement à chaque sprint.

Dans `tasks.md`, les tâches de génération et de test d'une story précèdent toujours ses tâches
d'implémentation, et chaque story se clôt par build puis tests.

### Règles strictes — Redirection, Tracking & Analytics (Sprints 016–017)

Plan détaillé, justification et checklist complète dans [`docs/tracking-architecture-guardrails.md`](docs/tracking-architecture-guardrails.md).

1. **Redirection HTTP (`GET /r/{shortCode}`)** :
   - Toujours retourner `302 Found` (jamais `301`).
   - Valider que l'URL de destination commence par `http://` ou `https://` (anti-Open Redirect / `javascript:`).
   - Le cache Caffeine `redirect-rules` ne doit stocker qu'un `record` léger (`qrCodeId`, `shortCode`, `kind`, `targetUrl`) — interdiction de cacher une entité JPA.
   - Invalider l'entrée du cache `redirect-rules` à chaque `PUT` ou `DELETE` dans `QrCodeService` (clé = `shortCode`).

2. **Asynchrone & Protection de HikariCP (max 5 connexions)** :
   - Ne jamais passer `HttpServletRequest` à une méthode `@Async`. Extraire un `record` immuable (`qrCodeId`, `remoteAddr`, `userAgent`, `acceptLanguage`, `scannedAt`) avant de déléguer.
   - Utiliser un exécuteur dédié strictement borné (`maxPoolSize <= 2`, file bornée ex. `500`, `DiscardPolicy`) ou un buffer borné vidé par `JdbcTemplate.batchUpdate()`.
   - Ne jamais englober le parsing Yauaa/MaxMind dans une annotation `@Transactional`.

3. **RGPD & Qualité des données** :
   - Ne jamais persister ni journaliser l'adresse IP client.
   - Ignorer les requêtes `HEAD` et ne pas enregistrer les scans identifiés comme bots par `ScanContextService`.
   - Pas de relation JPA `@ManyToOne` sur `Scan` : stocker uniquement `qr_code_id` (`UUID`) avec clé étrangère SQL `ON DELETE CASCADE`.
   - Horodatages stockés exclusivement en `java.time.Instant` (`TIMESTAMPTZ` UTC). Index composite obligatoire sur `(qr_code_id, scanned_at DESC)`.

4. **Statistiques & Performance (Sprint 017)** :
   - Interdiction absolue d'utiliser `findAll()` ou des `.stream()` Java sur la table `scans`.
   - Toutes les agrégations (horaires, jours, pays, villes, OS, appareils) doivent être exécutées en SQL (`GROUP BY`, `DATE_TRUNC`, `AT TIME ZONE :tz` avec `ZoneId.of(tz)` validé côté Java, `Europe/Paris` par défaut) et projetées directement dans des Java `record` (DTO).

5. **Mémoire & Conteneur** :
   - Garder le cache interne de Yauaa borné (`<= 1 000` entrées dans `DeviceResolver.java`) et `Reader` (MaxMind/DB-IP) en `@Component` Singleton (`GeoIpResolver.java`).
   - Conserver `-XX:MaxRAMPercentage=75.0` dans le `Dockerfile` et valider l'empreinte réelle via `docker stats` dès la fin du Sprint 016 (arbitrage 512 Mo vs 768 Mo).

## Conventions de travail

- Langue : français pour les échanges, les specs, les commits et les PR.
- Git : jamais de travail direct sur `main` ; une branche par feature (`feat/NNN-nom`) ; PR en fin de
  sprint. Messages de commit au format `type(portée): description`.
- GitHub : issues réelles avec priorité (`priority: P1-critique`, …), type (`type: …`), domaine
  (`area: …`) et jalon de la feature ; la PR reprend ces étiquettes et ferme ses issues (`Closes #n`).
- Ne pas fermer d'issue, fusionner une PR ni pousser sans accord explicite de l'utilisateur.

## État courant

- **011 — Refonte design public** : implémentée sur `feat/011-refonte-design-landing`, PR
  [#210](https://github.com/BEELY39/QR_code/pull/210) **fusionnée dans `main`**. Tâches restantes dans
  `specs/011-refonte-design-landing/tasks.md` (T066, T068, T073 – T076, T080).
- **012 — Socle back-end** : PR [#226](https://github.com/BEELY39/QR_code/pull/226) **fusionnée dans
  `dev`** (issues #211 – #218 fermées). Caffeine, `maxmind-db` 4.2.0, Yauaa 8.3.0, Testcontainers 2,
  `spring-boot-docker-compose`. Mode d'emploi : `qrcraft-api/README.md`.
- **013 — Authentification Google** : PR [#227](https://github.com/BEELY39/QR_code/pull/227)
  **fusionnée dans `dev`**. Connexion par **fenêtre Google** (Google uniquement, session 7 jours
  dans le cookie `qrcraft_session` `HttpOnly` / `SameSite=Strict` / `Path=/api`), `POST /api/auth/google`,
  `GET /api/me`, `POST /api/auth/logout`, table `users` (`V1`), `/connexion`, `/inscription`, `/app`.
  Issues #219 – #225 encore ouvertes sur GitHub (fusion sur `dev`, pas encore `main`).
- **014 — CRUD des QR codes enregistrés** : **fusionnée dans `dev`** (poussée sur `origin/dev`).
  Migration `V2__create_qr_codes.sql`, API REST `/api/qr-codes` (UUIDv7 + clé courte Base62 8 car.).
  Issues #229 – #232, epic #228.
- **015 — Refonte visuelle organique (Stitch)** : **fusionnée dans `dev`** (poussée sur `origin/dev`).
  Intégration pixel-perfect des 4 maquettes `modul_test/stitch_redesign_organique_qr_code_craft/` :
  tokens organiques Tailwind v4 + polices (`Plus Jakarta Sans`, `Instrument Sans`, `Geist Mono`),
  `OrganicWaveComponent`, `/connexion` & `/inscription`, `/` avec Studio 3 colonnes arrondies
  responsive, et `/app` plein cadre épuré orienté analytique (`AppTopbarComponent`, 4 KPI,
  `AnalyticsCurveCardComponent`, `AnalyticsInsightsRowComponent`, table CRUD réelle). Modules figés
  inventoriés dans [`docs/dashboard-dynamic-modules.md`](docs/dashboard-dynamic-modules.md).
  Jalon n° 5, epic #233, issues #234 – #237.
- **016 — Redirection publique & Tracking asynchrone des scans** : **fusionnée dans `dev`**
  (poussée sur `origin/dev`). Migration `V3__create_scans.sql` (index `(qr_code_id, scanned_at DESC)`,
  `ON DELETE CASCADE`, zéro IP, zéro `@ManyToOne`), `GET/HEAD /r/{shortCode}` (`302 Found`,
  anti-Open Redirect, cache Caffeine `redirect-rules` sur `RedirectRule` léger + éviction
  `PUT`/`DELETE`), `DeviceResolver` borné à `1 000` entrées, exécuteur async `scanTrackingExecutor`
  borné (`maxPoolSize=2`, file `500`, `DiscardPolicy`), filtrage `HEAD`/bots. Jalon n° 6, epic #241,
  issues #238 – #240.
- **017 — Agrégations SQL & Dynamisation des statistiques (`/app`)** : PR
  [#246](https://github.com/BEELY39/QR_code/pull/246) **fusionnée dans `dev`** (`f234704`).
  Migration `V4__create_scan_daily_rollups.sql`, `AnalyticsRepository` 100 % SQL `GROUP BY` +
  `AT TIME ZONE :tz` (zéro `findAll()` en RAM), `AnalyticsService` (validation stricte `ZoneId.of(tz)`),
  `GET /api/analytics/overview` et `GET /api/analytics/export?format=csv` (UTF-8 RGPD sans IP),
  `DashboardAnalyticsService` généré via Angular CLI, dynamisation des 12 modules de `/app`,
  liens courts cliquables (`QRCRAFT_PUBLIC_BASE_URL`) et accès mobile LAN (`allowedHosts` dev).
  Jalon n° 7, epic #245, issues #242 – #244.
- **019 — Préparation production Dokploy, Netlify, CI & conformité RGPD/LCEN** : PR
  [#251](https://github.com/BEELY39/QR_code/pull/251) (vers `dev`) puis release PR
  [#252](https://github.com/BEELY39/QR_code/pull/252) **fusionnée dans `main`** et **en production**
  sur `https://qrcode-craft.fr`, `https://api.qrcode-craft.fr` et `https://r.qrcode-craft.fr`
  (Dokploy `768 MiB`, `MAVEN_OPTS="-Xmx384m -XX:+UseSerialGC"`, DB-IP Lite `.mmdb` 120 Mo).
  Jalon n° 8, epic #250, issues #247 – #249 fermées.
- **020 & 021 — Audience pays avec drapeaux natifs & CD automatique Dokploy** : PR
  [#258](https://github.com/BEELY39/QR_code/pull/258) **fusionnée dans `main`** (`c1bff3d`) et
  **en production**. Utilitaire pur `country-format.ts` (drapeaux Unicode ISO-2 +
  `Intl.DisplayNames(['fr'])`, 0 dépendance npm), infobulle détaillée au survol/focus de la carte
  « Audience principale », accord `1 scan` / `N scans`, et job CD `deploy-backend` dans
  `.github/workflows/ci.yml` (`DOKPLOY_WEBHOOK_URL` + healthcheck `/actuator/health`).
  Jalon n° 9, epic #255, issues #253 – #254 fermées.
- **022 — Courbe horaire 24 h complète (`00 h` → `22 h`) & CD Dokploy opérationnel** : PR
  [#262](https://github.com/BEELY39/QR_code/pull/262) et PR
  [#264](https://github.com/BEELY39/QR_code/pull/264) **fusionnées dans `main`** et **en production**
  (12 tranches chronologiques de 2 h `00 h` → `22 h`, webhook CD Dokploy via
  `https://panel.qrcode-craft.fr` avec `X-GitHub-Event: push` + vérification `HTTP 200`).
  Jalon n° 10, epic #260, issue #259 fermées.
- **023 — Conditions d'utilisation, licence commerciale à paliers & preuve Clickwrap** : PR
  [#270](https://github.com/BEELY39/QR_code/pull/270) (`dev`) et PR
  [#271](https://github.com/BEELY39/QR_code/pull/271) (`main`) **fusionnées et en production**
  (page SSG `/conditions-utilisation`, Clickwrap `/inscription`, Flyway V5 `terms_version` &
  `terms_accepted_at` sans IP). Jalon n° 11, epic #268, issues #265 – #267 et #269 fermées.
- **024 — Refonte CGU sur budget campagne (> 50 k€ HT) & sponsoring (> 100 k€ HT) — forfait 500 € HT** :
  PR [#275](https://github.com/BEELY39/QR_code/pull/275) (`dev`) et PR
  [#276](https://github.com/BEELY39/QR_code/pull/276) (`main`) **fusionnées et en production**
  (CGU `2026-12-28`, art. 1163 C. civ., Loi Influenceurs 2026, QR statique `ISO/IEC 18004` vs QR
  dynamique `25 000 scans / mois`). Jalon n° 12, epic #274, issues #272 – #273 fermées.
- **025 — 6 nouveaux types de QR codes statiques dans le Studio (`vCard`, `E-mail`, `SMS`, `Téléphone`, `Localisation`, `Événement`)** :
  implémentée localement sur `feat/025-types-qr-studio-statiques` (63/63 fichiers, 290/290 tests
  Vitest, lint + build SSG verts). Studio public (`/`) enrichi à 9 types 100 % navigateur (sans
  Facebook), formatters purs RFC 2426 / `mailto:` / `SMSTO:` / `tel:` / `geo:` / RFC 5545 `VEVENT`,
  6 composants Dumb générés via Angular CLI (`vcard-form` multi-téléphones, `email-form`, `sms-form`,
  `phone-form`, `location-form`, `event-form`), et espace connecté `/app` strictement verrouillé à la
  compilation sur `TrackedInputMode` (`url` | `text` | `wifi`).
  Jalon n° 13, epic #280, issues #277 – #279.
- **Suite prévue** : validation/PR du Sprint 025 vers `dev` puis `main`, puis **Sprint 018**
  (`Campaign`, emplacements déclarés, tags, UTM, A/B testing).
