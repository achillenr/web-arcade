/**
 * Démineur Moderne - Application Controller
 * Gère l'interface utilisateur, les interactions souris/tactile, le chronomètre,
 * les statistiques locales et le thème sans aucun son.
 */

import { MinesweeperEngine, GameStatus } from './engine.js';
import { ConfettiManager } from './confetti.js';
import { SolverView } from './solver-view.js';

// Définitions des niveaux de difficulté
const PRESETS = {
  beginner: { name: 'Débutant', rows: 9, cols: 9, mines: 10 },
  intermediate: { name: 'Intermédiaire', rows: 16, cols: 16, mines: 40 },
  expert: { name: 'Expert', rows: 16, cols: 30, mines: 99 },
  grandmaster: { name: 'Grand Maître', rows: 20, cols: 30, mines: 130 },
  giant: { name: 'Géant', rows: 20, cols: 40, mines: 175 }
};

// Icônes SVG vectorielles modernes intégrées
const ICONS = {
  flag: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6h-5.6z"/></svg>`,
  mine: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a1 1 0 0 1 1 1v2.07a8.003 8.003 0 0 1 5.93 5.93H21a1 1 0 1 1 0 2h-2.07a8.003 8.003 0 0 1-5.93 5.93V21a1 1 0 1 1-2 0v-2.07a8.003 8.003 0 0 1-5.93-5.93H3a1 1 0 1 1 0-2h2.07a8.003 8.003 0 0 1 5.93-5.93V3a1 1 0 0 1 1-1zm0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm-2 3a2 2 0 0 1 2-2 1 1 0 1 1 0 2 1 1 0 0 0-1 1 1 1 0 1 1-2 0z"/></svg>`,
  timer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.45 1-1 1H8c-.55 0-1 .45-1 1v3h10v-3c0-.55-.45-1-1-1h-1c-.55 0-1-.45-1-1v-2.34"/><path d="M6 4h12v6a6 6 0 0 1-12 0V4z"/></svg>`,
  help: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
};

class MinesweeperApp {
  constructor() {
    this.currentDifficulty = 'beginner';
    this.customSettings = { rows: 12, cols: 12, mines: 20 };
    this.engine = new MinesweeperEngine(9, 9, 10);
    this.flagModeActive = false;
    this.timerInterval = null;

    // Éléments du DOM
    this.boardEl = document.getElementById('board-grid');
    this.minesCounterEl = document.getElementById('mines-count');
    this.timerEl = document.getElementById('timer-count');
    this.statusBtnEl = document.getElementById('status-btn');
    this.themeToggleBtn = document.getElementById('theme-toggle');
    this.flagToggleBtn = document.getElementById('flag-mode-btn');
    this.gameMessageEl = document.getElementById('game-message');
    this.confetti = new ConfettiManager(document.getElementById('confetti-canvas'));

    // Statistiques stockées localement
    this.loadStats();

    this.initDOM();
    this.solverView = new SolverView(this);

    // Activer la génération 100% logique (Sans Devinette)
    this.engine.guessFree = true;
    this.engine.guessFreeValidator = (eng, r, c) => this.solverView.solver.isGuessFree(eng, r, c);

    this.bindEvents();
    this.startNewGame();
  }

  initDOM() {
    // Initialiser le thème sauvegardé
    const savedTheme = localStorage.getItem('demineur_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    this.updateThemeIcon(savedTheme);

    // Mettre à jour les icônes de la barre d'outils
    const iconFlagMines = document.getElementById('icon-flag-mines');
    if (iconFlagMines) iconFlagMines.innerHTML = ICONS.flag;
    const iconTimer = document.getElementById('icon-timer');
    if (iconTimer) iconTimer.innerHTML = ICONS.timer;
    const iconStats = document.getElementById('icon-stats');
    if (iconStats) iconStats.innerHTML = ICONS.trophy;
    const iconHelp = document.getElementById('icon-help');
    if (iconHelp) iconHelp.innerHTML = ICONS.help;
    const flagBtnIcon = document.getElementById('flag-btn-icon');
    if (flagBtnIcon) flagBtnIcon.innerHTML = ICONS.flag;
  }

  bindEvents() {
    // Bouton de réinitialisation / Smiley
    this.statusBtnEl.addEventListener('click', () => this.startNewGame());

    // Sélecteur de difficulté
    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const diff = e.currentTarget.dataset.difficulty;
        if (diff === 'custom') {
          this.openModal('custom-modal');
        } else {
          this.setDifficulty(diff);
        }
      });
    });

    // Formulaire de niveau personnalisé
    document.getElementById('custom-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const rows = parseInt(document.getElementById('custom-rows').value, 10);
      const cols = parseInt(document.getElementById('custom-cols').value, 10);
      const mines = parseInt(document.getElementById('custom-mines').value, 10);

      this.customSettings = { rows, cols, mines };
      this.closeModal('custom-modal');
      this.setDifficulty('custom');
    });

    // Bouton de mode drapeau (tactile/mobile)
    this.flagToggleBtn?.addEventListener('click', () => {
      this.flagModeActive = !this.flagModeActive;
      this.flagToggleBtn.classList.toggle('active', this.flagModeActive);
    });

    // Bascule de thème
    this.themeToggleBtn?.addEventListener('click', () => this.toggleTheme());

    // Modales (stats & règles)
    document.getElementById('stats-btn')?.addEventListener('click', () => {
      this.updateStatsModal();
      this.openModal('stats-modal');
    });
    document.getElementById('help-btn')?.addEventListener('click', () => {
      this.openModal('help-modal');
    });

    // Fermeture des modales
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modalId = e.currentTarget.dataset.closeModal;
        this.closeModal(modalId);
      });
    });
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('open');
        }
      });
    });

    // Prévention du menu contextuel sur toute la zone de jeu
    this.boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

    // Gestion des onglets principaux (Mode Jeu vs Solveur Visuel)
    document.querySelectorAll('.main-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tabKey = e.currentTarget.dataset.tab;
        this.switchTab(tabKey);
      });
    });

    // Bouton d'indice rapide en mode jeu
    document.getElementById('quick-hint-btn')?.addEventListener('click', () => {
      this.switchTab('solver');
      this.solverView.step();
    });

    // Bouton Mode Sans Devinette (100% Logique)
    this.guessFreeBtn = document.getElementById('guess-free-toggle');
    if (this.guessFreeBtn) {
      this.guessFreeBtn.classList.toggle('active', this.engine.guessFree);
      const statusSpan = this.guessFreeBtn.querySelector('.guessfree-status');
      if (statusSpan) statusSpan.textContent = this.engine.guessFree ? 'ON' : 'OFF';
    }

    this.guessFreeBtn?.addEventListener('click', () => {
      this.engine.guessFree = !this.engine.guessFree;
      this.guessFreeBtn.classList.toggle('active', this.engine.guessFree);
      const statusSpan = this.guessFreeBtn.querySelector('.guessfree-status');
      if (statusSpan) statusSpan.textContent = this.engine.guessFree ? 'ON' : 'OFF';
      this.startNewGame();
    });

    // Expression du smiley pendant le clic
    this.boardEl.addEventListener('mousedown', (e) => {
      if (this.engine.status === GameStatus.PLAYING && e.button === 0) {
        this.statusBtnEl.textContent = '😮';
      }
    });
    window.addEventListener('mouseup', () => {
      if (this.engine.status === GameStatus.PLAYING) {
        this.statusBtnEl.textContent = '😊';
      }
    });
  }

  switchTab(tabKey) {
    document.querySelectorAll('.main-tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabKey);
    });
    document.querySelectorAll('.tab-content').forEach(c => {
      c.classList.toggle('active', c.id === `tab-${tabKey}`);
    });

    const mainCard = document.getElementById('main-game-card');
    const gameContainer = document.getElementById('game-board-container');
    const solverSlot = document.getElementById('solver-board-slot');

    if (tabKey === 'solver') {
      if (solverSlot && mainCard) {
        solverSlot.appendChild(mainCard);
      }
      this.solverView.resetStats();
    } else {
      this.solverView.pause();
      this.solverView.clearGridHighlights();
      if (gameContainer && mainCard) {
        gameContainer.appendChild(mainCard);
      }
    }
  }

  setDifficulty(diffKey) {
    this.currentDifficulty = diffKey;
    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.difficulty === diffKey);
    });

    let config;
    if (diffKey === 'custom') {
      config = this.customSettings;
    } else {
      config = PRESETS[diffKey];
    }

    this.engine.init(config.rows, config.cols, config.mines);
    this.autoZoom();
    this.startNewGame();
  }

  autoZoom(delta = 0) {
    if (delta !== 0) {
      const current = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cell-size'), 10) || 32;
      const next = Math.max(16, Math.min(52, current + delta));
      document.documentElement.style.setProperty('--cell-size', `${next}px`);
      return;
    }

    const cols = this.engine.cols;
    if (cols <= 10) {
      document.documentElement.style.setProperty('--cell-size', '38px');
    } else if (cols <= 18) {
      document.documentElement.style.setProperty('--cell-size', '32px');
    } else if (cols <= 30) {
      document.documentElement.style.setProperty('--cell-size', '26px');
    } else {
      document.documentElement.style.setProperty('--cell-size', '21px');
    }
  }

  startNewGame() {
    this.stopTimer();
    this.confetti.stop();
    this.engine.init();
    if (this.solverView) {
      this.solverView.resetStats();
    }

    this.statusBtnEl.textContent = '😊';
    this.minesCounterEl.textContent = this.formatNumber(this.engine.getRemainingMines());
    this.timerEl.textContent = '000';
    this.gameMessageEl.className = 'game-message';
    this.gameMessageEl.textContent = '';

    this.renderBoard();
  }

  renderBoard() {
    this.boardEl.innerHTML = '';
    this.boardEl.style.gridTemplateColumns = `repeat(${this.engine.cols}, var(--cell-size))`;
    this.boardEl.style.gridTemplateRows = `repeat(${this.engine.rows}, var(--cell-size))`;

    const fragment = document.createDocumentFragment();

    for (let r = 0; r < this.engine.rows; r++) {
      for (let c = 0; c < this.engine.cols; c++) {
        const cell = this.engine.grid[r][c];
        const cellEl = document.createElement('div');
        cellEl.className = 'cell hidden';
        cellEl.dataset.row = r;
        cellEl.dataset.col = c;

        // Interaction souris
        cellEl.addEventListener('mousedown', (e) => this.handleCellClick(e, r, c));

        // Support tactile : appui long pour drapeau
        let touchTimer = null;
        cellEl.addEventListener('touchstart', (e) => {
          touchTimer = setTimeout(() => {
            this.handleRightClick(r, c);
            touchTimer = null;
          }, 450);
        }, { passive: true });

        cellEl.addEventListener('touchend', (e) => {
          if (touchTimer) {
            clearTimeout(touchTimer);
            touchTimer = null;
            if (this.flagModeActive) {
              this.handleRightClick(r, c);
            } else {
              this.handleLeftClick(r, c);
            }
          }
        });

        fragment.appendChild(cellEl);
      }
    }

    this.boardEl.appendChild(fragment);
  }

  handleCellClick(e, row, col) {
    if (this.engine.status === GameStatus.WON || this.engine.status === GameStatus.LOST) {
      return;
    }

    if (e.button === 2) {
      // Clic droit : drapeau
      this.handleRightClick(row, col);
    } else if (e.button === 0) {
      // Clic gauche : révéler ou chording si déjà révélé
      const cell = this.engine.getCell(row, col);
      if (cell.isRevealed) {
        this.handleChordClick(row, col);
      } else {
        if (this.flagModeActive) {
          this.handleRightClick(row, col);
        } else {
          this.handleLeftClick(row, col);
        }
      }
    } else if (e.button === 1) {
      // Clic molette : chording
      this.handleChordClick(row, col);
    }
  }

  handleLeftClick(row, col) {
    const wasIdle = this.engine.status === GameStatus.IDLE;
    const result = this.engine.reveal(row, col);

    if (wasIdle && this.engine.status === GameStatus.PLAYING) {
      this.startTimer();
    }

    if (result.changed) {
      this.updateBoardView();
      this.checkGameStatus();
    }
  }

  handleRightClick(row, col) {
    const result = this.engine.toggleFlag(row, col);
    if (result.changed) {
      this.updateCellView(row, col);
      this.minesCounterEl.textContent = this.formatNumber(this.engine.getRemainingMines());
    }
  }

  handleChordClick(row, col) {
    const result = this.engine.chord(row, col);
    if (result.changed) {
      this.updateBoardView();
      this.checkGameStatus();
    }
  }

  updateBoardView() {
    for (let r = 0; r < this.engine.rows; r++) {
      for (let c = 0; c < this.engine.cols; c++) {
        this.updateCellView(r, c);
      }
    }
    this.minesCounterEl.textContent = this.formatNumber(this.engine.getRemainingMines());
  }

  updateCellView(row, col) {
    const cell = this.engine.getCell(row, col);
    const index = row * this.engine.cols + col;
    const cellEl = this.boardEl.children[index];
    if (!cell || !cellEl) return;

    cellEl.className = 'cell';
    cellEl.innerHTML = '';
    delete cellEl.dataset.num;

    if (cell.isRevealed) {
      cellEl.classList.add('revealed');
      if (cell.isMine) {
        cellEl.classList.add('mine');
        cellEl.innerHTML = ICONS.mine;
        if (cell.exploded) {
          cellEl.classList.add('mine-exploded');
        }
      } else if (cell.neighborMines > 0) {
        cellEl.dataset.num = cell.neighborMines;
        cellEl.textContent = cell.neighborMines;
      }
    } else {
      cellEl.classList.add('hidden');
      if (cell.isFlagged) {
        cellEl.classList.add('flagged');
        cellEl.innerHTML = ICONS.flag;
      }
    }

    if (cell.wrongFlag) {
      cellEl.classList.add('wrong-flag');
      cellEl.innerHTML = ICONS.flag;
    }
  }

  checkGameStatus() {
    if (this.engine.status === GameStatus.WON) {
      this.stopTimer();
      this.statusBtnEl.textContent = '😎';
      this.gameMessageEl.className = 'game-message won';
      this.gameMessageEl.textContent = '🎉 Victoire remarquable ! Toutes les mines ont été neutralisées.';
      this.confetti.fire(4000);
      this.recordStats(true);
    } else if (this.engine.status === GameStatus.LOST) {
      this.stopTimer();
      this.statusBtnEl.textContent = '💥';
      this.gameMessageEl.className = 'game-message lost';
      this.gameMessageEl.textContent = '💥 Mine déclenchée ! Cliquez sur le visage pour recommencer.';
      this.recordStats(false);
    }
  }

  startTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      const elapsed = this.engine.getElapsedTime();
      this.timerEl.textContent = this.formatNumber(Math.min(999, elapsed));
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  formatNumber(num) {
    if (num < 0) {
      return `-${Math.abs(num).toString().padStart(2, '0')}`;
    }
    return Math.min(999, num).toString().padStart(3, '0');
  }

  toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('demineur_theme', next);
    this.updateThemeIcon(next);
  }

  updateThemeIcon(theme) {
    if (this.themeToggleBtn) {
      this.themeToggleBtn.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
      this.themeToggleBtn.title = theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre';
    }
  }

  openModal(id) {
    document.getElementById(id)?.classList.add('open');
  }

  closeModal(id) {
    document.getElementById(id)?.classList.remove('open');
  }

  // Gestion des Statistiques locales
  loadStats() {
    const saved = localStorage.getItem('demineur_stats');
    if (saved) {
      try {
        this.stats = JSON.parse(saved);
      } catch {
        this.resetStats();
      }
    } else {
      this.resetStats();
    }
  }

  resetStats() {
    this.stats = {
      played: 0,
      won: 0,
      bestTimes: {
        beginner: null,
        intermediate: null,
        expert: null
      }
    };
    this.saveStats();
  }

  saveStats() {
    localStorage.setItem('demineur_stats', JSON.stringify(this.stats));
  }

  recordStats(won) {
    this.stats.played++;
    if (won) {
      this.stats.won++;
      const time = this.engine.getElapsedTime();
      if (['beginner', 'intermediate', 'expert'].includes(this.currentDifficulty)) {
        const currentBest = this.stats.bestTimes[this.currentDifficulty];
        if (currentBest === null || time < currentBest) {
          this.stats.bestTimes[this.currentDifficulty] = time;
        }
      }
    }
    this.saveStats();
  }

  updateStatsModal() {
    document.getElementById('stat-played').textContent = this.stats.played;
    document.getElementById('stat-won').textContent = this.stats.won;
    const rate = this.stats.played > 0 ? Math.round((this.stats.won / this.stats.played) * 100) : 0;
    document.getElementById('stat-rate').textContent = `${rate}%`;

    document.getElementById('best-beginner').textContent = this.stats.bestTimes.beginner !== null ? `${this.stats.bestTimes.beginner} s` : '—';
    document.getElementById('best-intermediate').textContent = this.stats.bestTimes.intermediate !== null ? `${this.stats.bestTimes.intermediate} s` : '—';
    document.getElementById('best-expert').textContent = this.stats.bestTimes.expert !== null ? `${this.stats.bestTimes.expert} s` : '—';
  }
}

// Lancement au chargement du DOM
window.addEventListener('DOMContentLoaded', () => {
  new MinesweeperApp();
});
