/**
 * Solitaire Klondike - Moteur de Règles et de Logique
 * Gère l'état de la partie, les distributions, la validation des règles,
 * l'historique d'annulation, la détection des indices et l'auto-complétion.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const Cards = require('./cards.js');
    module.exports = factory(Cards);
  } else {
    root.SolitaireEngine = factory(root.SolitaireCards);
  }
})(typeof self !== 'undefined' ? self : this, function (Cards) {
  'use strict';

  /**
   * Mélange de Fisher-Yates
   */
  function shuffle(array, rng = Math.random) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /**
   * Clone profond d'un état de jeu
   */
  function cloneState(state) {
    return {
      stock: state.stock.map(c => ({ ...c })),
      waste: state.waste.map(c => ({ ...c })),
      foundations: state.foundations.map(pile => pile.map(c => ({ ...c }))),
      tableau: state.tableau.map(col => col.map(c => ({ ...c }))),
      score: state.score,
      moves: state.moves,
      passes: state.passes,
      drawCount: state.drawCount,
      isWon: state.isWon
    };
  }

  class SolitaireGame {
    constructor(options = {}) {
      this.drawCount = options.drawCount || 1; // 1 ou 3
      this.scoringMode = options.scoringMode || 'standard'; // 'standard' ou 'vegas'
      this.history = [];
      this.redoStack = [];
      this.state = null;
      this.onStateChange = options.onStateChange || null;
      this.init();
    }

    /**
     * Initialise et distribue une nouvelle partie
     */
    init(seedDeck = null) {
      const deck = seedDeck ? seedDeck.map(c => ({ ...c })) : shuffle(Cards.createDeck());

      const tableau = [[], [], [], [], [], [], []];
      let cardIdx = 0;

      // Distribution triangulaire classique (1 à 7 cartes)
      for (let col = 0; col < 7; col++) {
        for (let row = 0; row <= col; row++) {
          const card = deck[cardIdx++];
          card.faceUp = (row === col); // Seule la dernière est face visible
          tableau[col].push(card);
        }
      }

      // Les 24 cartes restantes vont dans la pioche (face cachée)
      const stock = [];
      while (cardIdx < deck.length) {
        const card = deck[cardIdx++];
        card.faceUp = false;
        stock.push(card);
      }

      this.state = {
        stock,
        waste: [],
        foundations: [[], [], [], []],
        tableau,
        score: this.scoringMode === 'vegas' ? -52 : 0,
        moves: 0,
        passes: 0,
        drawCount: this.drawCount,
        isWon: false
      };

      this.history = [];
      this.redoStack = [];
      this._notifyChange('init');
      return this.state;
    }

    /**
     * Notifie les observateurs d'un changement d'état
     */
    _notifyChange(actionType, meta = {}) {
      if (typeof this.onStateChange === 'function') {
        this.onStateChange(this.getState(), actionType, meta);
      }
    }

    /**
     * Sauvegarde l'état actuel dans la pile d'historique
     */
    _pushHistory() {
      this.history.push(cloneState(this.state));
      // Limite l'historique à 150 coups pour préserver la mémoire
      if (this.history.length > 150) {
        this.history.shift();
      }
      this.redoStack = [];
    }

    /**
     * Récupère une copie de l'état actuel
     */
    getState() {
      return this.state;
    }

    /**
     * Tirage depuis la pioche vers la défausse
     */
    drawFromStock() {
      if (this.state.isWon) return false;

      this._pushHistory();

      if (this.state.stock.length > 0) {
        const toDraw = Math.min(this.state.drawCount, this.state.stock.length);
        for (let i = 0; i < toDraw; i++) {
          const card = this.state.stock.pop();
          card.faceUp = true;
          this.state.waste.push(card);
        }
        this.state.moves++;
        this._notifyChange('draw', { drawnCount: toDraw });
        return true;
      }

      // Recyclage du talon vers la pioche
      if (this.state.waste.length > 0) {
        this.state.passes++;
        while (this.state.waste.length > 0) {
          const card = this.state.waste.pop();
          card.faceUp = false;
          this.state.stock.push(card);
        }

        // Pénalité de score standard lors du recyclage
        if (this.state.drawCount === 1) {
          this.state.score = Math.max(0, this.state.score - 100);
        } else if (this.state.passes > 3) {
          this.state.score = Math.max(0, this.state.score - 20);
        }

        this.state.moves++;
        this._notifyChange('recycle');
        return true;
      }

      // Ni pioche ni défausse
      this.history.pop();
      return false;
    }

    /**
     * Vérifie si une carte peut être posée sur une fondation
     */
    canMoveToFoundation(card, foundationIndex) {
      if (!card || foundationIndex < 0 || foundationIndex >= 4) return false;
      const foundation = this.state.foundations[foundationIndex];

      if (foundation.length === 0) {
        // Seul un As (rang 1) peut ouvrir une fondation
        return card.rank === 1;
      }

      const topCard = foundation[foundation.length - 1];
      // Même couleur et rang immédiatement supérieur (N + 1)
      return (topCard.suit === card.suit && card.rank === topCard.rank + 1);
    }

    /**
     * Vérifie si une carte peut être posée sur une colonne de tableau
     */
    canMoveToTableau(card, tableauIndex) {
      if (!card || tableauIndex < 0 || tableauIndex >= 7) return false;
      const column = this.state.tableau[tableauIndex];

      if (column.length === 0) {
        // Seul un Roi (rang 13) peut combler un espace vide
        return card.rank === 13;
      }

      const topCard = column[column.length - 1];
      if (!topCard.faceUp) return false;

      // Couleur alternée (rouge sur noir / noir sur rouge) et rang immédiatement inférieur (N - 1)
      return (topCard.color !== card.color && card.rank === topCard.rank - 1);
    }

    /**
     * Déplace une ou plusieurs cartes
     * source: { location: 'waste' | 'foundation' | 'tableau', index: number, cardIndex?: number }
     * target: { location: 'foundation' | 'tableau', index: number }
     */
    moveCards(source, target) {
      if (this.state.isWon) return false;

      // 1. Extraction des cartes sources à déplacer
      let cardsToMove = [];
      let sourceColumn = null;

      if (source.location === 'waste') {
        if (this.state.waste.length === 0) return false;
        cardsToMove = [this.state.waste[this.state.waste.length - 1]];
      } else if (source.location === 'foundation') {
        const foundation = this.state.foundations[source.index];
        if (!foundation || foundation.length === 0) return false;
        cardsToMove = [foundation[foundation.length - 1]];
      } else if (source.location === 'tableau') {
        sourceColumn = this.state.tableau[source.index];
        if (!sourceColumn || sourceColumn.length === 0) return false;

        const cardIdx = (source.cardIndex !== undefined) ? source.cardIndex : sourceColumn.length - 1;
        if (cardIdx < 0 || cardIdx >= sourceColumn.length) return false;

        const startCard = sourceColumn[cardIdx];
        if (!startCard.faceUp) return false;

        cardsToMove = sourceColumn.slice(cardIdx);
      } else {
        return false;
      }

      if (cardsToMove.length === 0) return false;
      const primaryCard = cardsToMove[0];

      // 2. Validation de la destination
      let isValid = false;

      if (target.location === 'foundation') {
        // On ne peut envoyer qu'une seule carte à la fois sur une fondation
        if (cardsToMove.length === 1 && this.canMoveToFoundation(primaryCard, target.index)) {
          isValid = true;
        }
      } else if (target.location === 'tableau') {
        // Ne pas déplacer sur la même colonne d'origine
        if (source.location === 'tableau' && source.index === target.index) {
          return false;
        }
        if (this.canMoveToTableau(primaryCard, target.index)) {
          isValid = true;
        }
      }

      if (!isValid) return false;

      // 3. Sauvegarde pour Undo
      this._pushHistory();

      // 4. Retrait de la source
      if (source.location === 'waste') {
        this.state.waste.pop();
      } else if (source.location === 'foundation') {
        this.state.foundations[source.index].pop();
      } else if (source.location === 'tableau') {
        sourceColumn.splice(source.cardIndex !== undefined ? source.cardIndex : sourceColumn.length - 1);
      }

      // 5. Ajout à la destination
      if (target.location === 'foundation') {
        this.state.foundations[target.index].push(primaryCard);
      } else if (target.location === 'tableau') {
        this.state.tableau[target.index].push(...cardsToMove);
      }

      // 6. Mise à jour du score
      let revealedCard = false;
      if (target.location === 'foundation') {
        this.state.score += 10;
      } else if (target.location === 'tableau') {
        if (source.location === 'waste') {
          this.state.score += 5;
        } else if (source.location === 'foundation') {
          this.state.score = Math.max(0, this.state.score - 15);
        }
      }

      // 7. Révéler la carte suivante si la colonne d'origine a encore une carte cachée
      if (source.location === 'tableau' && sourceColumn.length > 0) {
        const topRemaining = sourceColumn[sourceColumn.length - 1];
        if (!topRemaining.faceUp) {
          topRemaining.faceUp = true;
          this.state.score += 5;
          revealedCard = true;
        }
      }

      this.state.moves++;

      // 8. Vérifier la victoire
      this.checkWin();

      this._notifyChange('move', {
        source,
        target,
        cardsCount: cardsToMove.length,
        revealedCard
      });

      return true;
    }

    /**
     * Recherche la meilleure destination automatique pour une carte cliquée/touchée
     */
    findAutoMove(source) {
      let card = null;
      let isTableau = false;
      let cardIndex = source.cardIndex;

      if (source.location === 'waste') {
        if (this.state.waste.length === 0) return null;
        card = this.state.waste[this.state.waste.length - 1];
      } else if (source.location === 'tableau') {
        const col = this.state.tableau[source.index];
        if (!col || col.length === 0) return null;
        cardIndex = (cardIndex !== undefined) ? cardIndex : col.length - 1;
        card = col[cardIndex];
        if (!card || !card.faceUp) return null;
        isTableau = true;
      } else if (source.location === 'foundation') {
        const f = this.state.foundations[source.index];
        if (!f || f.length === 0) return null;
        card = f[f.length - 1];
      }

      if (!card) return null;

      // 1. Priorité absolue : fondation (uniquement pour 1 carte au sommet)
      const isTopCard = !isTableau || (cardIndex === this.state.tableau[source.index].length - 1);
      if (isTopCard) {
        for (let fIdx = 0; fIdx < 4; fIdx++) {
          if (this.canMoveToFoundation(card, fIdx)) {
            return {
              target: { location: 'foundation', index: fIdx },
              source: { ...source, cardIndex }
            };
          }
        }
      }

      // 2. Colonne de tableau non vide
      for (let tIdx = 0; tIdx < 7; tIdx++) {
        if (source.location === 'tableau' && source.index === tIdx) continue;
        const targetCol = this.state.tableau[tIdx];
        if (targetCol.length > 0 && this.canMoveToTableau(card, tIdx)) {
          return {
            target: { location: 'tableau', index: tIdx },
            source: { ...source, cardIndex }
          };
        }
      }

      // 3. Colonne de tableau vide (uniquement pour un Roi si ce n'est pas déjà un Roi à la base)
      if (card.rank === 13) {
        const isAlreadyAtEmptyBase = (source.location === 'tableau' && cardIndex === 0);
        if (!isAlreadyAtEmptyBase) {
          for (let tIdx = 0; tIdx < 7; tIdx++) {
            if (source.location === 'tableau' && source.index === tIdx) continue;
            if (this.state.tableau[tIdx].length === 0) {
              return {
                target: { location: 'tableau', index: tIdx },
                source: { ...source, cardIndex }
              };
            }
          }
        }
      }

      return null;
    }

    /**
     * Révèle manuellement une carte de sommet de tableau si elle est face cachée
     */
    flipTopTableauCard(colIndex) {
      if (colIndex < 0 || colIndex >= 7) return false;
      const col = this.state.tableau[colIndex];
      if (col.length === 0) return false;

      const topCard = col[col.length - 1];
      if (!topCard.faceUp) {
        this._pushHistory();
        topCard.faceUp = true;
        this.state.score += 5;
        this.state.moves++;
        this._notifyChange('flip', { colIndex });
        return true;
      }
      return false;
    }

    /**
     * Recherche un indice intelligent parmi tous les coups légaux possibles
     */
    findHint() {
      // 1. Vérifier si une carte peut aller sur une fondation
      // 1.a. Depuis le tableau
      for (let cIdx = 0; cIdx < 7; cIdx++) {
        const col = this.state.tableau[cIdx];
        if (col.length === 0) continue;
        const card = col[col.length - 1];
        if (!card.faceUp) continue;

        for (let fIdx = 0; fIdx < 4; fIdx++) {
          if (this.canMoveToFoundation(card, fIdx)) {
            return {
              source: { location: 'tableau', index: cIdx, cardIndex: col.length - 1 },
              target: { location: 'foundation', index: fIdx },
              card,
              description: `Placer le ${card.nameFr} sur la fondation`
            };
          }
        }
      }

      // 1.b. Depuis la défausse
      if (this.state.waste.length > 0) {
        const card = this.state.waste[this.state.waste.length - 1];
        for (let fIdx = 0; fIdx < 4; fIdx++) {
          if (this.canMoveToFoundation(card, fIdx)) {
            return {
              source: { location: 'waste', index: 0 },
              target: { location: 'foundation', index: fIdx },
              card,
              description: `Envoyer le ${card.nameFr} du talon sur la fondation`
            };
          }
        }
      }

      // 2. Coup de tableau libérant une carte cachée
      for (let sIdx = 0; sIdx < 7; sIdx++) {
        const sourceCol = this.state.tableau[sIdx];
        if (sourceCol.length <= 1) continue;

        // Trouver la première carte face visible
        const firstFaceUpIdx = sourceCol.findIndex(c => c.faceUp);
        if (firstFaceUpIdx > 0) { // Il y a au moins une carte cachée en dessous
          const card = sourceCol[firstFaceUpIdx];
          for (let tIdx = 0; tIdx < 7; tIdx++) {
            if (sIdx === tIdx) continue;
            if (this.canMoveToTableau(card, tIdx)) {
              return {
                source: { location: 'tableau', index: sIdx, cardIndex: firstFaceUpIdx },
                target: { location: 'tableau', index: tIdx },
                card,
                description: `Déplacer la suite commençant par le ${card.nameFr} pour révéler une carte cachée`
              };
            }
          }
        }
      }

      // 3. Déplacement depuis la défausse vers le tableau
      if (this.state.waste.length > 0) {
        const card = this.state.waste[this.state.waste.length - 1];
        for (let tIdx = 0; tIdx < 7; tIdx++) {
          if (this.canMoveToTableau(card, tIdx)) {
            return {
              source: { location: 'waste', index: 0 },
              target: { location: 'tableau', index: tIdx },
              card,
              description: `Placer le ${card.nameFr} du talon sur la colonne ${tIdx + 1}`
            };
          }
        }
      }

      // 4. Déplacement général de tableau vers tableau
      for (let sIdx = 0; sIdx < 7; sIdx++) {
        const sourceCol = this.state.tableau[sIdx];
        if (sourceCol.length === 0) continue;

        const firstFaceUpIdx = sourceCol.findIndex(c => c.faceUp);
        if (firstFaceUpIdx === -1) continue;

        const card = sourceCol[firstFaceUpIdx];
        // Éviter de déplacer un Roi déjà seul sur un espace vide
        if (card.rank === 13 && firstFaceUpIdx === 0) continue;

        for (let tIdx = 0; tIdx < 7; tIdx++) {
          if (sIdx === tIdx) continue;
          if (this.canMoveToTableau(card, tIdx)) {
            return {
              source: { location: 'tableau', index: sIdx, cardIndex: firstFaceUpIdx },
              target: { location: 'tableau', index: tIdx },
              card,
              description: `Déplacer le ${card.nameFr} sur la colonne ${tIdx + 1}`
            };
          }
        }
      }

      // 5. Tirer une carte si la pioche ou la défausse est disponible
      if (this.state.stock.length > 0) {
        return {
          source: { location: 'stock' },
          target: { location: 'waste' },
          card: null,
          description: 'Piocher une carte'
        };
      }

      if (this.state.waste.length > 0) {
        return {
          source: { location: 'waste' },
          target: { location: 'stock' },
          card: null,
          description: 'Recycler le talon dans la pioche'
        };
      }

      return null;
    }

    /**
     * Détermine si la complétion automatique est possible
     * (Toutes les cartes du tableau sont retournées et la pioche/défausse sont vides)
     */
    isAutoCompletePossible() {
      if (this.state.isWon) return false;
      if (this.state.stock.length > 0 || this.state.waste.length > 0) return false;

      for (const col of this.state.tableau) {
        for (const card of col) {
          if (!card.faceUp) return false;
        }
      }
      return true;
    }

    /**
     * Retourne le prochain coup d'auto-complétion vers les fondations
     */
    getAutoCompleteNextMove() {
      if (!this.isAutoCompletePossible()) return null;

      for (let cIdx = 0; cIdx < 7; cIdx++) {
        const col = this.state.tableau[cIdx];
        if (col.length === 0) continue;
        const card = col[col.length - 1];

        for (let fIdx = 0; fIdx < 4; fIdx++) {
          if (this.canMoveToFoundation(card, fIdx)) {
            return {
              source: { location: 'tableau', index: cIdx, cardIndex: col.length - 1 },
              target: { location: 'foundation', index: fIdx }
            };
          }
        }
      }
      return null;
    }

    /**
     * Annule le dernier coup (Undo)
     */
    undo() {
      if (this.history.length === 0) return false;

      this.redoStack.push(cloneState(this.state));
      this.state = this.history.pop();
      this._notifyChange('undo');
      return true;
    }

    /**
     * Rétablit le dernier coup annulé (Redo)
     */
    redo() {
      if (this.redoStack.length === 0) return false;

      this.history.push(cloneState(this.state));
      this.state = this.redoStack.pop();
      this._notifyChange('redo');
      return true;
    }

    /**
     * Vérifie la condition de victoire (52 cartes sur les 4 fondations)
     */
    checkWin() {
      const totalInFoundations = this.state.foundations.reduce((acc, pile) => acc + pile.length, 0);
      if (totalInFoundations === 52) {
        this.state.isWon = true;
        this._notifyChange('win');
        return true;
      }
      this.state.isWon = false;
      return false;
    }

    /**
     * Modifie le nombre de cartes tirées (1 ou 3)
     */
    setDrawCount(count) {
      if (count === 1 || count === 3) {
        this.drawCount = count;
        this.state.drawCount = count;
        this._notifyChange('settings_change');
      }
    }

    /**
     * Charge un état sauvegardé
     */
    loadState(savedState) {
      if (!savedState) return false;
      this.state = cloneState(savedState);
      this.drawCount = this.state.drawCount || 1;
      this.history = [];
      this.redoStack = [];
      this._notifyChange('load');
      return true;
    }
  }

  return {
    SolitaireGame,
    shuffle,
    cloneState
  };
});
