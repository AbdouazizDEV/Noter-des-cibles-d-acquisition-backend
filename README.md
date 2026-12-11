# Notation des cibles d'acquisition

Backend du Groupe Poncelet. Il importe des entreprises candidates, complète les champs vides depuis un registre fictif, calcule un score et une complétude, et conserve chaque calcul pour pouvoir le rejouer plus tard.

Deux entités, Horus et Strong, partagent les paramètres de notation. Chacune ne voit que ses cibles. Le contrôle est fait dans l'API.

## Lancer le projet

Une commande construit l'API, démarre PostgreSQL, applique les migrations et charge le jeu de démonstration :

```bash
docker compose up --build
```

L'API écoute sur le port 3000. Swagger est sur [http://localhost:3000/api/docs](http://localhost:3000/api/docs).

Si un PostgreSQL local occupe déjà le port 5432, changer le mapping dans `docker-compose.yml`, par exemple `"5433:5432"`. L'URL interne du conteneur API reste `postgres:5432`.

Avec un PostgreSQL déjà installé :

```bash
npm install
cp .env.example .env
npx prisma migrate deploy
npm run prisma:seed
npm start
```

`DATABASE_URL` se renseigne dans `.env`. Le modèle Docker est `postgresql://scoring:scoring@localhost:5432/scoring`. Un rôle local différent reste dans `.env`, jamais dans Git. Une variable `DATABASE_URL` déjà exportée dans le shell prend le pas sur `.env`.

## Prérequis

- Node.js 22 ou plus récent
- npm
- Docker, ou PostgreSQL 16 accessible localement

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `PORT` | Port HTTP, 3000 par défaut |
| `DATABASE_URL` | Connexion PostgreSQL |

Le conteneur API reçoit `DATABASE_URL` depuis Compose. Il ne lit pas le `.env` de la machine.

## Jeu de démonstration

| Entité | Nom | Jeton |
|---|---|---|
| Horus | Analyste Horus | `horus-token` |
| Strong | Analyste Strong | `strong-token` |

L'en-tête est `X-USER-TOKEN`. Ces jetons sont fixes, locaux et fictifs. Il n'y a pas de route de connexion.

Le seed crée cinq cibles et leur premier calcul. Ces chiffres sont ceux d'une base vide, avant tout enrichissement :

| Cible | Entité | Score | Complétude |
|---|---|---:|---:|
| Alpha Logiciels | Horus | 100,00 | 100 |
| Beta Conseil | Strong | 58,33 | 60 |
| Gamma Data | Horus | 25,00 | 100 |
| Delta Info | Horus | 100,00 | 70 |
| Epsilon Web | Strong | 62,50 | 40 |

Pour Delta, l'effectif et le résultat net sont vides : ces critères sont inconnus. La complétude de 70 vient de là. Elle ne signifie pas encore que le registre est en panne. Un second lancement du seed ne réécrit ni les cibles ni les paramètres déjà présents. Un SIREN déjà importé est refusé.

## Documentation

[http://localhost:3000/api/docs](http://localhost:3000/api/docs)

Le bouton Authorize prend le jeton. `GET /registre/:siren` est public : c'est une source externe.

Routes principales :

| Méthode | Chemin | Rôle |
|---|---|---|
| `GET` | `/auth/me` | Profil de l'appelant |
| `GET` | `/targets` | Cibles de son entité, score et complétude |
| `POST` | `/targets/import` | Import CSV, champ `file` |
| `POST` | `/targets/:id/enrich` | Complète les champs vides depuis le registre |
| `POST` | `/targets/:id/recalculate` | Nouveau calcul avec les paramètres courants |
| `GET` | `/targets/:id/calculations` | Historique, du plus récent au plus ancien |
| `POST` | `/calculations/:id/replay` | Rejoue un calcul sans rien écrire |
| `GET`, `PATCH` | `/scoring-parameters` | Lit ou modifie un poids ou un seuil |
| `GET` | `/registre/:siren` | Effectif et résultat net fictifs |

L'import, l'enrichissement et le rejeu répondent 200. Le recalcul répond 201. Un jeton absent ou inconnu répond 401. Une cible d'une autre entité répond 404, avec le message « Cible introuvable. ». Un SIREN déjà connu répond 409. `GET /registre/:siren?fail=true` répond 503. Le même `fail=true` sur l'enrichissement répond 200 : les champs encore vides deviennent indisponibles et un calcul est enregistré.

```bash
curl -H 'X-USER-TOKEN: horus-token' http://localhost:3000/auth/me
curl -H 'X-USER-TOKEN: horus-token' http://localhost:3000/targets
curl http://localhost:3000/registre/222222222
curl http://localhost:3000/registre/222222222?fail=true
```

```bash
curl -H 'X-USER-TOKEN: strong-token' \
  -F 'file=@cibles.csv' \
  http://localhost:3000/targets/import
```

```bash
curl -X POST -H 'X-USER-TOKEN: strong-token' \
  http://localhost:3000/targets/<id>/enrich
curl -X POST -H 'X-USER-TOKEN: strong-token' \
  'http://localhost:3000/targets/<id>/enrich?fail=true'
```

```bash
curl -X POST -H 'X-USER-TOKEN: horus-token' \
  http://localhost:3000/calculations/<id>/replay
```

## Calcul des scores

Cinq critères, poids et seuils initiaux :

| Critère | Poids | Correspond si |
|---|---:|---|
| Chiffre d'affaires | 30 | entre 500 000 € et 2 000 000 €, bornes incluses |
| Effectif | 20 | entre 5 et 30 salariés, bornes incluses |
| Code NAF | 25 | commence par 62 ou 63 |
| Région | 15 | égale à Grand Est, après suppression des espaces |
| Résultat net | 10 | strictement positif |

```text
score      = poids des critères qui correspondent / poids des critères connus × 100
complétude = poids des critères connus / poids de tous les critères actifs × 100
```

Un critère connu correspond ou ne correspond pas. Un critère inconnu ou indisponible sort du score et du numérateur de la complétude. Un critère qui ne correspond pas reste au dénominateur du score. Les arrondis utilisent decimal.js, demi vers le haut, sur deux décimales. L'API renvoie donc `58.33` et `60.00`.

S'il n'y a aucun critère connu, le score vaut `null`, la complétude vaut `0.00`, et le motif indique qu'aucun score n'est calculable. Il n'y a pas de division par zéro.

Chaque cible expose `registryUnavailable`. Il est vrai quand l'effectif ou le résultat net est vide et que le registre n'a pas pu le fournir. L'interface compose alors la phrase du cahier des charges, par exemple « 100 % calculé sur 70 % des critères, incomplet parce que le registre est indisponible ».

Les poids et les seuils sont en base. Les modifier ne relance aucun calcul. Un changement réel incrémente `configVersion` sur tous les paramètres. Un enregistrement identique ne change pas la version. La somme des poids actifs doit rester strictement positive.

## Permissions

Le jeton identifie l'utilisateur. L'entité est résolue côté serveur. La liste ne contient que les cibles de cette entité. Lire, modifier, enrichir ou recalculer une cible d'une autre entité répond 404, pour ne pas révéler qu'elle existe.

Les paramètres de notation sont communs aux deux entités. Tout utilisateur authentifié peut les lire et les modifier.

## Registre fictif

`GET /registre/:siren` renvoie l'effectif et le résultat net. Le jeu couvre les cinq SIREN de démonstration. Un SIREN inconnu répond 404.

L'enrichissement ne remplit que l'effectif et le résultat net, et seulement s'ils sont vides. Une valeur déjà présente, y compris celle du CSV, n'est pas écrasée. Chaque valeur obtenue garde l'origine `REGISTRY` et sa date.

L'appel est abandonné au bout de deux secondes, sans nouvel essai. En cas de panne, aucune valeur fictive n'est écrite. Les champs encore vides passent à `UNAVAILABLE`, un nouveau calcul est stocké, et le reste de l'API continue de répondre. S'il ne manque ni l'effectif ni le résultat net, le registre n'est pas appelé et aucun calcul n'est ajouté.

## Choix

- NestJS 11 et Prisma 6, en CommonJS. Le moteur de score ne connaît ni NestJS ni Prisma.
- Les ports sont des classes abstraites, parce que Nest a besoin d'un jeton d'injection. Les cas d'utilisation sont de simples classes branchées dans le module.
- Une cible et son calcul initial sont écrits dans la même transaction. Les calculs suivants sont en insertion seule. Le rejeu relit les instantanés, jamais les paramètres courants.
- `latest_score` et `latest_completeness` sont une copie de lecture, mise à jour dans la même transaction que le calcul.
- Le SIREN fait exactement neuf chiffres, sans contrôle de Luhn : les SIREN de démonstration ne passeraient pas ce contrôle.
- L'import est partiel. Les lignes valides de l'entité de l'appelant sont enregistrées. Les autres sont signalées et ignorées. L'en-tête attendu est `siren,nom,entite,chiffre_affaires,effectif,naf,region,resultat_net`.
- L'appel au registre a lieu avant la transaction d'écriture, pour ne pas garder une transaction ouverte pendant le délai de deux secondes.

## Architecture

```text
src/
  identity/        entités, utilisateurs, jeton
  targets/         cibles, import CSV, enrichissement
  scoring/         moteur pur et paramètres
  calculations/    historique immuable et rejeu
  registry/        registre fictif
  core/            transaction, garde, erreurs HTTP
```

Le flux va de la présentation vers les cas d'utilisation, puis vers le domaine. PostgreSQL est derrière des repositories. Prisma, le parseur CSV et le registre fictif restent dans l'infrastructure.

Cinq tables : `entities`, `users`, `targets`, `scoring_parameters`, `calculations`.

Chaque champ noté porte sa valeur, son origine (`CSV` ou `REGISTRY`), sa date d'obtention et son état (`PRESENT`, `MISSING`, `UNAVAILABLE`). Le SIREN est unique pour tout le cabinet.

`calculations` ne se met pas à jour. Chaque ligne garde le score, la version des paramètres et trois instantanés JSON : entrées, critères évalués, paramètres utilisés.

## Tests

PostgreSQL doit être joignable via `DATABASE_URL`.

```bash
npm test
```

La suite couvre le moteur, y compris le cas où tous les critères sont inconnus, les permissions HTTP, le registre en panne, l'import et l'historique des instantanés. `npm run test:e2e` ne lance que les tests HTTP.

## Limites actuelles

- Deux entités et des jetons fixes, sans compte ni expiration.
- Registre fictif en mémoire, limité à cinq SIREN.
- Import synchrone, dans la requête HTTP.
- Pas de file d'attente ni de rôle plus fin que l'entité.
- Docker publie PostgreSQL sur le port 5432 de la machine.

## Avec plus de temps

Comptes et jetons à durée limitée, rôles de lecture et d'écriture, registre réel derrière le même port, import suivi en tâche de fond, et observation des pannes du registre.

## Bonus 1 — enrichir 50 000 cibles

La requête HTTP ne doit pas attendre les 50 000 appels. Elle enregistre une demande et répond tout de suite avec un identifiant de suivi.

Une file porte la demande. Des travailleurs la découpent en lots, par exemple 100 SIREN. Chaque lot respecte un débit maximal imposé par le registre, avec un petit nombre d'appels en parallèle. Un appel en échec est repris un nombre limité de fois, avec un délai qui augmente, puis le champ reste `UNAVAILABLE` et le lot continue. Le travailleur écrit la progression : lots terminés, lignes enrichies, erreurs. L'API sert cette progression sur une route de consultation. L'API de notation reste disponible pendant ce temps, parce qu'elle ne fait pas le travail elle-même.

## Bonus 2 — classer l'activité avec une IA

L'IA propose un code d'activité et un degré de confiance. Cette proposition reste au statut `pending`. Elle n'entre pas dans le moteur.

Un analyste approuve ou refuse. La décision, son auteur et sa date sont conservés. Seule une approbation copie la valeur dans la cible, avec l'origine correspondante et la date d'obtention. Un nouveau calcul peut alors l'utiliser. Un refus laisse le critère inchangé. L'historique des décisions permet de revoir pourquoi une valeur a été retenue.
