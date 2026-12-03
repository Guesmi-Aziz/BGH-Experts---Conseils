# Data Detective — Backend

API REST du défi Data Detective : calcul du résultat, détection d'anomalies, simulation de
corrections et journal des décisions.
Stack : Node ≥ 22.13, Express, SQLite intégré (`node:sqlite`, aucune installation native).

```bash
npm install
npm run seed    # (ré)initialise la démo : données sources + détection, efface décisions et statuts
npm start       # http://localhost:3000/api
npm test        # tests du domaine + de l'API (base en mémoire)
```

Côté frontend : `VITE_API_URL=http://localhost:3000/api` et `VITE_USE_MOCK=false` (dans `front-end/.env`).

## Configuration

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `3000` | Port HTTP |
| `DB_PATH` | `data/data-detective.db` | Fichier SQLite (`:memory:` possible) |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:4173` | Origines autorisées, séparées par des virgules |

## Principes

- **Les données sources ne sont jamais modifiées.** Une correction acceptée est enregistrée comme
  décision. Elle est appliquée au moment du calcul (`currentValue`), et `originalValue` reste
  calculé à partir des données brutes.
- **Tout est calculé.** Le résultat (`48 − 36 = 12`), la règle de calcul, les anomalies et les
  simulations sont dérivés des enregistrements. Rien n'est figé dans le code.
- **Détection idempotente.** Elle tourne au démarrage. Chaque anomalie a une empreinte
  (type + enregistrements concernés), donc les identifiants (`ANOM-001`…), les statuts et les
  dates de détection sont conservés d'un redémarrage à l'autre.
- **Décisions transactionnelles.** Le changement de statut et l'entrée d'historique sont écrits
  ensemble. L'historique est en ajout seul.

## Règles de contrôle (`src/domain/rules.js`)

| Type | Règle | Correction proposée |
|---|---|---|
| `DUPLICATE` | Même `reservationId` sur plusieurs enregistrements | Exclure les copies confirmées en trop (garder la première) |
| `MISSING_DATA` | `reservationId`, `date` ou `status` vide | Garder dans le calcul, faire compléter la donnée (impact 0) |
| `INCONSISTENT_DATA` | Statut `CONFIRMED` avec une date d'annulation | Exclure l'enregistrement du calcul |

Ajouter une règle = ajouter un objet `{ type, validationRule, detect(records) }` à `RULES`.

## API (`/api/data-detective`)

| Méthode | Route | Notes |
|---|---|---|
| GET | `/results/:resultId` | `result` (+ `currentValue`, `appliedCorrections`, `verificationStatus`) et `statistics` |
| GET | `/results/:resultId/sources` | Enregistrements bruts |
| GET | `/results/:resultId/anomalies` | Liste (sans correction ni données d'origine) |
| GET | `/anomalies/:anomalyId` | Détail complet |
| POST | `/anomalies/:anomalyId/simulate` | `{ resultId }` → lecture seule, avec `metrics` |
| POST | `/anomalies/:anomalyId/decision` | `{ decision: ACCEPT\|REVIEW\|REJECT, reason, user? }` → `201` |
| GET | `/results/:resultId/history` | Plus récent en premier |
| GET | `/api/health` | `{ status: "ok" }` |

Erreurs : toujours `{ message }` en français.
- `400` : validation, JSON invalide, ou `resultId` qui ne correspond pas.
- `404` : ressource inconnue.
- `409` : anomalie déjà `ACCEPTED` ou `REJECTED`.

Une anomalie `NEEDS_REVIEW` peut encore être acceptée.
L'auteur vient de `user` (corps) ou de l'en-tête `X-User`. Par défaut : « Analyste ».
