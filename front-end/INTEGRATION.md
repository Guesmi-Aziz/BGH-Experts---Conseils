# Data Detective — Contrat d'API

Le backend de référence est [`../back-end`](../back-end/README.md) (Express + SQLite). Ce document
décrit ce que le frontend attend, pour le cas où l'API change.

## Configuration

| Variable | Rôle |
|---|---|
| `VITE_API_URL` | Base URL de l'API, ex. `http://localhost:3000/api` |
| `VITE_USE_MOCK` | `true` = mode démo hors ligne, `false` = backend. Vide : mock si `VITE_API_URL` est vide. |
| `VITE_RESULT_ID` | Résultat vérifié (défaut `EXPO-CDB-2026-11`) |
| `API_PROXY_TARGET` | Optionnel (dev) : proxy `/api` vers le backend, avec `VITE_API_URL=/api` |
| `VITE_MOCK_LATENCY_MS`, `VITE_MOCK_FAIL_DECISIONS` | Mock : latence simulée, échec forcé des décisions |

Gestion des erreurs :
- Toute erreur (réseau, statut non-2xx, `success: false`) est affichée. Le message vient du
  champ `message` ou `error` du corps JSON.
- Après une décision réussie, le frontend recharge l'anomalie, la vue d'ensemble et l'historique.
  Il n'y a pas de mise à jour optimiste.

## Champs utilisés

**`GET /data-detective/results/:id`**
- Champs principaux : `result.{ id, name, description, unit, unitLabels, originalValue,
  calculationRule, inputs[{label, value, unit}], calculatedAt, verificationStatus }` et
  `statistics.{ totalRecords, anomalies, resolved, pending }`.
- Champs optionnels :
  - `spotLabel`, `periodStart`, `periodEnd` : en-tête du tableau de bord ;
  - `currentValue` et `appliedCorrections` : « Après N corrections acceptées ».

**Unités**
- `unit: "minutes"` : la valeur est affichée comme une durée (« 71 h 05 »).
- Toute autre unité : affichage numérique.
- La même règle s'applique à `inputs[].unit`, `simulation.unit` et `metrics[].unit`.

**`GET …/sources`**
- `{ records, fields?: [{ key, label, type }] }`.
- Types possibles : `id`, `text`, `date`, `time`, `datetime`, `timestamp` (à la seconde), `number`.
- Sans `fields`, les colonnes sont déduites des enregistrements.

**Anomalie** (liste et détail)
- `id, type, severity, status, description, validationRule, affectedRecords, highlightedFields,
  explanation, detectedAt, originalData, proposedCorrection{action, description}`.
- Si un champ manque dans le détail, il est repris de l'élément de liste.

**`POST …/simulate`**
- Réponse : `{ originalValue, estimatedValue, difference, unit?, explanation, metrics?[{label, unit,
  original, estimated, difference}], isSimulation }`.
- `difference` est **toujours** fourni par le serveur.

**`POST …/decision`**
- Corps : `{ decision: "ACCEPT" | "REVIEW", reason }`.
- Réponse : `{ success, anomalyId, status, … }`.

**`GET …/history`**
- `{ history: [{ id, anomalyId, decision, previousStatus, newStatus, reason, user?, createdAt }] }`.

**Application** (`sessionsApi`) : `GET /spots`, `GET /sessions`, `POST /sessions`.
