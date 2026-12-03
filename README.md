# SurfLog × Data Detective

Nuit de l'Info 2026.
- **Sujet national** (Surfrider Foundation) : suivre l'activité des surfeur·euse·s et leur
  exposition au milieu.
- **Défi BGH Experts & Conseils** : *Data Detective, peut-on faire confiance à ce résultat ?*

Le tableau de bord Surfrider affiche le **temps d'exposition cumulé** à la Côte des Basques en
novembre 2026. Data Detective permet de vérifier ce chiffre :
1. consulter les sessions sources et la règle de calcul ;
2. rejouer une anomalie et comparer le résultat initial au résultat estimé ;
3. accepter la correction ou laisser à vérifier, avec un motif consultable dans l'historique.

## Lancer

```bash
cd back-end  && npm install && npm run seed && npm start   # API sur :3000
cd front-end && npm install && cp .env.example .env         # puis dans .env : VITE_API_URL=http://localhost:3000/api et VITE_USE_MOCK=false
npm run dev                                                   # http://localhost:5173
```

Sans backend, le frontend fonctionne en **mode démo hors ligne**. Il utilise un instantané des
calculs du backend, et l'ajout de session y est désactivé.

## Démo (≈ 2 min)

1. **Tableau de bord** : *Temps d'exposition cumulé : 71 h 05 dans l'eau*, statut « À vérifier »,
   3 anomalies. Cliquer sur **Vérifier ce résultat**.
2. **Data Detective** : la règle de calcul (somme des durées de 45 sessions) et les sessions
   sources, avec les valeurs suspectes surlignées.
3. **ANOM-001, Inspecter** : la session d'inaki.z du 13/11 à 09h45 a été reçue deux fois, à 11:25:00
   et à 11:25:47. C'est un renvoi automatique après une perte de réseau.
4. **Simuler la correction** : 71 h 05 → **69 h 50**, impact **−1 h 15**. Le résultat est marqué
   « Simulation — non appliquée ».
5. **Accepter la correction**, avec un motif obligatoire. Le tableau de bord affiche alors
   « Après 1 correction acceptée : 69 h 50 », et le résultat initial reste visible.
6. **Historique des décisions** : décision, motif, auteur, horodatage, statut avant et après.
7. *Bonus en direct* : dans **Mes sessions**, envoyer deux fois la même session (novembre, Côte
   des Basques). Une nouvelle anomalie « Doublon » apparaît aussitôt dans Data Detective.

Avant de présenter : `npm run seed` dans `back-end/` pour repartir d'un état propre.

## Données

- **Réelles** :
  - sites et classement officiel des eaux de baignade de Biarritz ([data.gouv.fr](https://www.data.gouv.fr/datasets/qualite-des-sites-de-baignade-1/), Licence Ouverte 2.0) ;
  - conditions de mer et météo horaires de novembre 2026 ([Open-Meteo](https://open-meteo.com/), CC BY 4.0).
- **Démonstration** : 46 sessions générées à partir de ces conditions réelles, avec des
  surfeur·euse·s sous pseudonyme. Il n'existe pas de données ouvertes de sessions individuelles :
  c'est précisément ce que l'application doit collecter pour Surfrider.

Le classement officiel « Excellent » repose sur les prélèvements de l'été. Il n'y a aucune
surveillance officielle en novembre, alors que les surfeur·euse·s sont dans l'eau toute l'année.
C'est l'argument de Surfrider.

Détails : [back-end/README.md](back-end/README.md), [front-end/README.md](front-end/README.md),
[front-end/INTEGRATION.md](front-end/INTEGRATION.md).
