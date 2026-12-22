/**
 * Test de simulation d'auto-complétion et de cycle complet
 */

const assert = require('assert');
const Cards = require('../js/cards.js');
const { SolitaireGame } = require('../js/engine.js');

console.log('\n--- Test de simulation de Fin Automatique (Auto-Complete) ---\n');

const game = new SolitaireGame();

// Vidons la pioche et la défausse
game.state.stock = [];
game.state.waste = [];

// Remplissons les fondations avec les cartes jusqu'au 10
// Et plaçons les Valets, Dames, Rois sur le tableau face visible
for (let f = 0; f < 4; f++) {
  const suit = Cards.SUITS[f];
  for (let r = 1; r <= 10; r++) {
    game.state.foundations[f].push(Cards.createCard(suit, r, true));
  }
}

// Les 12 cartes restantes (4 Valets, 4 Dames, 4 Rois) réparties sur les colonnes 0, 1, 2, 3
game.state.tableau[0] = [
  Cards.createCard('hearts', 13, true),
  Cards.createCard('spades', 12, true),
  Cards.createCard('hearts', 11, true)
];
game.state.tableau[1] = [
  Cards.createCard('diamonds', 13, true),
  Cards.createCard('clubs', 12, true),
  Cards.createCard('diamonds', 11, true)
];
game.state.tableau[2] = [
  Cards.createCard('spades', 13, true),
  Cards.createCard('hearts', 12, true),
  Cards.createCard('spades', 11, true)
];
game.state.tableau[3] = [
  Cards.createCard('clubs', 13, true),
  Cards.createCard('diamonds', 12, true),
  Cards.createCard('clubs', 11, true)
];
game.state.tableau[4] = [];
game.state.tableau[5] = [];
game.state.tableau[6] = [];

assert.strictEqual(game.isAutoCompletePossible(), true, 'L\'auto-complétion doit être possible');

// Exécution de l'auto-complétion jusqu'à la victoire
let steps = 0;
while (game.isAutoCompletePossible() && !game.state.isWon) {
  const nextMove = game.getAutoCompleteNextMove();
  assert.ok(nextMove, 'Un coup valide doit être trouvé');
  const success = game.moveCards(nextMove.source, nextMove.target);
  assert.strictEqual(success, true, 'Le coup doit être exécuté avec succès');
  steps++;
  if (steps > 50) break; // Sécurité anti-boucle
}

assert.strictEqual(game.state.isWon, true, 'La partie doit être gagnée après l\'auto-complétion');
console.log(`  [PASS] Auto-complétion réussie en ${steps} étapes !`);
console.log('  [PASS] Victoire détectée avec succès : 52 cartes sur les fondations.\n');
