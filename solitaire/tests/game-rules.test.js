/**
 * Solitaire Klondike - Suite de tests unitaires automatisés
 * Valide l'intégrité de la distribution, des règles de déplacement,
 * des fondations, de la pioche, du recyclage et de l'annulation (Undo).
 */

const assert = require('assert');
const Cards = require('../js/cards.js');
const { SolitaireGame } = require('../js/engine.js');

let testsPassed = 0;
let testsFailed = 0;

function runTest(testName, fn) {
  try {
    fn();
    console.log(`  [PASS] ${testName}`);
    testsPassed++;
  } catch (err) {
    console.error(`  [FAIL] ${testName}`);
    console.error(`     Error: ${err.message}`);
    testsFailed++;
  }
}

console.log('\n--- Début des tests du Moteur Solitaire Klondike ---\n');

// 1. Paquet de cartes standard
runTest('Création d\'un paquet standard de 52 cartes', () => {
  const deck = Cards.createDeck();
  assert.strictEqual(deck.length, 52, 'Le paquet doit comporter exactement 52 cartes');

  const suitsCount = { hearts: 0, diamonds: 0, clubs: 0, spades: 0 };
  const ranksCount = {};

  deck.forEach(c => {
    suitsCount[c.suit]++;
    ranksCount[c.rank] = (ranksCount[c.rank] || 0) + 1;
    if (c.suit === 'hearts' || c.suit === 'diamonds') {
      assert.strictEqual(c.color, 'red', `La couleur de ${c.suit} doit être rouge`);
    } else {
      assert.strictEqual(c.color, 'black', `La couleur de ${c.suit} doit être noire`);
    }
  });

  Cards.SUITS.forEach(s => assert.strictEqual(suitsCount[s], 13, `Chaque enseigne doit avoir 13 cartes`));
  Cards.RANKS.forEach(r => assert.strictEqual(ranksCount[r], 4, `Chaque rang doit apparaître 4 fois`));
});

// 2. Distribution initiale
runTest('Distribution initiale du plateau Klondike', () => {
  const game = new SolitaireGame({ drawCount: 1 });
  const state = game.getState();

  // Tableau : 7 colonnes, taille 1 à 7
  assert.strictEqual(state.tableau.length, 7, 'Le tableau doit avoir 7 colonnes');
  let totalTableauCards = 0;

  state.tableau.forEach((col, idx) => {
    assert.strictEqual(col.length, idx + 1, `La colonne ${idx + 1} doit contenir ${idx + 1} cartes`);
    totalTableauCards += col.length;

    // Seule la dernière carte est face visible
    col.forEach((card, cardIdx) => {
      if (cardIdx === col.length - 1) {
        assert.strictEqual(card.faceUp, true, `La carte du dessus de la colonne ${idx + 1} doit être face visible`);
      } else {
        assert.strictEqual(card.faceUp, false, `Les cartes sous-jacentes de la colonne ${idx + 1} doivent être cachées`);
      }
    });
  });

  assert.strictEqual(totalTableauCards, 28, 'Le tableau doit contenir exactement 28 cartes au total');
  assert.strictEqual(state.stock.length, 24, 'La pioche doit contenir 24 cartes (52 - 28)');
  assert.strictEqual(state.waste.length, 0, 'La défausse doit être vide au départ');
  assert.strictEqual(state.foundations.length, 4, 'Il doit y avoir 4 piles de fondation');
  state.foundations.forEach(f => assert.strictEqual(f.length, 0, 'Toutes les fondations doivent être vides au départ'));
  assert.strictEqual(state.moves, 0, 'Le compteur de coups doit démarrer à 0');
  assert.strictEqual(state.score, 0, 'Le score standard doit démarrer à 0');
  assert.strictEqual(state.isWon, false, 'La partie ne doit pas être gagnée au départ');
});

// 3. Règles du Tableau (alternance des couleurs et ordre décroissant)
runTest('Validation des règles de placement sur le Tableau', () => {
  const game = new SolitaireGame();

  // Préparation contrôlée d'une colonne de tableau avec un 8 Noir (Pique)
  game.state.tableau[0] = [Cards.createCard('spades', 8, true)];

  // Cas 1 : 7 Rouge (Cœur) sur 8 Noir -> VALIDE
  const red7 = Cards.createCard('hearts', 7, true);
  assert.strictEqual(game.canMoveToTableau(red7, 0), true, '7 Rouge sur 8 Noir doit être accepté');

  // Cas 2 : 7 Rouge (Carreau) sur 8 Noir -> VALIDE
  const diamond7 = Cards.createCard('diamonds', 7, true);
  assert.strictEqual(game.canMoveToTableau(diamond7, 0), true, '7 Carreau sur 8 Noir doit être accepté');

  // Cas 3 : 7 Noir (Trèfle) sur 8 Noir -> REFUSÉ (même couleur)
  const black7 = Cards.createCard('clubs', 7, true);
  assert.strictEqual(game.canMoveToTableau(black7, 0), false, '7 Noir sur 8 Noir doit être refusé');

  // Cas 4 : 8 Rouge sur 8 Noir -> REFUSÉ (même rang)
  const red8 = Cards.createCard('hearts', 8, true);
  assert.strictEqual(game.canMoveToTableau(red8, 0), false, '8 Rouge sur 8 Noir doit être refusé');

  // Cas 5 : 6 Rouge sur 8 Noir -> REFUSÉ (rang non consécutif)
  const red6 = Cards.createCard('hearts', 6, true);
  assert.strictEqual(game.canMoveToTableau(red6, 0), false, '6 Rouge sur 8 Noir doit être refusé');
});

// 4. Colonne vide du Tableau : Rois uniquement
runTest('Seul un Roi (rang 13) peut être placé sur une colonne vide', () => {
  const game = new SolitaireGame();
  game.state.tableau[0] = []; // Colonne vide

  const king = Cards.createCard('spades', 13, true);
  const queen = Cards.createCard('hearts', 12, true);
  const ace = Cards.createCard('diamonds', 1, true);

  assert.strictEqual(game.canMoveToTableau(king, 0), true, 'Un Roi doit pouvoir occuper une colonne vide');
  assert.strictEqual(game.canMoveToTableau(queen, 0), false, 'Une Dame ne peut pas occuper une colonne vide');
  assert.strictEqual(game.canMoveToTableau(ace, 0), false, 'Un As ne peut pas occuper une colonne vide');
});

// 5. Règles des Fondations
runTest('Validation des règles des Fondations (As en premier, même couleur, croissant)', () => {
  const game = new SolitaireGame();
  game.state.foundations[0] = [];

  const aceHearts = Cards.createCard('hearts', 1, true);
  const twoHearts = Cards.createCard('hearts', 2, true);
  const aceSpades = Cards.createCard('spades', 1, true);
  const twoSpades = Cards.createCard('spades', 2, true);

  // Fondation vide : seul un As est accepté
  assert.strictEqual(game.canMoveToFoundation(aceHearts, 0), true, 'Un As doit être accepté sur une fondation vide');
  assert.strictEqual(game.canMoveToFoundation(twoHearts, 0), false, 'Un 2 ne peut pas ouvrir une fondation vide');

  // Placement de l'As de Cœur
  game.state.foundations[0].push(aceHearts);

  // Rang suivant : 2 de Cœur -> VALIDE
  assert.strictEqual(game.canMoveToFoundation(twoHearts, 0), true, '2 de Cœur sur As de Cœur doit être accepté');

  // Mauvaise enseigne : 2 de Pique sur As de Cœur -> REFUSÉ
  assert.strictEqual(game.canMoveToFoundation(twoSpades, 0), false, '2 de Pique sur As de Cœur doit être refusé');

  // Même enseigne mais saut de rang : 3 de Cœur sur As de Cœur -> REFUSÉ
  const threeHearts = Cards.createCard('hearts', 3, true);
  assert.strictEqual(game.canMoveToFoundation(threeHearts, 0), false, '3 de Cœur sur As de Cœur doit être refusé');
});

// 6. Pioche et recyclage
runTest('Tirage depuis la pioche et recyclage complet du talon', () => {
  const game = new SolitaireGame({ drawCount: 1 });
  assert.strictEqual(game.state.stock.length, 24);
  assert.strictEqual(game.state.waste.length, 0);

  // Tirer 1 carte
  const drawn = game.drawFromStock();
  assert.strictEqual(drawn, true);
  assert.strictEqual(game.state.stock.length, 23);
  assert.strictEqual(game.state.waste.length, 1);
  assert.strictEqual(game.state.waste[0].faceUp, true, 'La carte piochée doit être face visible');

  // Vider toute la pioche
  while (game.state.stock.length > 0) {
    game.drawFromStock();
  }
  assert.strictEqual(game.state.stock.length, 0);
  assert.strictEqual(game.state.waste.length, 24);

  // Tirer quand la pioche est vide doit recycler la défausse
  const recycled = game.drawFromStock();
  assert.strictEqual(recycled, true);
  assert.strictEqual(game.state.stock.length, 24, 'Toutes les cartes doivent être retournées en pioche');
  assert.strictEqual(game.state.waste.length, 0, 'La défausse doit être vide après recyclage');
  game.state.stock.forEach(c => assert.strictEqual(c.faceUp, false, 'Les cartes recyclées doivent redevenir face cachée'));
});

// 7. Déplacement de séries ordonnées (multi-cartes)
runTest('Déplacement d\'une suite ordonnée de cartes entre colonnes', () => {
  const game = new SolitaireGame();

  // Colonne 0 : 10 Noir (Pique)
  game.state.tableau[0] = [Cards.createCard('spades', 10, true)];

  // Colonne 1 : 9 Rouge (Cœur) suivi d'un 8 Noir (Trèfle)
  game.state.tableau[1] = [
    Cards.createCard('hearts', 9, true),
    Cards.createCard('clubs', 8, true)
  ];

  // Déplacement de toute la suite (à partir de l'index 0 de la colonne 1) sur la colonne 0
  const success = game.moveCards(
    { location: 'tableau', index: 1, cardIndex: 0 },
    { location: 'tableau', index: 0 }
  );

  assert.strictEqual(success, true, 'Le déplacement de la pile multi-cartes doit réussir');
  assert.strictEqual(game.state.tableau[0].length, 3, 'La colonne réceptrice doit contenir 3 cartes');
  assert.strictEqual(game.state.tableau[1].length, 0, 'La colonne source doit être vide');
  assert.strictEqual(game.state.tableau[0][1].rank, 9);
  assert.strictEqual(game.state.tableau[0][2].rank, 8);
});

// 8. Révélation automatique de la carte cachée sous-jacente
runTest('Déplacement découvrant une carte cachée retourne cette dernière face visible', () => {
  const game = new SolitaireGame();

  // Colonne 0 : 10 Noir
  game.state.tableau[0] = [Cards.createCard('spades', 10, true)];

  // Colonne 1 : une carte cachée + un 9 Rouge visible
  const hiddenCard = Cards.createCard('diamonds', 5, false);
  const visibleCard = Cards.createCard('hearts', 9, true);
  game.state.tableau[1] = [hiddenCard, visibleCard];

  const scoreBefore = game.state.score;

  // Déplacement du 9 Rouge sur le 10 Noir
  game.moveCards(
    { location: 'tableau', index: 1, cardIndex: 1 },
    { location: 'tableau', index: 0 }
  );

  assert.strictEqual(game.state.tableau[1].length, 1);
  assert.strictEqual(game.state.tableau[1][0].faceUp, true, 'La carte restante doit maintenant être retournée face visible');
  assert.strictEqual(game.state.score, scoreBefore + 5, 'Révéler une carte cachée rapporte 5 points');
});

// 9. Annulation de coup (Undo)
runTest('Fonction Annuler (Undo) restaure fidèlement l\'état précédent', () => {
  const game = new SolitaireGame();

  game.state.tableau[0] = [Cards.createCard('spades', 10, true)];
  const hidden = Cards.createCard('diamonds', 5, false);
  const visible = Cards.createCard('hearts', 9, true);
  game.state.tableau[1] = [hidden, visible];
  const initialScore = game.state.score;
  const initialMoves = game.state.moves;

  // Effectuer le déplacement
  game.moveCards(
    { location: 'tableau', index: 1, cardIndex: 1 },
    { location: 'tableau', index: 0 }
  );

  assert.strictEqual(game.state.tableau[0].length, 2);
  assert.strictEqual(game.state.tableau[1].length, 1);
  assert.strictEqual(game.state.tableau[1][0].faceUp, true);

  // Annuler le coup
  const undoResult = game.undo();
  assert.strictEqual(undoResult, true, 'L\'annulation doit réussir');
  assert.strictEqual(game.state.tableau[0].length, 1, 'La colonne 0 doit retrouver sa taille de départ');
  assert.strictEqual(game.state.tableau[1].length, 2, 'La colonne 1 doit retrouver ses 2 cartes');
  assert.strictEqual(game.state.tableau[1][0].faceUp, false, 'La carte cachée doit redevenir cachée');
  assert.strictEqual(game.state.tableau[1][1].faceUp, true, 'La carte déplacée doit être restaurée');
  assert.strictEqual(game.state.score, initialScore, 'Le score d\'origine doit être rétabli');
  assert.strictEqual(game.state.moves, initialMoves, 'Le nombre de coups d\'origine doit être rétabli');
});

// 10. Détection de victoire et condition d'auto-complétion
runTest('Détection de la condition de victoire (52 cartes sur les fondations)', () => {
  const game = new SolitaireGame();

  // Remplissage simulé de victoire
  for (let f = 0; f < 4; f++) {
    for (let r = 1; r <= 13; r++) {
      game.state.foundations[f].push(Cards.createCard(Cards.SUITS[f], r, true));
    }
  }

  assert.strictEqual(game.checkWin(), true, 'Le jeu doit déclarer la victoire quand les 4 fondations sont complètes');
  assert.strictEqual(game.state.isWon, true);
});

console.log('\n==========================================');
console.log(`Résultats des tests : ${testsPassed} réussis, ${testsFailed} échoués`);
console.log('==========================================\n');

if (testsFailed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
