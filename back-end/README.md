# SurfLog — Backend (API + Data Detective)

API de l'application de suivi des sessions de surf (sujet national, Surfrider) et du contrôle
**Data Detective** (défi BGH Experts & Conseils).
Stack : Node ≥ 22.13, Express, SQLite intégré (`node:sqlite`, aucune installation native).

```bash
npm install
npm run seed    # (ré)initialise la démo : sessions, détection ; efface décisions et sessions ajoutées
npm start       # http://localhost:3000/api
npm test        # 24 tests : règles, calcul, API (base en mémoire)
```

## Données

| Donnée | Nature | Source |
|---|---|---|
| Sites de baignade de Biarritz + classement officiel | **Réelle** | [data.gouv.fr — Qualité des sites de baignade](https://www.data.gouv.fr/datasets/qualite-des-sites-de-baignade-1/) (TACCT, Licence Ouverte 2.0) |
| Conditions horaires de novembre 2026 à la Côte des Basques (vagues, houle, eau, vent, air) | **Réelle** | [Open-Meteo](https://open-meteo.com/) Marine + Weather API (CC BY 4.0) |
| 46 sessions de surf, 8 surfeur·euse·s | **Démonstration** | Générées de façon déterministe à partir des conditions réelles |

Il n'existe pas de jeu de données ouvert de sessions de surf individuelles. C'est justement
pourquoi Surfrider utilise des fiches papier et a besoin de l'application. Les sessions de
démonstration sont crédibles :
- les surfeur·euse·s vont à l'eau de jour, quand la houle est surfable et le vent modéré ;
- chaque session porte la hauteur de vagues et la température de l'eau réelles à son heure de début ;
- les surfeur·euse·s sont des pseudonymes.

Fichiers :
- `data/sources/`, avec `npm run fetch:sources` : instantané des données ouvertes, versionné pour
  que l'application fonctionne hors ligne. Le point marin d'Open-Meteo est la maille au large la
  plus proche (43.458, −1.625).
- `data/seed/`, avec `npm run generate:sessions` : sessions générées. Un test vérifie que la
  régénération donne exactement le fichier versionné.
- `npm run export:mock` : régénère les données du mode hors ligne du frontend à partir des
  calculs de ce backend.

## Le contrôle

- **Résultat vérifié** : *Temps d'exposition cumulé* à la Côte des Basques en novembre 2026.
  Il est égal à la somme des durées de baignade déclarées, soit **71 h 05** sur 45 sessions.
  Une session sans durée n'est pas comptée.
- **Règles** (`src/domain/rules.js`) :

| Type | Règle | Correction proposée | Démo |
|---|---|---|---|
| `DUPLICATE` | Même surfeur·euse, spot, date et heure de début | Exclure les envois en double, garder le premier | SES-013/014, reçues à 47 s d'intervalle : **−1 h 15** |
| `MISSING_DATA` | Surfeur·euse, date, début ou durée manquant | Durée tirée des heures si possible, sinon médiane des sessions fiables (estimation) | SES-046 : **+1 h 25** |
| `INCONSISTENT_DATA` | Durée déclarée ≠ fin − début (tolérance 15 min), ou fin avant début | Retenir la durée calculée à partir des heures | SES-032 déclare 04:30 pour 09h30–10h45 : **−3 h 15** |

- **Détection** : elle tourne au démarrage **et après chaque session reçue**. Envoyer deux fois la
  même session depuis l'application crée immédiatement une nouvelle anomalie.
- **Sessions jamais modifiées** :
  - une correction acceptée est un effet (`exclude` / `overrides`) appliqué au calcul (`currentValue`) ;
  - `originalValue` reste calculé à partir des données brutes.
- **Décisions** : le changement de statut et l'entrée d'historique sont écrits dans une seule
  transaction. L'historique est en ajout seul.

## API

Application (`/api`) :

| Méthode | Route | Notes |
|---|---|---|
| GET | `/spots` | Sites officiels de Biarritz et leur classement |
| GET | `/conditions?date=AAAA-MM-JJ` | Conditions horaires réelles (novembre 2026) |
| GET | `/sessions` | Plus récemment reçues en premier |
| POST | `/sessions` | `{ waterman, spot, date, startTime, endTime?, declaredDuration? }` → `201`. Le serveur ajoute l'heure de réception et les conditions. |

Data Detective (`/api/data-detective`) :

| Méthode | Route | Notes |
|---|---|---|
| GET | `/results/:resultId` | `result` (valeur en minutes, règle, `inputs`, `currentValue`…) et `statistics` |
| GET | `/results/:resultId/sources` | `{ records, fields }` : sessions concernées et définition des colonnes |
| GET | `/results/:resultId/anomalies` | Liste |
| GET | `/anomalies/:anomalyId` | Détail : explication, preuves, correction proposée |
| POST | `/anomalies/:anomalyId/simulate` | `{ resultId }` → lecture seule ; `difference` et `metrics` en minutes |
| POST | `/anomalies/:anomalyId/decision` | `{ decision: ACCEPT\|REVIEW\|REJECT, reason, user? }` → `201` |
| GET | `/results/:resultId/history` | Journal des décisions |

Erreurs : toujours `{ message }` en français.
- `400` : validation ou JSON invalide.
- `404` : ressource inconnue.
- `409` : anomalie déjà traitée.

## Configuration

| Variable | Défaut |
|---|---|
| `PORT` | `3000` |
| `DB_PATH` | `data/data-detective.db` (recréée automatiquement si elle date d'un ancien schéma) |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:4173` |
