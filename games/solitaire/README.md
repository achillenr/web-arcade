# Solitaire Klondike

Jeu de Solitaire Klondike autonome en JavaScript vanilla, cartes vectorielles SVG et audio synthétisé via Web Audio API, sans aucune dépendance externe.

## Fonctionnalités

- **Règles Klondike complètes** : 7 colonnes de tableau, 4 fondations, pioche et talon, tirage 1 carte ou 3 cartes, déplacement de suites ordonnées, reprise depuis une fondation.
- **Contrôles fluides** : glisser-déposer souris et tactile avec retour élastique sur coup illégal, déplacement intelligent en un clic, annulation illimitée (*Undo*), indices stratégiques (*Hint*) et complétion automatique (*Auto-Complete*).
- **Personnalisation** : 5 thèmes de tapis, 5 dos de cartes et graphismes vectoriels SVG.
- **Audio procédural & animation de victoire** : effets sonores générés à la volée (Web Audio API) et cascade de cartes rebondissantes en fin de partie.

## Lancement

Lancer `make serve` depuis la racine de `web-arcade` (puis ouvrir `/games/solitaire/`), ou ouvrir directement `index.html` dans un navigateur moderne.

## Raccourcis clavier

| Raccourci | Action |
| :--- | :--- |
| `Ctrl + Z` / `U` | Annuler le dernier coup |
| `H` | Afficher un indice |
| `N` | Nouvelle partie |
| `M` | Couper / Activer le son |
| `Échap` | Fermer les modales / arrêter l'animation |

## Tests

```bash
node tests/game-rules.test.js
node tests/simulation.test.js
```

Les tests vérifient la création du paquet de 52 cartes, la distribution, les règles du tableau et des fondations, le recyclage du talon, les déplacements multi-cartes, l'annulation, l'auto-complétion et la détection de victoire.
