# Game of Life Ultra

Implémentation étendue du Jeu de la Vie de John Conway en HTML5 Canvas, WebGL (`Three.js`) et Web Audio API.

## Fonctionnalités

- **Règles paramétrables (`B.../S...`)** : presets intégrés (Conway `B3/S23`, HighLife `B36/S23`, Seeds `B2/S`, Day & Night, Life without Death, 34 Life, Diamoeba, Morley) et saisie de règles personnalisées.
- **Visualisation par âge et heatmap** : coloration selon la maturité des cellules et traînée de persistance des cellules mortes.
- **Éléments de terrain interactifs** : murs indestructibles, tapis roulants directionnels, mines explosives (rayon 3×3) et portails de téléportation Alpha/Bêta.
- **5 palettes graphiques & effets** : Cyberpunk Neon, Matrix Code, Solar Flare, Blueprint et Synthwave, avec système de particules.
- **Analyse temps réel** : oscilloscope de population (100 dernières générations) et détecteur automatique de période/oscillateurs.
- **Éditeur de puzzles & partage par URL** : encodage direct d'un niveau dans le fragment d'URL (`#puzzle=...`).
- **Import d'images** : conversion d'images (PNG, JPG, WebP, SVG) en grille cellulaire avec largeur ajustable, seuil de luminosité, inversion et tramage Floyd-Steinberg.
- **Export vidéo WebM** : capture 60 FPS directement depuis le canvas (jusqu'à 15 s).

## Démarrage

```bash
npm install
npm run dev
```

Pour générer le build de production :

```bash
npm run build
npm run preview
```

## Raccourcis clavier

| Raccourci | Action |
| :--- | :--- |
| `Espace` | Lecture / Pause |
| `Flèche Droite` / `Flèche Gauche` | Avancer / Reculer d'une génération |
| `R` | Pivoter le tampon actif (ou bruit aléatoire) |
| `D` / `E` | Outil Crayon / Gomme |
| `C` | Recentrer la caméra |
| `Suppr` / `Retour arrière` | Effacer la grille |
| `Échap` | Annuler le tampon actif |
