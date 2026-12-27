# Guide d’hébergement du back-end QRCraft sur Dokploy (VPS OVH 4 Go)

Ce guide explique pas à pas comment déployer `qrcraft-api/` sur un VPS OVH 4 Go géré par **Dokploy**, connecté à votre instance **PostgreSQL 17 mutualisée** et au front-end **Netlify** (`https://qrcode-craft.fr`).

---

## 1. Architecture de production

```text
Utilisateur (PC / Mobile)
  ├── https://qrcode-craft.fr         ──► Netlify (Angular 21 SSG + /app CSR)
  ├── https://api.qrcode-craft.fr     ──► VPS OVH / Traefik / Dokploy ──► qrcraft-api (:8080)
  └── https://r.qrcode-craft.fr/r/... ──► VPS OVH / Traefik / Dokploy ──► qrcraft-api (:8080)
                                                                              │
                                                                    PostgreSQL 17 mutualisé
                                                                    (base qrcraft, max 5 conn.)
```

> **Pourquoi `r.qrcode-craft.fr` (ou `api.qrcode-craft.fr`) pour les liens courts `/r/{shortCode}` ?**
> Pointer le sous-domaine directement vers Traefik sur votre VPS OVH évite tout rebond par Netlify, réduit la latence sur mobile et garantit que **Traefik transmet la vraie IP publique du smartphone** à `GeoIpResolver` (qui en déduit pays/ville puis la jette immédiatement). En filet de sécurité, `netlify.toml` et `frontend/public/_redirects` redirigent également `/r/*` en `302` vers `https://api.qrcode-craft.fr/r/:splat`.

---

## 2. Préparer les enregistrements DNS

Chez votre registrar DNS (`qrcode-craft.fr`), ajoutez deux enregistrements **A** pointant vers l’IP publique de votre VPS OVH :

| Type | Nom / Hôte | Valeur | Usage |
|---|---|---|---|
| `A` | `api` | `<IP_PUBLIQUE_VPS_OVH>` | API REST (`/api/*`), session cookie `qrcraft_session` |
| `A` | `r` | `<IP_PUBLIQUE_VPS_OVH>` | Liens courts publics des QR dynamiques (`/r/{shortCode}`) |

---

## 3. Préparer la base PostgreSQL mutualisée (une seule instance)

Sur votre instance PostgreSQL partagée dans Dokploy (ne créez **pas** un second conteneur Postgres) :

1. Vérifiez la version majeure (`SELECT version();` — cible PostgreSQL 17).
2. Créez un utilisateur et une base dédiés :
   ```sql
   CREATE USER qrcraft WITH PASSWORD '<MOT_DE_PASSE_FORT>';
   CREATE DATABASE qrcraft OWNER qrcraft;
   ```
3. Au premier démarrage, **Flyway** applique automatiquement les migrations `V1` à `V4` (`users`, `qr_codes`, `scans`, `scan_daily_rollups`).

---

## 4. Créer l’application dans Dokploy

1. **Source Git** :
   - Dépôt : `https://github.com/BEELY39/QR_code`
   - Branche : `main` *(une fois `dev` fusionnée dans `main`)*
   - Build Type : **Dockerfile**
   - Build Path / Context : `qrcraft-api`
   - Dockerfile Path : `qrcraft-api/Dockerfile`
2. **Réseau & Domaines (Traefik)** :
   - Port conteneur : `8080`
   - Associer les deux domaines avec **HTTPS (Let’s Encrypt)** activé :
     - `api.qrcode-craft.fr` → port `8080`
     - `r.qrcode-craft.fr` → port `8080`
   - Connecter le service au réseau Docker interne où tourne votre conteneur PostgreSQL mutualisé.
3. **Limites mémoire (Budget VPS 4 Go)** :
   - Limite RAM recommandée : **768 Mo** *(voir mesure `docker stats` en section 7)*.
   - La JVM embarque déjà `-XX:MaxRAMPercentage=75.0 -XX:+ExitOnOutOfMemoryError` dans le `Dockerfile`.
   - Rotation des logs Docker : `max-size=10m`, `max-file=3`.
4. **Healthcheck** :
   - `GET /actuator/health` (déjà déclaré dans le `Dockerfile` avec `start-period=45s`).

---

## 5. Variables d’environnement Dokploy (noms exacts)

> **Important** : ne définissez **jamais** `SPRING_PROFILES_ACTIVE=dev` en production. Sans profil actif, Spring Boot applique automatiquement `application.properties` (cookie `Secure=true`, secrets bloqués si préfixés `dev-only-`).

| Variable | Obligatoire | Exemple / Valeur |
|---|:---:|---|
| `SPRING_DATASOURCE_URL` | **Oui** | `jdbc:postgresql://<nom-service-postgres>:5432/qrcraft` |
| `SPRING_DATASOURCE_USERNAME` | **Oui** | `qrcraft` |
| `SPRING_DATASOURCE_PASSWORD` | **Oui** | `<MOT_DE_PASSE_FORT>` |
| `QRCRAFT_SECURITY_JWT_SECRET` | **Oui** | Clé aléatoire ≥ 32 octets (`openssl rand -base64 48`) |
| `QRCRAFT_SECURITY_GOOGLE_CLIENT_ID` | **Oui** | `553704269367-ol6hq1tjfkihd9o8b0ehestbajk3q9pm.apps.googleusercontent.com` |
| `QRCRAFT_PUBLIC_BASE_URL` | **Recommandée** | `https://r.qrcode-craft.fr` *(ou `https://api.qrcode-craft.fr`)* |
| `QRCRAFT_GEOIP_DATABASE_PATH` | **Recommandée** | `/data/geoip/dbip-city-lite.mmdb` |
| `QRCRAFT_CORS_ALLOWED_ORIGINS` | Optionnelle | `https://qrcode-craft.fr,https://www.qrcode-craft.fr` *(défaut)* |
| `TZ` | Optionnelle | `UTC` |

### Provisionner la géolocalisation DB-IP Lite (`.mmdb`)
1. Téléchargez la base gratuite mensuelle **DB-IP City Lite** (`dbip-city-lite-YYYY-MM.mmdb.gz`) sur le VPS dans `/opt/qrcraft/geoip/`.
2. Montez le volume en lecture seule dans Dokploy : `/opt/qrcraft/geoip:/data/geoip:ro`.
3. Pour la mise à jour mensuelle, **ne jamais écraser le fichier ouvert en place** (`MEMORY_MAPPED`) : décompressez dans un fichier temporaire, faites un `mv` atomique vers `/opt/qrcraft/geoip/dbip-city-lite.mmdb`, puis redémarrez le conteneur.

---

## 6. Console Google Cloud OAuth (avant ouverture publique)

Dans **Google Cloud Console → API et services → Identifiants** :
1. Vérifier que les **Origines JavaScript autorisées** contiennent exactement :
   - `https://qrcode-craft.fr`
   - `https://www.qrcode-craft.fr`
2. Dans **Écran de consentement OAuth**, passer le statut de **« En test »** à **« En production »**.

---

## 7. Mesure mémoire réelle (`docker stats`) & vérifications post-déploiement

Mesure réelle effectuée sur l’image `qrcraft-api/Dockerfile` (`eclipse-temurin:21-jre-alpine`, utilisateur non-root `app`, `-XX:MaxRAMPercentage=75.0 -XX:+ExitOnOutOfMemoryError`) connectée à PostgreSQL 17 :

| Indicateur | Valeur mesurée | Interprétation |
|---|---|---|
| **Taille de l’image runtime** | `420 MB` | JRE 21 Alpine + JAR Spring Boot + Yauaa |
| **Temps de démarrage (`/actuator/health` 200 OK)** | **`9 s`** | Largement sous le `start-period=45s` du `HEALTHCHECK` |
| **Utilisateur conteneur** | `app` (non-root) | Conforme sécurité conteneur |
| **RAM mesurée sous plafond `512 MiB` (sans `.mmdb`)** | **`440.7 MiB / 512 MiB` (86,07 %)** | `OOMKilled=false`, `CPU=0.27 %`, mais **marge trop juste** une fois DB-IP Lite `.mmdb` monté |
| **Plafond recommandé sur Dokploy (VPS OVH 4 Go)** | **`768 MiB`** | Absorbe confortablement Yauaa + `.mmdb` + pics de trafic sans risque d’`OOMKilled` |

### Checklist de contrôle juste après le déploiement
1. `curl -i https://api.qrcode-craft.fr/actuator/health` → `200 OK` (`{"status":"UP"}`, sans aucun détail interne).
2. Connexion Google sur `https://qrcode-craft.fr/connexion` depuis **Chrome desktop** ET **Safari iPhone** (validation du cookie `SameSite=Strict` + `Secure` entre `qrcode-craft.fr` et `api.qrcode-craft.fr`).
3. Création d’un QR code URL dans `/app`, scan depuis un téléphone en **4G/5G** (IP publique) → vérifier la redirection `302`, l’incrément dans `/app`, et l’apparition du pays (`FR`) sans aucune IP en base (`SELECT * FROM scans LIMIT 5;`).
4. Sur le VPS : `docker stats --no-stream` pour vérifier que la RAM reste confortablement sous la limite configurée.

---

## 8. Déploiement continu (CD) automatique à chaque mise à jour de `main`

Le workflow `.github/workflows/ci.yml` inclut un job **`deploy-backend`** qui se lance **automatiquement après chaque push/fusion sur `main`**, uniquement si les tests front-end (`quality-gate`) **et** back-end (`backend-quality-gate`) sont 100 % verts.

### Mise en place unique (1 minute, sans aucune clé SSH dans GitHub)
1. Dans **Dokploy** → projet `backend shop` → application **`qrcraft-api`** → onglet **`Deployments`** :
   - Copie l’URL affichée dans **`Webhook URL`** (format `http://<IP_VPS>:3000/api/deploy/<token>`).
   - Laisse le toggle **`Autodeploy`** dans **General** sur **OFF** (pour éviter qu’un push non testé ne se déploie avant la fin de la CI).
2. Dans **GitHub** (`BEELY39/QR_code`) → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** :
   - **Name** : `DOKPLOY_WEBHOOK_URL`
   - **Secret** : colle ton `Webhook URL` Dokploy → **Add secret**.
3. Désormais, à chaque fusion vers `main` :
   - **Netlify** met automatiquement à jour le front-end `https://qrcode-craft.fr`,
   - **GitHub Actions** exécute tous les tests, déclenche **Dokploy** (avec `MAVEN_OPTS="-Xmx384m"`), puis vérifie que `https://api.qrcode-craft.fr/actuator/health` répond **`UP`**.

