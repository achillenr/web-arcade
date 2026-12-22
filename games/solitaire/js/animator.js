/**
 * Solitaire Klondike - Moteur d'Animations Fluides des Cartes
 * Gère le vol des cartes (Flight), les retournements 3D (Flip),
 * l'atterrissage sur cible (Snap) et les transitions visuelles cinématiques.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolitaireAnimator = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class CardAnimator {
    constructor() {
      this.isBusy = false;
    }

    /**
     * Anime le vol d'une ou plusieurs cartes d'une coordonnée source vers une coordonnée cible
     * @param {HTMLElement|HTMLElement[]} cardElements - L'élément de carte ou tableau d'éléments à animer
     * @param {DOMRect} fromRect - Position initiale
     * @param {DOMRect} toRect - Position de destination
     * @param {Object} options - Durée, rotation, etc.
     * @returns {Promise<void>}
     */
    flyCards(cardElements, fromRect, toRect, options = {}) {
      return new Promise((resolve) => {
        const elements = Array.isArray(cardElements) ? cardElements : [cardElements];
        if (elements.length === 0 || !fromRect || !toRect) {
          resolve();
          return;
        }

        const duration = options.duration || 220; // ms
        const flipToFaceUp = options.flipToFaceUp || false;
        const flipToFaceDown = options.flipToFaceDown || false;

        // Conteneur de vol fixe
        const container = document.createElement('div');
        container.className = 'card-flight-container';
        container.style.position = 'fixed';
        container.style.left = `${fromRect.left}px`;
        container.style.top = `${fromRect.top}px`;
        container.style.width = `${fromRect.width}px`;
        container.style.height = `${fromRect.height}px`;
        container.style.pointerEvents = 'none';
        container.style.zIndex = '99999';
        container.style.transform = 'translate3d(0, 0, 0)';
        container.style.willChange = 'transform';

        // Cloner les cartes avec leur décalage relatif
        elements.forEach((el) => {
          const elRect = el.getBoundingClientRect();
          const clone = el.cloneNode(true);
          clone.style.position = 'absolute';
          clone.style.left = '0';
          clone.style.top = `${elRect.top - fromRect.top}px`;
          clone.style.width = `${fromRect.width}px`;
          clone.style.height = `${fromRect.height}px`;
          clone.style.opacity = '1';
          clone.style.boxShadow = '0 12px 28px rgba(0,0,0,0.35), 0 8px 10px rgba(0,0,0,0.2)';
          container.appendChild(clone);
        });

        // Masquer temporairement les originaux
        elements.forEach(el => el.style.opacity = '0');

        document.body.appendChild(container);

        // Déplacement par vecteur delta
        const dx = toRect.left - fromRect.left;
        const dy = toRect.top - fromRect.top;

        // Déclenchement de l'animation au frame suivant
        requestAnimationFrame(() => {
          container.style.transition = `transform ${duration}ms cubic-bezier(0.2, 0.9, 0.3, 1)`;
          container.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;

          // Animation 3D si retournement demandé
          if (flipToFaceUp || flipToFaceDown) {
            const inner = container.querySelector('.card-inner');
            if (inner) {
              inner.style.transition = `transform ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
              inner.style.transform = flipToFaceUp ? 'rotateY(0deg)' : 'rotateY(180deg)';
            }
          }
        });

        setTimeout(() => {
          container.remove();
          elements.forEach(el => el.style.opacity = '');
          resolve();
        }, duration + 10);
      });
    }

    /**
     * Anime le tirage d'une carte de la pioche vers la défausse avec un retournement 3D
     */
    flyStockDraw(stockEl, wasteEl, cardElement, options = {}) {
      return new Promise((resolve) => {
        if (!stockEl || !wasteEl || !cardElement) {
          resolve();
          return;
        }

        const stockRect = stockEl.getBoundingClientRect();
        const wasteRect = wasteEl.getBoundingClientRect();
        const duration = options.duration || 240;

        const container = document.createElement('div');
        container.className = 'card-flight-container';
        container.style.position = 'fixed';
        container.style.left = `${stockRect.left}px`;
        container.style.top = `${stockRect.top}px`;
        container.style.width = `${stockRect.width}px`;
        container.style.height = `${stockRect.height}px`;
        container.style.pointerEvents = 'none';
        container.style.zIndex = '99999';
        container.style.transform = 'translate3d(0, 0, 0)';

        // Le clone commence avec la face cachée
        const clone = cardElement.cloneNode(true);
        clone.classList.remove('face-up');
        clone.classList.add('face-down');
        clone.style.position = 'absolute';
        clone.style.left = '0';
        clone.style.top = '0';
        clone.style.width = '100%';
        clone.style.height = '100%';
        clone.style.boxShadow = '0 14px 28px rgba(0,0,0,0.38)';

        const inner = clone.querySelector('.card-inner');
        if (inner) {
          inner.style.transform = 'rotateY(180deg)';
        }

        container.appendChild(clone);
        document.body.appendChild(container);

        const targetX = wasteRect.left + (options.offsetX || 0);
        const targetY = wasteRect.top;
        const dx = targetX - stockRect.left;
        const dy = targetY - stockRect.top;

        requestAnimationFrame(() => {
          container.style.transition = `transform ${duration}ms cubic-bezier(0.25, 1, 0.5, 1)`;
          container.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;

          if (inner) {
            inner.style.transition = `transform ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
            inner.style.transform = 'rotateY(0deg)';
          }
        });

        setTimeout(() => {
          container.remove();
          resolve();
        }, duration + 10);
      });
    }

    /**
     * Anime le recyclage des cartes de la défausse vers la pioche
     */
    flyStockRecycle(wasteEl, stockEl, cardElement, options = {}) {
      return new Promise((resolve) => {
        if (!wasteEl || !stockEl || !cardElement) {
          resolve();
          return;
        }

        const wasteRect = wasteEl.getBoundingClientRect();
        const stockRect = stockEl.getBoundingClientRect();
        const duration = options.duration || 220;

        const container = document.createElement('div');
        container.className = 'card-flight-container';
        container.style.position = 'fixed';
        container.style.left = `${wasteRect.left}px`;
        container.style.top = `${wasteRect.top}px`;
        container.style.width = `${wasteRect.width}px`;
        container.style.height = `${wasteRect.height}px`;
        container.style.pointerEvents = 'none';
        container.style.zIndex = '99999';

        const clone = cardElement.cloneNode(true);
        clone.style.position = 'absolute';
        clone.style.left = '0';
        clone.style.top = '0';
        clone.style.width = '100%';
        clone.style.height = '100%';
        clone.style.boxShadow = '0 12px 24px rgba(0,0,0,0.3)';

        const inner = clone.querySelector('.card-inner');
        if (inner) {
          inner.style.transform = 'rotateY(0deg)';
        }

        container.appendChild(clone);
        document.body.appendChild(container);

        const dx = stockRect.left - wasteRect.left;
        const dy = stockRect.top - wasteRect.top;

        requestAnimationFrame(() => {
          container.style.transition = `transform ${duration}ms cubic-bezier(0.25, 1, 0.5, 1)`;
          container.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;

          if (inner) {
            inner.style.transition = `transform ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
            inner.style.transform = 'rotateY(180deg)';
          }
        });

        setTimeout(() => {
          container.remove();
          resolve();
        }, duration + 10);
      });
    }

    /**
     * Anime le magnétisme doux du ghost vers son emplacement d'arrivée après un lâcher valide
     */
    snapGhostToTarget(ghostEl, toRect, duration = 140) {
      return new Promise((resolve) => {
        if (!ghostEl || !toRect) {
          if (ghostEl) ghostEl.remove();
          resolve();
          return;
        }

        ghostEl.style.transition = `transform ${duration}ms cubic-bezier(0.2, 0.9, 0.3, 1)`;
        ghostEl.style.transform = `translate3d(${toRect.left}px, ${toRect.top}px, 0)`;

        setTimeout(() => {
          ghostEl.remove();
          resolve();
        }, duration);
      });
    }
  }

  return new CardAnimator();
});
