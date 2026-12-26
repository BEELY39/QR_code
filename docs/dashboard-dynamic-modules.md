# Modules analytiques dynamiques du tableau de bord (`/app`)

Ce document recense **tous les modules actuellement figés (statiques)** dans le nouveau design du tableau de bord `/app` (`feat/015-redesign-organique-stitch`) afin de pouvoir brancher rapidement les futurs services front-end et endpoints back-end dès les prochains sprints (redirection `/r/{shortCode}`, table `scans`, `scan_daily_rollups`, campagnes et rapports).

> **Principe d'architecture déjà en place** : tous les composants visuels de `/app` sont des **Dumb Components** alimentés par un contrat unique `DashboardAnalyticsSnapshot` ([dashboard-analytics.model.ts](../frontend/src/app/features/app-home/models/dashboard-analytics.model.ts)).
> Pour passer du figé au dynamique, il suffira de créer un **`DashboardAnalyticsService`** Angular et de remplacer `STATIC_DASHBOARD_ANALYTICS_DEFAULT` dans `AppHomeComponent` — **sans réécrire l'UI**.

---

## Inventaire des modules à dynamiser

| # | Module UI | Composant Angular | Données actuellement figées | Futur endpoint API & calcul SQL |
|---|---|---|---|---|
| **M1** | **Sélecteur rapide de QR code** (barre supérieure sombre) | `AppTopbarComponent` (`#topbar-qr-switcher`) | Déjà branché sur la **vraie liste** des QR codes enregistrés (`GET /api/qr-codes`). Filtrage analytique actuellement figé. | Déclenche `GET /api/analytics/overview?qrCodeId={id\|all}&period={7j\|30j\|all}` |
| **M2** | **KPI 1 — Scans totaux + tendance** (carte dégradé violet) | `AppHomeComponent` (`#kpi-total-scans`, `#kpi-trend`) | `3 418` et `+24 % vs semaine préc.` | `COUNT(*)` sur la période courante vs période précédente (`scans` + `scan_daily_rollups`), jamais chargé en mémoire |
| **M3** | **KPI 2 — Meilleur créneau horaire** | `AppHomeComponent` (`#kpi-peak-hour`, `#kpi-peak-note`) | `20 h – 22 h` et `54 % des scans en soirée` | `GROUP BY EXTRACT(HOUR FROM scanned_at)` → fenêtre 2 h maximale + part de la tranche horaire |
| **M4** | **KPI 3 — Part mobile & répartition OS** | `AppHomeComponent` (`#kpi-mobile-share`, `#kpi-os-split`) | `91 %` et `iOS 48 % · Android 43 %` | `GROUP BY device_type, os_family` (extraits via Yauaa au moment du scan) |
| **M5** | **KPI 4 — Audience principale (géographie)** | `AppHomeComponent` (`#kpi-top-country`, `#kpi-country-sub`) | `France · 78 %` et `BE 12 % · CH 6 % · CA 4 %` | `GROUP BY country_code` (déduit de l'IP via DB-IP Lite au scan, **IP jetée, jamais stockée**) |
| **M6** | **Courbe des scans — Mode « Par heure »** | `AnalyticsCurveCardComponent` (`mode = 'hourly'`) | 9 points horaires (`08 h` → `00 h`) + multiplicateur local `7j / 30j / all` | `GET /api/analytics/curve?qrCodeId=...&mode=hourly&period=7j\|30j\|all` (`GROUP BY` tranches de 2 h en SQL) |
| **M7** | **Courbe des scans — Mode « Après publication »** | `AnalyticsCurveCardComponent` (`mode = 'velocity'`) | 6 jalons de vélocité (`Sortie`, `+2 h`, `+6 h`, `+12 h`, `+24 h`, `+48 h`) | `GET /api/analytics/curve?qrCodeId=...&mode=velocity` (delta `scanned_at - qr_code.created_at`) |
| **M8** | **4 pastilles moments de la journée** (Nuit / Matin / Après-midi / Soirée) | `AnalyticsCurveCardComponent` (`timeSlots`) | `6 %`, `13 %`, `27 %`, `54 %` | Agrégat SQL 4 tranches (`0-6h`, `6-12h`, `12-18h`, `18-24h`) renvoyé dans le même payload que la courbe |
| **M9** | **Répartition appareils (barres iOS / Android / Desktop)** | `AnalyticsInsightsRowComponent` (`devices`) | `48 %` / `43 %` / `9 %` | Même agrégat `GROUP BY os_family, device_type` que M4 (badge `Aperçu` → `Temps réel`) |
| **M10** | **Recommandation horaire automatique** | `AnalyticsInsightsRowComponent` (`recommendationTitle`, `recommendationDesc`) | « Publiez à 18 h 00… » / « +62 % des clics… » | Calcul métier côté service back-end à partir du pic horaire et de la courbe de vélocité |
| **M11** | **Rapport sponsor prêt à envoyer + Exports CSV / PDF** | `AnalyticsInsightsRowComponent` (`#btn-export-csv`, `#btn-export-pdf`) + bouton `#header-export-btn` | Clics/pic figés ; boutons affichent un message « bientôt disponible » | `GET /api/analytics/export?qrCodeId=...&period=...&format=csv\|pdf` (streaming ou génération légère, RGPD sans IP) |
| **M12** | **Colonnes statistiques dans la table des QR codes** | `QrCodeListComponent` (`#mes-qr-codes`) | Table **déjà 100 % dynamique pour le CRUD** (libellé, type, `/r/shortCode`, mise à jour, Voir/Modifier/Supprimer/Copier). Manquent les colonnes `Scans (7 j)`, `Pic horaire` et filtre par **Campagne**. | Enrichir `GET /api/qr-codes` (ou joindre `scan_daily_rollups`) avec `scans7d`, `peakWindow`, `campaignName` |

---

## Plan de branchement rapide (prochains sprints)

1. **Sprint Redirection & Tracker (Back-end)** :
   - `GET /r/{shortCode}` (cache Caffeine borné + `ScanContextService` Yauaa + GeoIP sans IP + écriture asynchrone bornée dans `scans`).
   - Migration Flyway `V3__create_scans.sql` + `V4__create_scan_daily_rollups.sql` (rétention 12 mois).
2. **Sprint API Analytique (Back-end)** :
   - `AnalyticsController` + `AnalyticsService` + requêtes SQL `GROUP BY` (jamais de chargement de tous les scans en RAM).
   - Endpoints :
     - `GET /api/analytics/overview?qrCodeId={id|all}&period={7j|30j|all}` → alimente **M2, M3, M4, M5, M8, M9, M10, M11**.
     - `GET /api/analytics/curve?qrCodeId={id|all}&mode={hourly|velocity}&period={7j|30j|all}` → alimente **M6, M7**.
     - `GET /api/analytics/export?qrCodeId={id|all}&period={7j|30j|all}&format={csv|pdf}` → alimente **M11**.
3. **Sprint Branchement Front-end** :
   - Générer `ng generate service features/app-home/data-access/dashboard-analytics` (`DashboardAnalyticsService`).
   - Remplacer `STATIC_DASHBOARD_ANALYTICS_DEFAULT` dans `AppHomeComponent` par un signal d'état discriminé (`{ kind: 'loading' } | { kind: 'ready'; snapshot: DashboardAnalyticsSnapshot } | { kind: 'error'; message: string }`).
   - Retirer les badges « Aperçu » / « Aperçu statique » une fois les données réelles branchées.
