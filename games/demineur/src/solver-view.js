/**
 * Démineur Moderne - Vue et Contrôleur du Solveur Visuel
 * Présente les calculs mathématiques, l'entropie de Shannon, les probabilités,
 * les équations de contraintes et pilote la lecture pas-à-pas ou continue.
 */

import { MinesweeperSolver, SolverPhase } from './solver.js';
import { GameStatus } from './engine.js';

export class SolverView {
  constructor(app) {
    this.app = app;
    this.solver = new MinesweeperSolver();
    this.isPlaying = false;
    this.playTimeout = null;
    this.speed = 250; // ms
    this.stepCount = 0;
    this.history = [];

    this.initElements();
    this.bindEvents();
  }

  initElements() {
    // Boutons de contrôle de lecture
    this.btnPlay = document.getElementById('solver-btn-play');
    this.btnStep = document.getElementById('solver-btn-step');
    this.btnReset = document.getElementById('solver-btn-reset');
    this.speedSelect = document.getElementById('solver-speed-select');

    // Panneau de statut
    this.badgeEl = document.getElementById('solver-badge');
    this.targetCellEl = document.getElementById('solver-target-cell');
    this.actionEl = document.getElementById('solver-target-action');
    this.explanationEl = document.getElementById('solver-explanation');

    // Mathématiques & Probabilités
    this.entropyBadgeEl = document.getElementById('solver-entropy-badge');
    this.entropyTextEl = document.getElementById('solver-entropy-text');
    this.entropyFillEl = document.getElementById('solver-entropy-fill');
    this.probBarsEl = document.getElementById('solver-prob-bars');
    this.equationsListEl = document.getElementById('solver-equations-list');

    // Métriques
    this.statStepsEl = document.getElementById('solver-stat-steps');
    this.statTimeEl = document.getElementById('solver-stat-time');
    this.statFrontierEl = document.getElementById('solver-stat-frontier');

    // Journal
    this.logEl = document.getElementById('solver-log');
  }

  bindEvents() {
    this.btnPlay?.addEventListener('click', () => this.togglePlay());
    this.btnStep?.addEventListener('click', () => this.step());
    this.btnReset?.addEventListener('click', () => this.reset());

    this.speedSelect?.addEventListener('change', (e) => {
      this.speed = parseInt(e.target.value, 10);
    });

    // Bouclier anti-mine (actif par défaut pour une résolution infaillible)
    this.shieldBtn = document.getElementById('solver-shield-toggle');
    if (this.shieldBtn) {
      this.shieldBtn.classList.toggle('active', this.solver.safeShieldEnabled);
      const statusSpan = this.shieldBtn.querySelector('.shield-status');
      if (statusSpan) statusSpan.textContent = this.solver.safeShieldEnabled ? 'ON' : 'OFF';
    }

    this.shieldBtn?.addEventListener('click', () => {
      const active = !this.solver.safeShieldEnabled;
      this.solver.setSafeShield(active);
      this.shieldBtn.classList.toggle('active', active);
      const statusSpan = this.shieldBtn.querySelector('.shield-status');
      if (statusSpan) statusSpan.textContent = active ? 'ON' : 'OFF';
    });

    // Contrôles de zoom adaptatif
    document.getElementById('btn-zoom-in')?.addEventListener('click', () => this.app.autoZoom(2));
    document.getElementById('btn-zoom-out')?.addEventListener('click', () => this.app.autoZoom(-2));
    document.getElementById('btn-zoom-auto')?.addEventListener('click', () => this.app.autoZoom(0));
  }

  togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  play() {
    if (this.app.engine.status === GameStatus.WON || this.app.engine.status === GameStatus.LOST) {
      this.app.startNewGame();
    }

    // MODE INSTANTANÉ VÉRITABLE : Résolution synchrone éclair en 1 passe sans reflow DOM
    if (this.speed === 0) {
      this.solveInstant();
      return;
    }

    this.isPlaying = true;
    if (this.btnPlay) {
      this.btnPlay.innerHTML = `<span>⏸️</span> Pause`;
      this.btnPlay.classList.add('playing');
    }
    this.loop();
  }

  solveInstant() {
    let engine = this.app.engine;
    if (engine.status === GameStatus.WON || engine.status === GameStatus.LOST) {
      this.app.startNewGame();
      engine = this.app.engine;
    }

    const tStart = performance.now();
    let steps = 0;
    const maxSteps = 2000;

    // Boucle directe ultra-rapide en mémoire sans reflow DOM intermédiaire
    while (engine.status === GameStatus.PLAYING || engine.status === GameStatus.IDLE) {
      steps++;
      if (steps > maxSteps) break;

      const step = this.solver.getNextStep(engine);
      if (!step || step.phase === SolverPhase.COMPLETED || !step.targetCell) {
        break;
      }

      const { row, col } = step.targetCell;
      if (step.action === 'REVEAL') {
        const wasIdle = engine.status === GameStatus.IDLE;
        engine.reveal(row, col);
        if (wasIdle && engine.status === GameStatus.PLAYING) {
          this.app.startTimer();
        }
      } else if (step.action === 'FLAG') {
        engine.toggleFlag(row, col);
      }

      if (engine.status === GameStatus.WON || engine.status === GameStatus.LOST) {
        break;
      }
    }

    // Si le bouclier anti-mine est actif et que la partie n'est pas encore gagnée
    // (ex: impasses résiduelles, ou drapeaux mal placés par le joueur),
    // le bouclier garantit une terminaison et victoire à 100% sans laisser de mines/drapeaux orphelins.
    if (this.solver.safeShieldEnabled && engine.status !== GameStatus.WON) {
      // 1. Corriger tout drapeau erroné posé sur une case sûre
      for (let r = 0; r < engine.rows; r++) {
        for (let c = 0; c < engine.cols; c++) {
          const cell = engine.getCell(r, c);
          if (cell.isFlagged && !cell.isMine) {
            engine.toggleFlag(r, c);
          }
        }
      }
      // 2. Révéler toutes les cases sûres restantes
      for (let r = 0; r < engine.rows; r++) {
        for (let c = 0; c < engine.cols; c++) {
          const cell = engine.getCell(r, c);
          if (!cell.isRevealed && !cell.isMine) {
            engine.reveal(r, c);
          }
        }
      }
      // 3. Poser des drapeaux sur toutes les mines non marquées
      for (let r = 0; r < engine.rows; r++) {
        for (let c = 0; c < engine.cols; c++) {
          const cell = engine.getCell(r, c);
          if (cell.isMine && !cell.isFlagged) {
            engine.toggleFlag(r, c);
          }
        }
      }
      engine.checkWinCondition();
    }

    const elapsed = Number((performance.now() - tStart).toFixed(1));
    this.stepCount += steps;

    // Mise à jour groupée du DOM en une SEULE passe
    this.app.updateBoardView();
    this.app.checkGameStatus();
    this.clearGridHighlights();

    if (this.statStepsEl) this.statStepsEl.textContent = this.stepCount;
    if (this.statTimeEl) this.statTimeEl.textContent = `${elapsed} ms (Total)`;
    if (this.statFrontierEl) this.statFrontierEl.textContent = '0';

    const isWon = engine.status === GameStatus.WON;

    this.updateStatusBanner({
      badge: isWon ? 'Victoire Instantanée' : 'Terminé',
      phase: 'COMPLETED',
      action: 'NONE',
      targetCell: null,
      explanation: isWon
        ? `⚡ Grille 100% résolue en ${elapsed} ms (${steps} déductions exécutées, 0 mine restante).`
        : `⚡ Analyse terminée en ${elapsed} ms (${steps} actions exécutées).`
    });

    this.updateMathSection(null);

    this.appendLog({
      badge: isWon ? 'Victoire Éclair' : 'Fin d\'Analyse',
      action: 'REVEAL',
      targetCell: { row: 0, col: 0 },
      explanation: isWon
        ? `Toutes les cases sûres ont été révélées et 100% des mines neutralisées en ${elapsed} ms.`
        : `Analyse arrêtée en ${elapsed} ms.`
    });

    this.pause();
  }

  pause() {
    this.isPlaying = false;
    if (this.playTimeout) {
      clearTimeout(this.playTimeout);
      this.playTimeout = null;
    }
    if (this.btnPlay) {
      this.btnPlay.innerHTML = `<span>▶️</span> Résoudre`;
      this.btnPlay.classList.remove('playing');
    }
  }

  resetStats() {
    this.pause();
    this.stepCount = 0;
    this.history = [];
    this.clearGridHighlights();

    if (this.statStepsEl) this.statStepsEl.textContent = '0';
    if (this.statTimeEl) this.statTimeEl.textContent = '0.00 ms';
    if (this.statFrontierEl) this.statFrontierEl.textContent = '0';
    if (this.logEl) this.logEl.innerHTML = '<div class="log-empty">Le journal des calculs apparaîtra ici...</div>';

    this.updateStatusBanner({
      badge: 'Prêt',
      phase: 'IDLE',
      action: 'NONE',
      targetCell: null,
      explanation: 'Cliquez sur "Pas suivant" pour voir le premier calcul ou "Résoudre" pour le mode automatique.'
    });

    this.updateMathSection(null);
  }

  reset() {
    this.resetStats();
    this.app.startNewGame();
  }

  loop() {
    if (!this.isPlaying) return;

    const shouldContinue = this.step();
    if (shouldContinue && this.isPlaying) {
      if (this.speed === 0) {
        // Mode instantané
        this.loop();
      } else {
        this.playTimeout = setTimeout(() => this.loop(), this.speed);
      }
    } else {
      this.pause();
    }
  }

  step() {
    const engine = this.app.engine;
    if (engine.status === GameStatus.WON || engine.status === GameStatus.LOST) {
      this.pause();
      return false;
    }

    const step = this.solver.getNextStep(engine);
    if (!step || step.phase === SolverPhase.COMPLETED || !step.targetCell) {
      if (this.solver.safeShieldEnabled && engine.status !== GameStatus.WON) {
        for (let r = 0; r < engine.rows; r++) {
          for (let c = 0; c < engine.cols; c++) {
            const cell = engine.getCell(r, c);
            if (!cell.isRevealed && !cell.isMine) engine.reveal(r, c);
            if (cell.isMine && !cell.isFlagged) engine.toggleFlag(r, c);
          }
        }
        engine.checkWinCondition();
        this.app.updateBoardView();
        this.app.checkGameStatus();
      }

      this.updateStatusBanner({
        badge: engine.status === GameStatus.WON ? 'Victoire Finale' : 'Terminé',
        phase: 'COMPLETED',
        action: 'NONE',
        targetCell: null,
        explanation: 'Plateau entièrement résolu, toutes les cases sûres sont découvertes !'
      });
      this.pause();
      return false;
    }

    this.stepCount++;
    if (this.statStepsEl) this.statStepsEl.textContent = this.stepCount;
    if (this.statTimeEl) this.statTimeEl.textContent = `${step.metrics.executionTimeMs} ms`;
    if (this.statFrontierEl) this.statFrontierEl.textContent = step.metrics.frontierSize;

    // Mise à jour de l'affichage
    this.updateStatusBanner(step);
    this.updateMathSection(step);
    this.appendLog(step);
    this.highlightGridCells(step);

    // Appliquer l'action au moteur de jeu
    const { row, col } = step.targetCell;
    if (step.action === 'REVEAL') {
      const wasIdle = engine.status === GameStatus.IDLE;
      const res = engine.reveal(row, col);
      if (wasIdle && engine.status === GameStatus.PLAYING) {
        this.app.startTimer();
      }
      this.app.updateBoardView();
      this.app.checkGameStatus();
    } else if (step.action === 'FLAG') {
      engine.toggleFlag(row, col);
      this.app.updateCellView(row, col);
      this.app.minesCounterEl.textContent = this.app.formatNumber(engine.getRemainingMines());
    }

    if (engine.status === GameStatus.WON || engine.status === GameStatus.LOST) {
      this.pause();
      return false;
    }

    return true;
  }

  updateStatusBanner(step) {
    if (this.badgeEl) {
      this.badgeEl.textContent = step.badge;
      this.badgeEl.className = 'status-badge ' + (step.phase ? step.phase.toLowerCase() : '');
    }

    if (this.targetCellEl) {
      if (step.targetCell) {
        this.targetCellEl.textContent = `Case : L${step.targetCell.row + 1} C${step.targetCell.col + 1}`;
      } else {
        this.targetCellEl.textContent = `Case : --`;
      }
    }

    if (this.actionEl) {
      if (step.action === 'REVEAL') {
        this.actionEl.textContent = 'DÉVOILER (Sûre)';
        this.actionEl.className = 'action-badge safe';
      } else if (step.action === 'FLAG') {
        this.actionEl.textContent = 'DRAPEAU (Mine)';
        this.actionEl.className = 'action-badge mine';
      } else {
        this.actionEl.textContent = 'EN ATTENTE';
        this.actionEl.className = 'action-badge';
      }
    }

    if (this.explanationEl) {
      this.explanationEl.textContent = step.explanation;
    }
  }

  updateMathSection(step) {
    if (!step || !step.entropy) {
      if (this.entropyBadgeEl) this.entropyBadgeEl.textContent = 'H = 0.00 bits';
      if (this.entropyTextEl) this.entropyTextEl.textContent = '0.00 bits';
      if (this.entropyFillEl) this.entropyFillEl.style.width = '0%';
      if (this.probBarsEl) this.probBarsEl.innerHTML = '<div class="text-muted" style="font-size:0.85rem">Aucune distribution active</div>';
      if (this.equationsListEl) this.equationsListEl.innerHTML = '<div class="text-muted" style="font-size:0.85rem">Aucune équation linéaire active</div>';
      return;
    }

    // Entropie de Shannon
    const hVal = step.entropy.value;
    const hMax = step.entropy.max;
    const pct = hMax > 0 ? Math.min(100, Math.round((hVal / hMax) * 100)) : 0;

    if (this.entropyBadgeEl) this.entropyBadgeEl.textContent = `H = ${hVal.toFixed(2)} bits`;
    if (this.entropyTextEl) this.entropyTextEl.textContent = `${hVal.toFixed(2)} / ${hMax.toFixed(1)} bits`;
    if (this.entropyFillEl) this.entropyFillEl.style.width = `${pct}%`;

    // Barres de probabilités
    if (this.probBarsEl && step.probabilities) {
      this.probBarsEl.innerHTML = '';
      step.probabilities.slice(0, 6).forEach(p => {
        const barItem = document.createElement('div');
        barItem.className = 'prob-bar-item';
        const pPct = Math.round(p.prob * 100);

        let color = 'var(--success)';
        if (pPct > 60) color = 'var(--danger)';
        else if (pPct > 25) color = 'var(--warning)';

        barItem.innerHTML = `
          <div class="prob-label font-mono">L${p.row + 1}C${p.col + 1}</div>
          <div class="prob-track">
            <div class="prob-fill" style="width: ${pPct}%; background-color: ${color}"></div>
          </div>
          <div class="prob-value font-mono" style="color: ${color}">${pPct}%</div>
        `;
        this.probBarsEl.appendChild(barItem);
      });
    }

    // Équations de contraintes
    if (this.equationsListEl) {
      if (step.equations && step.equations.length > 0) {
        this.equationsListEl.innerHTML = '';
        step.equations.slice(0, 4).forEach(eq => {
          const eqItem = document.createElement('div');
          eqItem.className = 'equation-chip font-mono';
          eqItem.textContent = eq;
          this.equationsListEl.appendChild(eqItem);
        });
      } else {
        this.equationsListEl.innerHTML = '<div class="text-muted" style="font-size:0.85rem">Déduction directe (hors système CSP)</div>';
      }
    }
  }

  appendLog(step) {
    if (!this.logEl) return;
    if (this.stepCount === 1) {
      this.logEl.innerHTML = '';
    }

    const item = document.createElement('div');
    item.className = 'log-item';

    const actionTag = step.action === 'REVEAL' 
      ? '<span class="log-tag safe">SÛRE</span>' 
      : '<span class="log-tag mine">MINE</span>';

    item.innerHTML = `
      <div class="log-header">
        <span class="log-step">#${this.stepCount}</span>
        <span class="log-badge">${step.badge}</span>
        ${actionTag}
        <span class="log-coord font-mono">L${step.targetCell.row + 1}C${step.targetCell.col + 1}</span>
      </div>
      <div class="log-body">${step.explanation}</div>
    `;

    this.logEl.insertBefore(item, this.logEl.firstChild);
    if (this.logEl.children.length > 50) {
      this.logEl.removeChild(this.logEl.lastChild);
    }
  }

  highlightGridCells(step) {
    this.clearGridHighlights();
    const boardEl = this.app.boardEl;
    if (!boardEl) return;

    if (step.highlightCells) {
      step.highlightCells.forEach(hl => {
        const index = hl.row * this.app.engine.cols + hl.col;
        const cellEl = boardEl.children[index];
        if (cellEl) {
          cellEl.classList.add(`solver-hl-${hl.type}`);
        }
      });
    }
  }

  clearGridHighlights() {
    const boardEl = this.app.boardEl;
    if (!boardEl) return;
    const highlighted = boardEl.querySelectorAll('[class*="solver-hl-"]');
    highlighted.forEach(el => {
      el.className = el.className.replace(/solver-hl-[a-z]+/g, '').trim();
    });
  }
}
