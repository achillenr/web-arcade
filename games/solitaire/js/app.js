/**
 * Solitaire Klondike - Contrôleur Principal de l'Application
 * Orchestre le rendu de l'interface, la gestion du temps, le score, les statistiques,
 * les raccourcis clavier, la sauvegarde locale et les modales de paramètres.
 */

(function () {
  'use strict';

  // Références aux modules
  const Cards = window.SolitaireCards;
  const Engine = window.SolitaireEngine;
  const Audio = window.SolitaireAudio;
  const WinAnim = window.SolitaireWinAnimation;
  const DragDrop = window.SolitaireDragDrop;

  // Clés LocalStorage
  const STORAGE_SETTINGS = 'solitaire_settings';
  const STORAGE_STATS = 'solitaire_stats';
  const STORAGE_GAME = 'solitaire_saved_game';

  class SolitaireApp {
    constructor() {
      // Paramètres par défaut
      this.settings = {
        drawCount: 1,
        theme: 'theme-classic-green',
        cardBack: 'classic-blue',
        soundMuted: false
      };

      // Statistiques globales
      this.stats = {
        played: 0,
        won: 0,
        bestScore: 0,
        bestTime: 0,
        streak: 0,
        maxStreak: 0
      };

      // État du chronomètre
      this.timerSeconds = 0;
      this.timerInterval = null;
      this.hasStarted = false;
      this.isAutoCompleting = false;

      this.loadStorage();

      // Initialisation du Moteur de jeu
      this.game = new Engine.SolitaireGame({
        drawCount: this.settings.drawCount,
        scoringMode: 'standard'
      });

      this.dragDrop = new DragDrop(this.game, Audio, {
        onMoveComplete: this.onGameAction.bind(this)
      });

      this.initDomElements();
      this.applySettings();
      this.bindEvents();
      this.initNewGame(true);
    }

    /**
     * Charge les paramètres et statistiques depuis le LocalStorage
     */
    loadStorage() {
      try {
        const savedSettings = localStorage.getItem(STORAGE_SETTINGS);
        if (savedSettings) {
          this.settings = { ...this.settings, ...JSON.parse(savedSettings) };
        }
        const savedStats = localStorage.getItem(STORAGE_STATS);
        if (savedStats) {
          this.stats = { ...this.stats, ...JSON.parse(savedStats) };
        }
      } catch (e) {
        console.warn('LocalStorage non disponible ou corrompu', e);
      }
    }

    saveSettings() {
      try {
        localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(this.settings));
      } catch (e) {}
    }

    saveStats() {
      try {
        localStorage.setItem(STORAGE_STATS, JSON.stringify(this.stats));
      } catch (e) {}
    }

    /**
     * Récupère les références des éléments DOM
     */
    initDomElements() {
      this.boardEl = document.getElementById('solitaire-board');
      this.stockEl = document.getElementById('stock-pile');
      this.wasteEl = document.getElementById('waste-pile');
      this.foundationEls = Array.from(document.querySelectorAll('.foundation-slot'));
      this.tableauEls = Array.from(document.querySelectorAll('.tableau-column'));

      // Barres d'informations
      this.scoreEl = document.getElementById('stat-score');
      this.movesEl = document.getElementById('stat-moves');
      this.timerEl = document.getElementById('stat-timer');

      // Boutons principaux
      this.btnNewGame = document.getElementById('btn-new-game');
      this.btnUndo = document.getElementById('btn-undo');
      this.btnHint = document.getElementById('btn-hint');
      this.btnSound = document.getElementById('btn-sound');
      this.btnSettings = document.getElementById('btn-settings');
      this.btnStats = document.getElementById('btn-stats');
      this.btnRules = document.getElementById('btn-rules');
      this.btnAutoComplete = document.getElementById('btn-auto-complete');

      // Modales
      this.modalSettings = document.getElementById('modal-settings');
      this.modalStats = document.getElementById('modal-stats');
      this.modalRules = document.getElementById('modal-rules');
      this.modalWin = document.getElementById('modal-win');
      this.toastEl = document.getElementById('toast-notification');

      // Attachement du glisser-déposer
      this.dragDrop.init(this.boardEl);
    }

    /**
     * Applique les thèmes visuels et réglages
     */
    applySettings() {
      // Application de la classe de thème sur <body>
      document.body.className = this.settings.theme;

      // Bouton Son
      if (this.btnSound) {
        this.btnSound.setAttribute('aria-label', this.settings.soundMuted ? 'Activer le son' : 'Couper le son');
        this.btnSound.classList.toggle('muted', this.settings.soundMuted);
      }

      // Synchronisation avec Audio
      if (Audio.isMuted() !== this.settings.soundMuted) {
        Audio.toggleMute();
      }

      // Mode de tirage dans le moteur
      this.game.setDrawCount(this.settings.drawCount);
    }

    /**
     * Raccorde les événements d'interface et clavier
     */
    bindEvents() {
      // Boutons d'action
      this.btnNewGame.addEventListener('click', () => this.initNewGame());
      this.btnUndo.addEventListener('click', () => this.handleUndo());
      this.btnHint.addEventListener('click', () => this.handleHint());
      this.btnSound.addEventListener('click', () => this.toggleSound());
      this.btnAutoComplete.addEventListener('click', () => this.startAutoComplete());

      // Modales
      this.btnSettings.addEventListener('click', () => this.openModal(this.modalSettings));
      this.btnStats.addEventListener('click', () => {
        this.updateStatsModal();
        this.openModal(this.modalStats);
      });
      this.btnRules.addEventListener('click', () => this.openModal(this.modalRules));

      // Fermeture des modales
      document.querySelectorAll('.modal-close, .modal-overlay').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target === el || e.target.classList.contains('modal-close')) {
            this.closeAllModals();
          }
        });
      });

      // Paramètres : Choix du Tapis
      document.querySelectorAll('.theme-option').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.theme-option').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          this.settings.theme = btn.dataset.theme;
          this.saveSettings();
          this.applySettings();
        });
      });

      // Paramètres : Choix du Dos de Carte
      document.querySelectorAll('.back-option').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.back-option').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          this.settings.cardBack = btn.dataset.back;
          this.saveSettings();
          this.renderBoard();
        });
      });

      // Paramètres : Mode de tirage (1 ou 3)
      document.querySelectorAll('input[name="draw-mode"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
          this.settings.drawCount = parseInt(e.target.value, 10);
          this.saveSettings();
          this.game.setDrawCount(this.settings.drawCount);
        });
      });

      // Rejouer depuis la modale de victoire
      const btnPlayAgain = document.getElementById('btn-play-again');
      if (btnPlayAgain) {
        btnPlayAgain.addEventListener('click', () => {
          WinAnim.stop();
          this.closeAllModals();
          this.initNewGame();
        });
      }

      // Raccourcis Clavier
      window.addEventListener('keydown', (e) => {
        // Ne pas intercepter si focus dans un champ texte
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

        if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
          e.preventDefault();
          this.handleUndo();
        } else if (e.key === 'h' || e.key === 'H') {
          e.preventDefault();
          this.handleHint();
        } else if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          this.initNewGame();
        } else if (e.key === 'm' || e.key === 'M') {
          e.preventDefault();
          this.toggleSound();
        } else if (e.key === 'Escape') {
          WinAnim.stop();
          this.closeAllModals();
        }
      });

      // Redimensionnement de la fenêtre
      window.addEventListener('resize', () => {
        this.renderBoard();
      });
    }

    /**
     * Démarre une nouvelle partie
     */
    initNewGame(isInitialLoad = false) {
      this.stopTimer();
      this.timerSeconds = 0;
      this.hasStarted = false;
      this.isAutoCompleting = false;
      this.updateTimerDisplay();
      WinAnim.stop();
      this.closeAllModals();

      if (this.btnAutoComplete) {
        this.btnAutoComplete.classList.remove('visible');
      }

      this.game.init();
      Audio.playShuffle();

      if (!isInitialLoad) {
        this.stats.played++;
        this.saveStats();
      }

      this.renderBoard();
    }

    /**
     * Action de jeu déclenchée : démarre le chrono et met à jour l'affichage
     */
    onGameAction() {
      if (!this.hasStarted) {
        this.hasStarted = true;
        this.startTimer();
      }

      this.renderBoard();
      this.checkAutoCompleteEligibility();

      // Vérification de victoire
      if (this.game.getState().isWon) {
        this.handleWin();
      }
    }

    /**
     * Gestion du chronomètre
     */
    startTimer() {
      if (this.timerInterval) clearInterval(this.timerInterval);
      this.timerInterval = setInterval(() => {
        this.timerSeconds++;
        this.updateTimerDisplay();
      }, 1000);
    }

    stopTimer() {
      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }
    }

    updateTimerDisplay() {
      const minutes = Math.floor(this.timerSeconds / 60);
      const seconds = this.timerSeconds % 60;
      this.timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    /**
     * Met à jour le score et les compteurs
     */
    updateStatsBar() {
      const state = this.game.getState();
      this.scoreEl.textContent = state.score;
      this.movesEl.textContent = state.moves;

      // Bouton Undo actif ou désactivé
      this.btnUndo.disabled = (this.game.history.length === 0);
    }

    /**
     * Rendu complet du plateau de jeu
     */
    renderBoard() {
      const state = this.game.getState();

      // 1. Rendu de la Pioche (Stock)
      this.stockEl.innerHTML = '';
      if (state.stock.length > 0) {
        const topStock = state.stock[state.stock.length - 1];
        const cardEl = Cards.renderCardElement(topStock, this.settings.cardBack);
        cardEl.classList.add('in-stock');
        this.stockEl.appendChild(cardEl);

        const countBadge = document.createElement('div');
        countBadge.className = 'pile-count';
        countBadge.textContent = state.stock.length;
        this.stockEl.appendChild(countBadge);
      } else {
        this.stockEl.innerHTML = `
          <div class="empty-stock-icon" title="Cliquer pour recycler la défausse">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
            </svg>
          </div>
        `;
      }

      // 2. Rendu de la Défausse (Waste / Talon)
      this.wasteEl.innerHTML = '';
      if (state.waste.length > 0) {
        // En mode tirage 3 cartes, afficher jusqu'aux 3 dernières en éventail horizontal
        const visibleCount = Math.min(this.settings.drawCount === 3 ? 3 : 1, state.waste.length);
        const startIndex = state.waste.length - visibleCount;

        for (let i = startIndex; i < state.waste.length; i++) {
          const card = state.waste[i];
          const cardEl = Cards.renderCardElement(card, this.settings.cardBack);
          const offsetIdx = i - startIndex;
          cardEl.style.left = `${offsetIdx * 18}px`;
          cardEl.style.zIndex = offsetIdx + 1;
          this.wasteEl.appendChild(cardEl);
        }
      }

      // 3. Rendu des 4 Fondations
      this.foundationEls.forEach((fEl, fIdx) => {
        fEl.innerHTML = '';
        const pile = state.foundations[fIdx];
        if (pile.length > 0) {
          const topCard = pile[pile.length - 1];
          const cardEl = Cards.renderCardElement(topCard, this.settings.cardBack);
          fEl.appendChild(cardEl);
        } else {
          // Filigrane d'enseigne transparent en arrière-plan
          const suitWatermark = Cards.SUITS[fIdx];
          fEl.innerHTML = `
            <div class="foundation-watermark">
              ${Cards.getSuitSvg(suitWatermark, 'watermark-svg')}
            </div>
          `;
        }
      });

      // 4. Rendu des 7 Colonnes de Tableau
      const isMobile = window.innerWidth <= 640;
      const hiddenOffset = isMobile ? 12 : 16;
      const visibleOffset = isMobile ? 22 : 28;

      this.tableauEls.forEach((colEl, colIdx) => {
        colEl.innerHTML = '';
        const columnCards = state.tableau[colIdx];
        let currentTop = 0;

        columnCards.forEach((card, cardIdx) => {
          const cardEl = Cards.renderCardElement(card, this.settings.cardBack);
          cardEl.style.top = `${currentTop}px`;
          cardEl.style.zIndex = cardIdx + 1;
          colEl.appendChild(cardEl);

          currentTop += (card.faceUp ? visibleOffset : hiddenOffset);
        });

        // Hauteur minimale dynamique pour que la colonne accepte les clics/drag partout
        colEl.style.minHeight = `${Math.max(140, currentTop + 100)}px`;
      });

      this.updateStatsBar();
    }

    /**
     * Annule le dernier coup
     */
    handleUndo() {
      if (this.game.undo()) {
        Audio.playDeal();
        this.renderBoard();
        this.checkAutoCompleteEligibility();
      }
    }

    /**
     * Affiche un indice intelligent
     */
    handleHint() {
      const hint = this.game.findHint();
      if (!hint) {
        this.showToast('Aucun coup évident disponible. Pensez à piocher !');
        Audio.playError();
        return;
      }

      Audio.playFlip();
      this.showToast(hint.description);

      // Surbrillance visuelle
      this.clearHighlights();

      if (hint.source.location === 'tableau') {
        const colEl = this.tableauEls[hint.source.index];
        const cards = colEl.querySelectorAll('.card');
        const cardEl = cards[hint.source.cardIndex];
        if (cardEl) cardEl.classList.add('hint-pulse');
      } else if (hint.source.location === 'waste') {
        const topWaste = this.wasteEl.querySelector('.card:last-child');
        if (topWaste) topWaste.classList.add('hint-pulse');
      } else if (hint.source.location === 'stock') {
        this.stockEl.classList.add('hint-pulse');
      }

      // Surbrillance de la cible
      if (hint.target.location === 'tableau') {
        const targetCol = this.tableauEls[hint.target.index];
        if (targetCol) targetCol.classList.add('hint-target-pulse');
      } else if (hint.target.location === 'foundation') {
        const targetFound = this.foundationEls[hint.target.index];
        if (targetFound) targetFound.classList.add('hint-target-pulse');
      }

      setTimeout(() => this.clearHighlights(), 2600);
    }

    clearHighlights() {
      document.querySelectorAll('.hint-pulse, .hint-target-pulse').forEach(el => {
        el.classList.remove('hint-pulse', 'hint-target-pulse');
      });
    }

    showToast(message) {
      if (!this.toastEl) return;
      this.toastEl.textContent = message;
      this.toastEl.classList.add('active');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toastEl.classList.remove('active');
      }, 3200);
    }

    toggleSound() {
      const muted = Audio.toggleMute();
      this.settings.soundMuted = muted;
      this.saveSettings();
      this.applySettings();
    }

    /**
     * Vérifie si le bouton de fin automatique doit être affiché
     */
    checkAutoCompleteEligibility() {
      if (this.game.isAutoCompletePossible() && !this.game.getState().isWon) {
        if (this.btnAutoComplete) {
          this.btnAutoComplete.classList.add('visible');
        }
      } else {
        if (this.btnAutoComplete) {
          this.btnAutoComplete.classList.remove('visible');
        }
      }
    }

    /**
     * Déclenche la séquence rapide d'auto-complétion
     */
    startAutoComplete() {
      if (this.isAutoCompleting) return;
      this.isAutoCompleting = true;
      if (this.btnAutoComplete) this.btnAutoComplete.classList.remove('visible');

      const step = () => {
        const nextMove = this.game.getAutoCompleteNextMove();
        if (nextMove && !this.game.getState().isWon) {
          const colEl = this.tableauEls[nextMove.source.index];
          const cardEl = colEl ? colEl.querySelector('.card:last-child') : null;
          const targetFoundEl = this.foundationEls[nextMove.target.index];
          const animator = window.SolitaireAnimator;

          if (cardEl && targetFoundEl && animator) {
            const fromRect = cardEl.getBoundingClientRect();
            const toRect = targetFoundEl.getBoundingClientRect();

            animator.flyCards(cardEl, fromRect, toRect, { duration: 110 }).then(() => {
              this.game.moveCards(nextMove.source, nextMove.target);
              const fCards = this.game.getState().foundations[nextMove.target.index];
              const topRank = fCards.length > 0 ? fCards[fCards.length - 1].rank : 1;
              Audio.playFoundation(topRank);
              this.renderBoard();
              setTimeout(step, 35);
            });
          } else {
            this.game.moveCards(nextMove.source, nextMove.target);
            const fCards = this.game.getState().foundations[nextMove.target.index];
            const topRank = fCards.length > 0 ? fCards[fCards.length - 1].rank : 1;
            Audio.playFoundation(topRank);
            this.renderBoard();
            setTimeout(step, 80);
          }
        } else {
          this.isAutoCompleting = false;
          if (this.game.getState().isWon) {
            this.handleWin();
          }
        }
      };

      step();
    }

    /**
     * Célébration de la victoire
     */
    handleWin() {
      this.stopTimer();
      Audio.playWin();

      // Mise à jour des stats
      this.stats.won++;
      this.stats.streak++;
      if (this.stats.streak > this.stats.maxStreak) {
        this.stats.maxStreak = this.stats.streak;
      }
      const score = this.game.getState().score;
      if (score > this.stats.bestScore) {
        this.stats.bestScore = score;
      }
      if (this.stats.bestTime === 0 || this.timerSeconds < this.stats.bestTime) {
        this.stats.bestTime = this.timerSeconds;
      }
      this.saveStats();

      // Déclenchement de la cascade Windows Solitaire sur Canvas
      WinAnim.start(this.game.getState().foundations, this.foundationEls);

      // Affichage de la modale de victoire après 1.2s de cascade
      setTimeout(() => {
        this.updateWinModal();
        this.openModal(this.modalWin);
      }, 1200);
    }

    updateWinModal() {
      document.getElementById('win-score').textContent = this.game.getState().score;
      document.getElementById('win-moves').textContent = this.game.getState().moves;
      document.getElementById('win-time').textContent = this.timerEl.textContent;
    }

    updateStatsModal() {
      document.getElementById('stat-played').textContent = this.stats.played;
      document.getElementById('stat-won').textContent = this.stats.won;
      const winRate = this.stats.played > 0 ? Math.round((this.stats.won / this.stats.played) * 100) : 0;
      document.getElementById('stat-win-rate').textContent = `${winRate}%`;
      document.getElementById('stat-best-score').textContent = this.stats.bestScore;
      document.getElementById('stat-streak').textContent = this.stats.streak;

      if (this.stats.bestTime > 0) {
        const m = Math.floor(this.stats.bestTime / 60);
        const s = this.stats.bestTime % 60;
        document.getElementById('stat-best-time').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      } else {
        document.getElementById('stat-best-time').textContent = '--:--';
      }
    }

    openModal(modal) {
      if (!modal) return;
      modal.classList.add('active');
    }

    closeAllModals() {
      document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
    }
  }

  // Démarrage de l'application au chargement du DOM
  window.addEventListener('DOMContentLoaded', () => {
    window.app = new SolitaireApp();
  });
})();
