# Web Arcade

Collection de quatre jeux navigateur regroupés dans un seul dépôt : un automate cellulaire 2D/3D complet, un Démineur avec solveur visuel sans devinette, un Solitaire Klondike vectoriel et un Wordle bilingue hors ligne.

## Jeux inclus

| Dossier | Jeu | Technologies | Lancement |
| :--- | :--- | :--- | :--- |
| [`game-of-life-ultra/`](game-of-life-ultra/) | **Game of Life Ultra** — Automate cellulaire `B.../S...`, vue Canvas & WebGL Three.js, terrains interactifs, détecteur d'oscillateurs, import d'image et export WebM | JavaScript (ESM), Vite, Three.js, Web Audio API | `cd game-of-life-ultra && npm install && npm run dev` |
| [`demineur/`](demineur/) | **Démineur Master** — Démineur responsive avec mode *Sans Devinette* (algèbre de contraintes), solveur visuel pas-à-pas, chording et thèmes sombre/clair | JavaScript (ESM), HTML5 Canvas, CSS3, Node.js | Ouvrir `demineur/index.html` ou `node demineur/server.js` |
| [`solitaire/`](solitaire/) | **Solitaire Klondike** — Tirage 1 ou 3 cartes, glisser-déposer souris/tactile, undo illimité, indices stratégiques, auto-complétion, cartes SVG et audio procédural | JavaScript vanilla, SVG, CSS3, Web Audio API | Ouvrir `solitaire/index.html` |
| [`wordle-unlimited/`](wordle-unlimited/) | **Wordle Illimité** — Parties illimitées hors ligne en français (gestion des accents, > 10 000 mots) et anglais (~15 000 mots), AZERTY/QWERTY, mode difficile et contraste élevé | JavaScript vanilla, HTML5, CSS3, Web Audio API | Ouvrir `wordle-unlimited/index.html` |

## Structure du dépôt

```text
web-arcade/
├── game-of-life-ultra/   # Automate cellulaire (Vite + Three.js)
├── demineur/             # Démineur + solveur visuel + tests unitaires (Node)
├── solitaire/            # Solitaire Klondike + tests de règles et simulation
├── wordle-unlimited/     # Wordle bilingue FR/EN autonome
├── package.json          # Scripts centralisés de tests et de build
└── LICENSE
```

## Démarrage rapide

### Jeux autonomes sans installation

`demineur/index.html`, `solitaire/index.html` et `wordle-unlimited/index.html` peuvent être ouverts directement dans un navigateur moderne (ou via `node demineur/server.js` pour un serveur local sur `http://localhost:3000`).

### Game of Life Ultra (Vite)

```bash
cd game-of-life-ultra
npm install
npm run dev
```

## Tests automatisés

Les moteurs de jeu du Démineur (8 tests) et du Solitaire (10 tests de règles + simulation d'auto-complétion) s'exécutent depuis la racine avec Node.js 20+ :

```bash
npm test
```

Pour reconstruire le bundle autonome du Démineur après modification de `demineur/src/` :

```bash
npm run build:demineur
```

## Licence

Distribué sous licence [MIT](LICENSE).
