/**
 * Solitaire Klondike - Gestionnaire Universel du Glisser-Déposer et du Clic
 * Prend en charge les événements de pointeur (souris et écrans tactiles),
 * le déplacement de piles multi-cartes, les animations de vol fluides et le tirage de pioche.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolitaireDragDrop = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class DragDropManager {
    constructor(game, audio, options = {}) {
      this.game = game;
      this.audio = audio;
      this.onMoveComplete = options.onMoveComplete || null;

      this.activeDrag = null;
      this.dragThreshold = 6; // pixels minimum avant de considérer un mouvement comme un glissement
      this.isDrawingStock = false;
      this.isAnimatingMove = false;
      this.lastStockClickTime = 0;

      this.boundOnPointerMove = this._onPointerMove.bind(this);
      this.boundOnPointerUp = this._onPointerUp.bind(this);
      this.boundOnPointerCancel = this._onPointerCancel.bind(this);
    }

    /**
     * Attache les écouteurs d'événements au conteneur du plateau
     */
    init(boardElement) {
      this.boardEl = boardElement;
      this.boardEl.addEventListener('pointerdown', this._onPointerDown.bind(this));

      // Écouteur direct de secours pour la pioche
      const stockEl = document.getElementById('stock-pile');
      if (stockEl) {
        stockEl.addEventListener('click', (e) => {
          e.preventDefault();
          this._triggerStockDraw();
        });
      }
    }

    _onPointerDown(e) {
      // Uniquement bouton principal (clic gauche ou toucher)
      if (e.button !== undefined && e.button !== 0) return;
      if (this.isAnimatingMove) return;

      // 1. Clic sur la Pioche (Stock)
      const stockTarget = e.target.closest('.pile-stock');
      if (stockTarget) {
        e.preventDefault();
        e.stopPropagation();
        this._triggerStockDraw();
        return;
      }

      const cardEl = e.target.closest('.card');
      if (!cardEl) return;

      const isFaceUp = cardEl.dataset.faceUp === 'true';
      const colEl = cardEl.closest('.tableau-column');
      const wasteEl = cardEl.closest('.pile-waste');
      const foundEl = cardEl.closest('.foundation-slot');

      // Si la carte est face cachée au sommet d'une colonne de tableau : la retourner
      if (!isFaceUp) {
        if (colEl) {
          const colIndex = parseInt(colEl.dataset.index, 10);
          const colCards = this.game.getState().tableau[colIndex];
          const cardId = cardEl.dataset.id;
          const isTopCard = colCards.length > 0 && colCards[colCards.length - 1].id === cardId;
          if (isTopCard) {
            this.game.flipTopTableauCard(colIndex);
            this.audio.playFlip();
            if (this.onMoveComplete) this.onMoveComplete();
            return;
          }
        }
        return;
      }

      // Déterminer la source
      let source = null;
      let cardElementsToDrag = [];

      if (colEl) {
        const colIndex = parseInt(colEl.dataset.index, 10);
        const cardId = cardEl.dataset.id;
        const colCards = this.game.getState().tableau[colIndex];
        const cardIndex = colCards.findIndex(c => c.id === cardId);

        if (cardIndex === -1) return;

        source = { location: 'tableau', index: colIndex, cardIndex };

        // Toutes les cartes de la colonne à partir de cette position
        const allCardsInCol = Array.from(colEl.querySelectorAll('.card'));
        cardElementsToDrag = allCardsInCol.slice(cardIndex);
      } else if (wasteEl) {
        const wasteCards = this.game.getState().waste;
        if (wasteCards.length === 0) return;
        const topWaste = wasteCards[wasteCards.length - 1];
        if (cardEl.dataset.id !== topWaste.id) return;

        source = { location: 'waste', index: 0 };
        cardElementsToDrag = [cardEl];
      } else if (foundEl) {
        const foundIndex = parseInt(foundEl.dataset.index, 10);
        const foundCards = this.game.getState().foundations[foundIndex];
        if (!foundCards || foundCards.length === 0) return;
        const topFound = foundCards[foundCards.length - 1];
        if (cardEl.dataset.id !== topFound.id) return;

        source = { location: 'foundation', index: foundIndex };
        cardElementsToDrag = [cardEl];
      }

      if (!source || cardElementsToDrag.length === 0) return;

      const rect = cardEl.getBoundingClientRect();

      this.activeDrag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        isDragging: false,
        source,
        cardElements: cardElementsToDrag,
        primaryCard: cardEl,
        ghostEl: null,
        originalRect: rect
      };

      // Capture du pointeur
      try {
        cardEl.setPointerCapture(e.pointerId);
      } catch (err) {}

      window.addEventListener('pointermove', this.boundOnPointerMove);
      window.addEventListener('pointerup', this.boundOnPointerUp);
      window.addEventListener('pointercancel', this.boundOnPointerCancel);
    }

    _onPointerMove(e) {
      if (!this.activeDrag || e.pointerId !== this.activeDrag.pointerId) return;

      const dx = e.clientX - this.activeDrag.startX;
      const dy = e.clientY - this.activeDrag.startY;

      // Déclenchement du glisser dès dépassement du seuil
      if (!this.activeDrag.isDragging) {
        if (Math.hypot(dx, dy) >= this.dragThreshold) {
          this._startDragging(e);
        } else {
          return;
        }
      }

      // Mise à jour de la position du clone flottant (ghost)
      if (this.activeDrag.ghostEl) {
        const x = e.clientX - this.activeDrag.offsetX;
        const y = e.clientY - this.activeDrag.offsetY;
        this.activeDrag.ghostEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;

        this._highlightValidDropZone(e.clientX, e.clientY);
      }
    }

    _startDragging(e) {
      this.activeDrag.isDragging = true;

      // Création du conteneur fantôme flottant
      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.style.position = 'fixed';
      ghost.style.left = '0';
      ghost.style.top = '0';
      ghost.style.pointerEvents = 'none';
      ghost.style.zIndex = '99999';

      const firstRect = this.activeDrag.primaryCard.getBoundingClientRect();
      const ghostWidth = firstRect.width;

      this.activeDrag.cardElements.forEach((el) => {
        const elRect = el.getBoundingClientRect();
        const clone = el.cloneNode(true);
        clone.classList.add('in-drag');
        clone.style.position = 'absolute';
        clone.style.left = '0';
        clone.style.top = `${elRect.top - firstRect.top}px`;
        clone.style.width = `${ghostWidth}px`;
        clone.style.height = `${firstRect.height}px`;
        clone.style.opacity = '1';
        ghost.appendChild(clone);

        // Masquer subtilement les cartes originales pendant le drag
        el.style.opacity = '0.2';
      });

      document.body.appendChild(ghost);
      this.activeDrag.ghostEl = ghost;

      const x = e.clientX - this.activeDrag.offsetX;
      const y = e.clientY - this.activeDrag.offsetY;
      ghost.style.transform = `translate3d(${x}px, ${y}px, 0)`;

      this.audio.playDeal();
    }

    _highlightValidDropZone(x, y) {
      this._clearDropHighlights();

      const target = this._findDropTarget(x, y);
      if (!target) return;

      const targetEl = this._getTargetElement(target);
      if (targetEl) {
        targetEl.classList.add('drop-target-hover');
      }
    }

    _clearDropHighlights() {
      document.querySelectorAll('.drop-target-hover').forEach(el => {
        el.classList.remove('drop-target-hover');
      });
    }

    _findDropTarget(x, y) {
      if (!this.activeDrag) return null;

      // 1. Fondations
      const foundationEls = document.querySelectorAll('.foundation-slot');
      for (const el of foundationEls) {
        const r = el.getBoundingClientRect();
        if (x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 10 && y <= r.bottom + 20) {
          const index = parseInt(el.dataset.index, 10);
          return { location: 'foundation', index };
        }
      }

      // 2. Colonnes de Tableau
      const tableauEls = document.querySelectorAll('.tableau-column');
      for (const el of tableauEls) {
        const r = el.getBoundingClientRect();
        if (x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 10 && y <= Math.max(r.bottom + 40, window.innerHeight)) {
          const index = parseInt(el.dataset.index, 10);
          return { location: 'tableau', index };
        }
      }

      return null;
    }

    _getTargetElement(target) {
      if (!target) return null;
      if (target.location === 'foundation') {
        return document.querySelector(`.foundation-slot[data-index="${target.index}"]`);
      }
      if (target.location === 'tableau') {
        return document.querySelector(`.tableau-column[data-index="${target.index}"]`);
      }
      return null;
    }

    _getTargetRect(target, defaultRect) {
      if (!target) return defaultRect;
      const targetEl = this._getTargetElement(target);
      if (!targetEl) return defaultRect;

      if (target.location === 'foundation') {
        return targetEl.getBoundingClientRect();
      }

      if (target.location === 'tableau') {
        const cards = targetEl.querySelectorAll('.card');
        if (cards.length === 0) {
          return targetEl.getBoundingClientRect();
        }
        const lastCard = cards[cards.length - 1];
        const lastRect = lastCard.getBoundingClientRect();
        const visibleOffset = window.innerWidth <= 640 ? 22 : 28;
        return {
          left: lastRect.left,
          top: lastRect.top + visibleOffset,
          width: lastRect.width,
          height: lastRect.height
        };
      }

      return defaultRect;
    }

    _onPointerUp(e) {
      if (!this.activeDrag || e.pointerId !== this.activeDrag.pointerId) return;

      const drag = this.activeDrag;
      this._clearDropHighlights();

      try {
        drag.primaryCard.releasePointerCapture(e.pointerId);
      } catch (err) {}

      window.removeEventListener('pointermove', this.boundOnPointerMove);
      window.removeEventListener('pointerup', this.boundOnPointerUp);
      window.removeEventListener('pointercancel', this.boundOnPointerCancel);

      if (!drag.isDragging) {
        // Clic ou tap sans mouvement -> DÉPLACEMENT AUTOMATIQUE EN 1 CLIC ANIMÉ
        this._handleClick(drag.source, drag.cardElements);
        this.activeDrag = null;
        return;
      }

      // Traitement du lâcher (Drop)
      const target = this._findDropTarget(e.clientX, e.clientY);
      let success = false;

      if (target) {
        success = this.game.moveCards(drag.source, target);
      }

      if (success) {
        const toRect = this._getTargetRect(target, drag.originalRect);
        const animator = window.SolitaireAnimator;

        const snapPromise = (animator && drag.ghostEl)
          ? animator.snapGhostToTarget(drag.ghostEl, toRect, 130)
          : Promise.resolve();

        snapPromise.then(() => {
          if (target.location === 'foundation') {
            const fCards = this.game.getState().foundations[target.index];
            const topRank = fCards.length > 0 ? fCards[fCards.length - 1].rank : 1;
            this.audio.playFoundation(topRank);
          } else {
            this.audio.playPlace();
          }

          drag.cardElements.forEach(el => el.style.opacity = '');
          if (this.onMoveComplete) this.onMoveComplete();
        });
      } else {
        // Échec ou lâcher hors cible -> RETOUR ÉLASTIQUE ANIMÉ
        this.audio.playError();
        this._animateSpringBack(drag);
      }

      this.activeDrag = null;
    }

    _onPointerCancel(e) {
      if (this.activeDrag) {
        if (this.activeDrag.ghostEl) this.activeDrag.ghostEl.remove();
        this.activeDrag.cardElements.forEach(el => el.style.opacity = '');
        this.activeDrag = null;
      }
      this._clearDropHighlights();
    }

    /**
     * Gère le tirage ou le recyclage de la pioche avec animation fluide
     */
    _triggerStockDraw() {
      const now = Date.now();
      if (now - this.lastStockClickTime < 240 || this.isDrawingStock) return;
      this.lastStockClickTime = now;
      this.isDrawingStock = true;

      const state = this.game.getState();
      const stockEl = document.getElementById('stock-pile');
      const wasteEl = document.getElementById('waste-pile');
      const animator = window.SolitaireAnimator;
      const Cards = window.SolitaireCards;
      const cardBackId = window.app ? window.app.settings.cardBack : 'classic-blue';

      // 1. Tirage depuis la pioche
      if (state.stock.length > 0) {
        const topStock = state.stock[state.stock.length - 1];
        const cardCloneEl = Cards.renderCardElement(topStock, cardBackId);

        this.audio.playFlip();

        if (animator && stockEl && wasteEl) {
          animator.flyStockDraw(stockEl, wasteEl, cardCloneEl, { duration: 220 }).then(() => {
            this.game.drawFromStock();
            this.isDrawingStock = false;
            if (this.onMoveComplete) this.onMoveComplete();
          });
        } else {
          this.game.drawFromStock();
          this.isDrawingStock = false;
          if (this.onMoveComplete) this.onMoveComplete();
        }
        return;
      }

      // 2. Recyclage de la défausse vers la pioche
      if (state.waste.length > 0) {
        const topWaste = state.waste[state.waste.length - 1];
        const cardCloneEl = Cards.renderCardElement(topWaste, cardBackId);

        this.audio.playDeal();

        if (animator && stockEl && wasteEl) {
          animator.flyStockRecycle(wasteEl, stockEl, cardCloneEl, { duration: 210 }).then(() => {
            this.game.drawFromStock();
            this.isDrawingStock = false;
            if (this.onMoveComplete) this.onMoveComplete();
          });
        } else {
          this.game.drawFromStock();
          this.isDrawingStock = false;
          if (this.onMoveComplete) this.onMoveComplete();
        }
        return;
      }

      this.isDrawingStock = false;
    }

    /**
     * Gère le déplacement rapide en un clic (Auto-Move) avec animation de vol
     */
    _handleClick(source, cardElements) {
      const autoMove = this.game.findAutoMove(source);

      if (autoMove && cardElements && cardElements.length > 0) {
        const firstCardEl = cardElements[0];
        const fromRect = firstCardEl.getBoundingClientRect();
        const toRect = this._getTargetRect(autoMove.target, fromRect);
        const animator = window.SolitaireAnimator;

        this.isAnimatingMove = true;

        if (animator) {
          animator.flyCards(cardElements, fromRect, toRect, { duration: 190 }).then(() => {
            const success = this.game.moveCards(autoMove.source, autoMove.target);
            if (success) {
              if (autoMove.target.location === 'foundation') {
                const fCards = this.game.getState().foundations[autoMove.target.index];
                const topRank = fCards.length > 0 ? fCards[fCards.length - 1].rank : 1;
                this.audio.playFoundation(topRank);
              } else {
                this.audio.playPlace();
              }
            }
            this.isAnimatingMove = false;
            if (this.onMoveComplete) this.onMoveComplete();
          });
          return;
        } else {
          const success = this.game.moveCards(autoMove.source, autoMove.target);
          if (success) {
            if (autoMove.target.location === 'foundation') {
              const fCards = this.game.getState().foundations[autoMove.target.index];
              const topRank = fCards.length > 0 ? fCards[fCards.length - 1].rank : 1;
              this.audio.playFoundation(topRank);
            } else {
              this.audio.playPlace();
            }
            if (this.onMoveComplete) this.onMoveComplete();
            return;
          }
        }
      }

      // Si aucun coup légal n'est trouvé : légère secousse d'indication
      const cardEl = cardElements && cardElements[0];
      if (cardEl) {
        cardEl.classList.add('shake-no-move');
        setTimeout(() => cardEl.classList.remove('shake-no-move'), 350);
      }
      this.audio.playError();
    }

    /**
     * Animation de retour fluide de la pile vers son emplacement d'origine
     */
    _animateSpringBack(drag) {
      if (!drag.ghostEl) {
        drag.cardElements.forEach(el => el.style.opacity = '');
        return;
      }

      const ghost = drag.ghostEl;
      const targetX = drag.originalRect.left;
      const targetY = drag.originalRect.top;

      ghost.style.transition = 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1)';
      ghost.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;

      setTimeout(() => {
        ghost.remove();
        drag.cardElements.forEach(el => el.style.opacity = '');
      }, 200);
    }
  }

  return DragDropManager;
});
