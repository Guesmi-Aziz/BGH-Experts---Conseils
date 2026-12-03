# SurfLog — Frontend

L'application de suivi des sessions de surf (sujet national) et le contrôle **Data Detective**
(défi BGH) qui y est intégré.
Stack : React 19, Vite, React Router, CSS maison (aucune librairie UI), icônes `lucide-react`.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build
```

- **Avec le backend** : dans `.env`, mettre `VITE_API_URL=http://localhost:3000/api` et
  `VITE_USE_MOCK=false`.
- **Sans backend** : le mode démo hors ligne utilise `src/mocks/dataDetectiveMock.generated.json`.
  Ce fichier est un instantané **exporté du backend** (`npm run export:mock` dans `back-end/`) : les
  chiffres sont donc les mêmes. L'ajout de session y est désactivé, car la détection ne tourne
  que sur le serveur.

## Écrans

| Route | Écran |
|---|---|
| `/` | Tableau de bord Surfrider : le résultat vérifié (*Temps d'exposition cumulé*), le bouton **Vérifier ce résultat** et le classement officiel du spot |
| `/sessions` | **Mes sessions** : formulaire d'ajout (remplace la fiche papier) et liste des sessions reçues |
| `/data-detective/:resultId` | Résumé du résultat, statistiques, onglets Anomalies, Sessions sources et Historique |
| `/data-detective/:resultId/anomalies/:anomalyId` | Règle, preuves surlignées, correction proposée, simulation avant/après, décision |

Le parcours de démonstration est décrit dans le [README racine](../README.md).

## Principes

Le frontend **n'invente rien et ne calcule rien** :
- les anomalies, les corrections, les valeurs estimées et les écarts viennent du serveur ;
- les colonnes des preuves viennent de `fields` ;
- les durées arrivent en minutes, et le frontend se contente de les afficher (« 71 h 05 », « −1 h 15 »).

Un échec réseau ou serveur est toujours affiché. Il n'y a jamais de faux succès ni de repli
silencieux vers les données de démonstration.

## Structure

```
src/
  services/      config, httpClient, dataDetectiveApi (HTTP | mock), sessionsApi, mock (instantané)
  mocks/         dataDetectiveMock.generated.json (généré par le backend, ne pas éditer)
  hooks/         useAsync, useDataDetective (overview, anomalie, simulation, décision)
  components/
    ui/              Badge, Skeleton, States, Dialog, Toast
    layout/          AppLayout (navigation de l'app, crédits des données)
    data-detective/  ResultSummary, StatisticsCards, AnomalyList, SourceDataTable, AnomalyDetails,
                     SimulationComparison, DecisionPanel, DecisionDialog, DecisionHistory, …
  pages/
    Surf/            DashboardPage (Surfrider), SessionsPage
    DataDetective/   DataDetectivePage, AnomalyPage
  lib/           libellés FR, formatage (dates fr-FR, durées, signes)
```
