# Wordle Illimité

Jeu Wordle bilingue (français et anglais) jouable hors ligne et sans limite de parties quotidiennes, écrit en JavaScript vanilla sans dépendance.

## Fonctionnalités

- **Parties illimitées** : enchaînement de mots à volonté via le bouton *Nouveau*.
- **Dictionnaires FR et EN intégrés** :
  - Français : ~2 200 mots cibles et plus de 10 000 mots valides, avec normalisation automatique des accents.
  - Anglais : ~2 300 mots cibles et ~15 000 mots acceptés.
- **Algorithme de coloration exact** : gestion correcte des lettres en double (vert, jaune, gris).
- **Claviers physique et virtuel** : bascule AZERTY / QWERTY dans les paramètres.
- **Audio procédural** : effets synthétisés via Web Audio API avec bouton muet.
- **Persistance & partage** : sauvegarde locale de la partie en cours et des statistiques (`localStorage`), copie de la grille emoji dans le presse-papier.
- **Accessibilité & options** : thèmes sombre/clair, mode contraste élevé (daltonisme), mode difficile et option d'abandon/révélation.

## Lancement

Lancer `make serve` depuis la racine de `web-arcade` (puis ouvrir `/games/wordle-unlimited/`), ou ouvrir directement `index.html` dans un navigateur moderne.
