# Démineur Master

Jeu du Démineur sans dépendance externe en HTML5, CSS3 et JavaScript (modules ES), incluant un mode **Sans Devinette** et un **solveur visuel pas-à-pas**.

## Fonctionnalités

- **Premier clic garanti sûr** : ouverture d'une zone dégagée dès le premier coup.
- **Mode Sans Devinette** : génère des grilles entièrement résolubles par déduction logique.
- **Solveur visuel & indices** : onglet dédié montrant les phases de déduction du solveur (lecture, pause, pas à pas, vitesse réglable) et bouton d'indice rapide en partie.
- **Chording** : clic gauche ou clic molette sur un chiffre déjà satisfait par ses drapeaux pour dévoiler les cases adjacentes.
- **Difficultés** : Débutant (9×9, 10 mines), Intermédiaire (16×16, 40 mines), Expert (30×16, 99 mines), Grand Maître (30×20), Géant (40×20) et mode Personnalisé.
- **Interface & tactile** : thèmes sombre/clair persistés dans `localStorage`, appui long (450 ms) ou mode Drapeau sur mobile, statistiques et records par niveau, confettis sur Canvas.

## Lancement

- **Directement dans le navigateur** : ouvrir `index.html` (utilise le bundle autonome `dist/app.bundle.js`).
- **Via le serveur local Node.js** :

```bash
node server.js
```

## Build et tests

```bash
# Reconstruire dist/app.bundle.js après modification de src/
npm run build

# Exécuter les 8 tests unitaires du moteur
npm test
```

## Structure

```text
demineur/
├── index.html
├── server.js             # Serveur HTTP local zéro dépendance
├── build.js              # Générateur du bundle autonome
├── dist/app.bundle.js    # Bundle prêt pour ouverture directe file://
├── src/
│   ├── engine.js         # Logique de grille, flood-fill et chording
│   ├── solver.js         # Moteur de déduction logique
│   ├── solver-view.js    # Interface du solveur visuel
│   ├── confetti.js       # Animation de victoire sur Canvas
│   ├── app.js            # Contrôleur UI, chrono et statistiques
│   └── style.css
└── tests/engine.test.js
```
