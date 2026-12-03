# Data Detective — Frontend

Fonctionnalité de vérification de résultat (défi BGH Experts & Conseils, Nuit de l'Info).
Stack : React 19 + Vite + React Router, CSS maison (aucune librairie UI), icônes `lucide-react`.

```bash
npm install
npm run dev        # http://localhost:5173 — données de démo (mock) par défaut
npm run build
```

Pour brancher le backend : copier `.env.example` en `.env` et renseigner `VITE_API_URL`.
Voir [INTEGRATION.md](INTEGRATION.md) pour le contrat d'API.

## Parcours de démonstration

1. Tableau de bord : résultat **Places disponibles = 12**, statut « À vérifier ».
   Cliquer sur **Vérifier ce résultat**.
2. Data Detective : règle de calcul, statistiques, et 3 anomalies (doublon, donnée manquante,
   incohérence). L'onglet *Données sources* montre les 38 enregistrements, avec les champs
   suspects surlignés.
3. **ANOM-001 → Inspecter** : règle violée, preuves (REC-101/REC-102, même réservation R104),
   correction proposée.
4. **Simuler la correction** : 12 → 13 places, impact +1. L'estimation est clairement marquée
   comme simulation.
5. **Accepter la correction** ou **Laisser à vérifier**. Une justification est obligatoire.
6. Onglet **Historique des décisions** : décision, justification, horodatage et statuts
   avant/après.

Le mock garde son état en mémoire. **Recharger la page réinitialise la démo.**

## Structure

```
src/
  services/      config, httpClient, adaptateurs HTTP + mock, façade dataDetectiveApi
  mocks/         jeu de données de démonstration (utilisé uniquement par l'adaptateur mock)
  hooks/         useAsync, useDataDetective (overview, anomalie, simulation, décision)
  components/
    ui/          Badge, Skeleton, States, Dialog, Toast
    layout/      AppLayout
    data-detective/  ResultSummary, StatisticsCards, AnomalyList, SourceDataTable,
                     AnomalyDetails, SimulationComparison, DecisionPanel, DecisionDialog,
                     DecisionHistory, VerificationStatus, Badges
  pages/         Dashboard/, DataDetective/ (vue d'ensemble + détail d'anomalie)
  lib/           libellés FR et formatage (dates fr-FR, unités, signes)
```
