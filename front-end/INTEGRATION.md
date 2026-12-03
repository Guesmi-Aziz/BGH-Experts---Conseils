# Data Detective — Notes d'intégration backend

Le backend de référence est dans [`../back-end`](../back-end/README.md). Il implémente ce contrat,
y compris tous les champs optionnels ci-dessous. Il renvoie en plus `result.currentValue` (valeur
après corrections acceptées) et `result.appliedCorrections`, que le frontend n'affiche pas encore.

Le frontend parle au backend uniquement via `src/services/dataDetectiveApi.js`.
Il choisit l'adaptateur selon l'environnement :

| Variable | Rôle |
|---|---|
| `VITE_API_URL` | Base URL de l'API, ex. `http://localhost:3000/api` |
| `VITE_USE_MOCK` | `true` = mock, `false` = backend réel. Vide : mock si `VITE_API_URL` est vide. |
| `VITE_RESULT_ID` | Résultat affiché sur le tableau de bord (défaut `RESULT-001`) |
| `VITE_MOCK_LATENCY_MS` | Mock : latence simulée |
| `VITE_MOCK_FAIL_DECISIONS` | Mock : force l'échec des décisions pour tester l'affichage des erreurs |

En mode HTTP, toute erreur (réseau, statut non-2xx, `success: false`) est affichée telle quelle.
Il n'y a **aucun repli silencieux vers les données mock**. Après chaque décision réussie, le
frontend recharge l'anomalie, la vue d'ensemble et l'historique, sans mise à jour optimiste.

Le message d'erreur affiché est lu dans `message` ou `error` du corps JSON.

## CORS

Les POST JSON déclenchent une requête preflight `OPTIONS`. Deux options :
- le backend autorise CORS pour `http://localhost:5173` (en-têtes `Content-Type`, méthodes `GET, POST, OPTIONS`) ;
- ou on utilise le proxy Vite : `API_PROXY_TARGET=http://localhost:3000` et `VITE_API_URL=/api`.

## Routes utilisées (contrat de la spec, inchangé)

| # | Méthode | Route |
|---|---|---|
| 1 | GET | `/data-detective/results/:resultId` |
| 2 | GET | `/data-detective/results/:resultId/sources` |
| 3 | GET | `/data-detective/results/:resultId/anomalies` |
| 4 | GET | `/data-detective/anomalies/:anomalyId` |
| 5 | POST | `/data-detective/anomalies/:anomalyId/simulate` — body `{ resultId }` |
| 6 | POST | `/data-detective/anomalies/:anomalyId/decision` — body `{ decision: "ACCEPT" \| "REVIEW", reason }` |
| 7 | GET | `/data-detective/results/:resultId/history` |

Pour changer une route, modifiez seulement `src/services/httpDataDetectiveApi.js`.

## Champs optionnels ajoutés par le frontend (à confirmer avec le backend)

Tous sont **facultatifs**. Le frontend a un comportement de repli s'ils sont absents.

| Endpoint | Champ | Usage | Repli si absent |
|---|---|---|---|
| 1 `result` | `description` | Texte sous le résultat (tableau de bord) | masqué |
| 1 `result` | `calculatedAt` (ISO) | « Calculé le … » | masqué |
| 1 `result` | `unitLabels: { singular, plural }` | « 1 place disponible » / « 12 places disponibles » | `unit` (« +1 place » au lieu de « +1 place disponible ») — **à inclure de préférence** |
| 1 `result` | `inputs: [{ label, value }]` | Détail de la règle de calcul + KPI du tableau de bord | masqué |
| 1 `result` | `verificationStatus` (`VERIFIED` \| `TO_VERIFY`) | Badge de statut | déduit de `statistics.pending` |
| 3, 4 | `highlightedFields: string[]` | Surligner précisément les champs fautifs | toute la ligne est surlignée |
| 4 | `validationRule`, `highlightedFields` | Si absents du détail, le frontend les reprend de l'élément de liste (endpoint 3) | « Règle non communiquée » |
| 4 | `explanation` | Texte explicatif | masqué |
| 4 | `detectedAt` (ISO) | Date de détection | « Non communiqué » |
| 5 | `metrics: [{ label, original, estimated, difference }]` | Tableau détaillé avant/après | masqué (cartes seules) |
| 7 | `user` | Auteur de la décision | « utilisateur non communiqué » |

Valeurs de `statistics` attendues : `totalRecords`, `anomalies`, `resolved`, `pending`.
Statuts gérés : `PENDING`, `NEEDS_REVIEW`, `ACCEPTED`, `REJECTED`.
Décisions affichées : `ACCEPT`, `REVIEW`, et `REJECT` si le backend en produit.

**Le frontend ne calcule rien.** `estimatedValue` et `difference` viennent toujours de la
réponse de simulation. Le frontend les met seulement en forme (signe +/−, unité).

Les anomalies `ACCEPTED` / `REJECTED` sont considérées comme finales : les boutons de décision
sont masqués. Le mock renvoie `409` si on décide à nouveau. Le backend peut faire de même.
