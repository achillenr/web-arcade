# Web Arcade

[![CI](https://github.com/achillenr/web-arcade/actions/workflows/ci.yml/badge.svg)](https://github.com/achillenr/web-arcade/actions/workflows/ci.yml)
[![Demo](https://img.shields.io/badge/Demo-GitHub_Pages-brightgreen.svg)](https://achillenr.github.io/web-arcade/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> **Démo en ligne :** https://achillenr.github.io/web-arcade/

Collection de quatre jeux navigateur regroupés dans un dépôt unifié avec un portail local unique (`index.html` + `scripts/serve.mjs`) et un `Makefile` commun.

## Jeux inclus

| Dossier | Jeu | Technologies |
| :--- | :--- | :--- |
| [`games/game-of-life-ultra/`](games/game-of-life-ultra/) | **Game of Life Ultra** — Automate cellulaire `B.../S...`, vue 2D & WebGL Three.js, terrains interactifs, détecteur d'oscillateurs, import d'image et export WebM | JavaScript (ESM), Vite, Three.js, Web Audio API |
| [`games/demineur/`](games/demineur/) | **Démineur Master** — Démineur responsive avec mode *Sans Devinette*, solveur visuel pas-à-pas, chording et thèmes sombre/clair | JavaScript (ESM), HTML5 Canvas, CSS3 |
| [`games/solitaire/`](games/solitaire/) | **Solitaire Klondike** — Tirage 1 ou 3 cartes, glisser-déposer souris/tactile, undo illimité, indices stratégiques, auto-complétion, cartes SVG et audio procédural | JavaScript vanilla, SVG, CSS3, Web Audio API |
| [`games/wordle-unlimited/`](games/wordle-unlimited/) | **Wordle Illimité** — Parties illimitées hors ligne en français (> 10 000 mots, normalisation des accents) et anglais (~15 000 mots), AZERTY/QWERTY, mode difficile et contraste élevé | JavaScript vanilla, HTML5, CSS3, Web Audio API |

## Architecture

```text
web-arcade/
├── index.html                        # Portail unique permettant d'accéder aux 4 jeux
├── scripts/
│   └── serve.mjs                     # Serveur HTTP local zéro dépendance
├── games/
│   ├── game-of-life-ultra/           # Automate cellulaire (Vite + Three.js)
│   ├── demineur/                     # Démineur + solveur visuel + 8 tests unitaires
│   ├── solitaire/                    # Solitaire Klondike + 12 tests (règles + simulation)
│   └── wordle-unlimited/             # Wordle bilingue FR/EN autonome
├── package.json
├── Makefile
└── LICENSE
```

## Prérequis

- Node.js 20+ et npm

## Commandes

Toutes les opérations s'exécutent depuis la racine du dépôt :

| Action | Via `Makefile` | Commande directe |
| :--- | :--- | :--- |
| Afficher l'aide | `make help` | — |
| Installer les dépendances (`game-of-life-ultra`) | `make install` | `npm run install:gol` |
| Construire les bundles (`demineur` + `game-of-life-ultra`) | `make build` | `npm run build` |
| Lancer le portail local des 4 jeux (`http://127.0.0.1:3000`) | `make serve` | `npm run serve` |
| Lancer Vite en dev pour Game of Life Ultra | `make dev-gol` | `npm run dev:gol` |
| Exécuter les tests (Démineur + Solitaire) | `make test` | `npm test` |
| Nettoyer les artefacts de build | `make clean` | — |

*(Les jeux `demineur`, `solitaire` et `wordle-unlimited` fonctionnent aussi directement en ouvrant leur `index.html` dans un navigateur sans serveur.)*

## Licence

Distribué sous licence [MIT](LICENSE).
