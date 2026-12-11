# Notation des cibles d'acquisition

Backend du Groupe Poncelet. Il importe des entreprises candidates, les enrichit depuis un registre fictif, calcule un score et une complétude, et conserve chaque calcul pour pouvoir le rejouer plus tard.

Deux entités, Horus et Strong, partagent les paramètres de notation. Chacune ne voit que ses cibles.

## Architecture technique

Monolithe modulaire NestJS. Le flux va de la présentation vers les cas d'utilisation, puis vers le domaine. PostgreSQL est derrière des repositories.

```text
src/
  identity/        entités, utilisateurs, jeton
  targets/         cibles, import CSV, enrichissement
  scoring/         moteur pur et paramètres
  calculations/    historique immuable et rejeu
  registry/        registre fictif
  core/            transaction, garde, erreurs HTTP
```

Le moteur `scoreTargets` ne connaît ni NestJS ni Prisma. Les ports sont des classes abstraites, car Nest a besoin d'un jeton d'injection. Les cas d'utilisation sont de simples classes branchées dans le module. Prisma, le parseur CSV et le registre fictif restent dans l'infrastructure.

## Principes appliqués

- Une seule raison de changer par module : le calcul, la persistance et HTTP ne se mélangent pas.
- Le domaine dépend d'abstractions (`TargetRepository`, `CompanyRegistry`, `UnitOfWork`), pas de Prisma.
- Les détails remplaçables sont les adapters : repositories Prisma, registre fictif, lecture CSV.
- Une cible et son calcul initial sont écrits dans la même transaction.
- Les calculs sont en insertion seule. Un ancien score se rejoue depuis ses instantanés.

## Stack

Node.js 22, NestJS 11, TypeScript 5.9, PostgreSQL 16, Prisma 6, Jest, Supertest, Swagger, decimal.js.

## Prérequis

- Node.js 22 ou plus récent
- PostgreSQL 16, en local ou via Docker
- npm

## Installation

```bash
npm install
cp .env.example .env
```

Renseigner `DATABASE_URL` dans `.env`. Le modèle Docker utilise `postgresql://scoring:scoring@localhost:5432/scoring`. Un PostgreSQL déjà installé peut avoir un autre rôle : le mettre uniquement dans `.env`, jamais dans Git.

```bash
npx prisma migrate deploy
npm run prisma:seed
```

## Démarrage

Sans Docker :

```bash
npm start
```

Avec Docker, une seule commande construit l'API, démarre PostgreSQL, applique les migrations et charge le jeu de démonstration :

```bash
docker compose up --build
```

L'API écoute sur le port 3000. Si un PostgreSQL local occupe déjà le port 5432, le mapping de `docker-compose.yml` doit être changé, par exemple `"5433:5432"`. L'URL interne du conteneur API reste `postgres:5432`.

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `PORT` | Port HTTP, 3000 par défaut |
| `DATABASE_URL` | Connexion PostgreSQL |

Le conteneur API reçoit `DATABASE_URL` depuis Compose. Il ne lit pas le `.env` de la machine.

## Utilisateurs de démonstration

| Entité | Nom | Jeton |
|---|---|---|
| Horus | Analyste Horus | `horus-token` |
| Strong | Analyste Strong | `strong-token` |

L'en-tête est `X-USER-TOKEN`. Ces jetons sont locaux et fictifs.

Cinq cibles sont créées, avec un premier calcul :

| Cible | Entité | Score | Complétude |
|---|---|---:|---:|
| Alpha Logiciels | Horus | 100,00 | 100 |
| Beta Conseil | Strong | 58,33 | 60 |
| Gamma Data | Horus | 25,00 | 100 |
| Delta Info | Horus | 100,00 | 70 |
| Epsilon Web | Strong | 62,50 | 40 |

Un second lancement du seed ne réécrit ni les cibles ni les paramètres déjà présents.

## Documentation Swagger

[http://localhost:3000/api/docs](http://localhost:3000/api/docs)

Le bouton Authorize prend le jeton. `GET /registre/:siren` est public : c'est une source externe.

## Exemples d'appels

```bash
curl -H 'X-USER-TOKEN: horus-token' http://localhost:3000/auth/me
curl -H 'X-USER-TOKEN: horus-token' http://localhost:3000/targets
curl http://localhost:3000/registre/222222222
curl http://localhost:3000/registre/222222222?fail=true
```

L'import attend un fichier `file` :

```bash
curl -H 'X-USER-TOKEN: strong-token' \
  -F 'file=@cibles.csv' \
  http://localhost:3000/targets/import
```

Enrichir une cible, puis simuler une panne :

```bash
curl -X POST -H 'X-USER-TOKEN: strong-token' \
  http://localhost:3000/targets/<id>/enrich
curl -X POST -H 'X-USER-TOKEN: strong-token' \
  'http://localhost:3000/targets/<id>/enrich?fail=true'
```

Rejouer un calcul n'écrit rien :

```bash
curl -X POST -H 'X-USER-TOKEN: horus-token' \
  http://localhost:3000/calculations/<id>/replay
```

## Tests

PostgreSQL doit être joignable via `DATABASE_URL`.

```bash
npm test
```

La suite couvre le moteur, les permissions HTTP, le registre, l'import et l'historique des instantanés. `npm run test:e2e` ne lance que les tests HTTP.

## Base de données

Cinq tables : `entities`, `users`, `targets`, `scoring_parameters`, `calculations`.

Chaque champ noté d'une cible porte sa valeur, son origine (`CSV` ou `REGISTRY`), sa date d'obtention et son état (`PRESENT`, `MISSING`, `UNAVAILABLE`). Le SIREN est unique pour tout le cabinet. `latest_score` et `latest_completeness` sont une copie de lecture, mise à jour dans la même transaction que le calcul.

`calculations` ne se met pas à jour. Chaque ligne garde le score, la version des paramètres et trois instantanés JSON : entrées, critères évalués, paramètres utilisés.

## Calcul des scores

Seuls les critères actifs comptent.

```text
score      = poids des MATCH / poids des critères connus × 100
complétude = poids des critères connus / poids actifs × 100
```

Un critère connu est `MATCH` ou `NO_MATCH`. `UNKNOWN` et `UNAVAILABLE` sortent du score et du numérateur de la complétude. `NO_MATCH` reste au dénominateur du score. Les arrondis utilisent decimal.js, demi vers le haut, sur deux décimales.

S'il n'y a aucun critère connu, le score est nul, la complétude vaut `0.00`, et le résultat explique qu'aucun score n'est calculable.

Poids initiaux : chiffre d'affaires 30, effectif 20, code NAF 25, région 15, résultat net 10. Les seuils sont en base, pas dans le moteur. Une modification de poids n'entraîne aucun recalcul.

## Permissions

Le jeton identifie l'utilisateur. L'entité est résolue côté serveur. La liste ne contient que les cibles de cette entité. Lire, recalculer ou enrichir une cible d'une autre entité répond **404**, pour ne pas révéler qu'elle existe. Un jeton absent ou inconnu répond **401**.

Les paramètres de notation sont communs. Tout utilisateur authentifié peut les lire et les modifier.

## Indisponibilité du registre

Le registre ne fournit que l'effectif et le résultat net, et seulement s'ils sont vides. Une valeur déjà présente, y compris celle du CSV, n'est pas écrasée.

L'appel est abandonné au bout de deux secondes, sans nouvel essai. `GET /registre/:siren?fail=true`, ou le même paramètre sur l'enrichissement, simule une panne. Les champs vides concernés passent à `UNAVAILABLE`. Aucune valeur fictive n'est enregistrée. Un nouveau calcul est quand même stocké, pour que le score explique l'incomplétude. Le reste de l'API continue de répondre.

S'il ne manque ni l'effectif ni le résultat net, le registre n'est pas appelé.

## Limites actuelles

- Deux entités et des jetons fixes, sans compte ni expiration.
- Registre fictif en mémoire, limité à cinq SIREN.
- Import synchrone, dans la requête HTTP.
- Pas de file d'attente ni de rôle plus fin que l'entité.
- Docker publie PostgreSQL sur le port 5432 de la machine.

## Améliorations possibles

Comptes et jetons à durée limitée, rôles de lecture et d'écriture, registre réel derrière le même port, import suivi en tâche de fond, et observation des pannes du registre.

## Bonus 1 — enrichir 50 000 cibles

La requête HTTP ne doit pas attendre les 50 000 appels. Elle enregistre une demande et répond tout de suite avec un identifiant de suivi.

Une file porte la demande. Des travailleurs la découpent en lots, par exemple 100 SIREN. Chaque lot respecte un débit maximal imposé par le registre, avec un petit nombre d'appels en parallèle. Un appel en échec est repris un nombre limité de fois, avec un délai qui augmente, puis le champ reste `UNAVAILABLE` et le lot continue. Le travailleur écrit la progression : lots terminés, lignes enrichies, erreurs. L'API sert cette progression sur une route de consultation. L'API de notation reste disponible pendant ce temps, parce qu'elle ne fait pas le travail elle-même.

## Bonus 2 — classer l'activité avec une IA

L'IA propose un code d'activité et un degré de confiance. Cette proposition reste au statut `pending`. Elle n'entre pas dans le moteur.

Un analyste approuve ou refuse. La décision, son auteur et sa date sont conservés. Seule une approbation copie la valeur dans la cible, avec l'origine correspondante et la date d'obtention. Un nouveau calcul peut alors l'utiliser. Un refus laisse le critère inchangé. L'historique des décisions permet de revoir pourquoi une valeur a été retenue.
