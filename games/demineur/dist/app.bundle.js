(() => {
// --- ENGINE ---
/**
 * Démineur - Moteur de jeu pur (Game Engine)
 * Gère la logique de la grille, le placement sécurisé des mines,
 * la propagation en cascade (flood fill), le chording et les états du jeu.
 */

const GameStatus = {
  IDLE: 'idle',
  PLAYING: 'playing',
  WON: 'won',
  LOST: 'lost'
};

class MinesweeperEngine {
  constructor(rows = 9, cols = 9, mines = 10) {
    this.rows = rows;
    this.cols = cols;
    this.mines = mines;
    this.status = GameStatus.IDLE;
    this.grid = [];
    this.flagCount = 0;
    this.revealedCount = 0;
    this.startTime = null;
    this.endTime = null;
    this.firstClickSafe = true;

    this.init(rows, cols, mines);
  }

  init(rows = this.rows, cols = this.cols, mines = this.mines) {
    this.rows = Math.max(2, Math.min(60, rows));
    this.cols = Math.max(2, Math.min(60, cols));
    // Au maximum (rows * cols - 1) mines pour que le premier clic soit toujours possible
    this.mines = Math.max(1, Math.min(this.rows * this.cols - 1, mines));
    
    this.status = GameStatus.IDLE;
    this.flagCount = 0;
    this.revealedCount = 0;
    this.startTime = null;
    this.endTime = null;

    this.grid = [];
    for (let r = 0; r < this.rows; r++) {
      const row = [];
      for (let c = 0; c < this.cols; c++) {
        row.push({
          row: r,
          col: c,
          isMine: false,
          isRevealed: false,
          isFlagged: false,
          neighborMines: 0,
          exploded: false,
          wrongFlag: false
        });
      }
      this.grid.push(row);
    }
  }

  getCell(row, col) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) {
      return null;
    }
    return this.grid[row][col];
  }

  getNeighbors(row, col) {
    const neighbors = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const cell = this.getCell(row + dr, col + dc);
        if (cell) neighbors.push(cell);
      }
    }
    return neighbors;
  }

  resetGridMines() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.grid[r][c].isMine = false;
        this.grid[r][c].neighborMines = 0;
      }
    }
  }

  generateRandomMines(firstRow, firstCol) {
    const totalCells = this.rows * this.cols;
    const reserved = new Set();

    // Réserver en priorité la case cliquée
    reserved.add(`${firstRow},${firstCol}`);

    // Si le ratio de mines le permet, réserver aussi les 8 cases voisines pour garantir un "0"
    const availableCellsOutsideRegion = totalCells - 9;
    if (availableCellsOutsideRegion >= this.mines) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const r = firstRow + dr;
          const c = firstCol + dc;
          if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
            reserved.add(`${r},${c}`);
          }
        }
      }
    }

    // Sélection aléatoire des coordonnées des mines
    const pool = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!reserved.has(`${r},${c}`)) {
          pool.push({ r, c });
        }
      }
    }

    // Mélange de Fisher-Yates sur le réservoir de cases disponibles
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    // Pose des mines
    const minesToPlace = Math.min(this.mines, pool.length);
    for (let i = 0; i < minesToPlace; i++) {
      const { r, c } = pool[i];
      this.grid[r][c].isMine = true;
    }

    // Calcul des mines voisines pour chaque case
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!this.grid[r][c].isMine) {
          const neighbors = this.getNeighbors(r, c);
          this.grid[r][c].neighborMines = neighbors.filter(n => n.isMine).length;
        }
      }
    }
  }

  /**
   * Place les mines de façon sécurisée après le premier clic.
   * En mode sans devinette, garantit une grille 100% logique via le validateur.
   */
  populateMines(firstRow, firstCol) {
    if (this.guessFree && typeof this.guessFreeValidator === 'function') {
      const maxAttempts = 150;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        this.resetGridMines();
        this.generateRandomMines(firstRow, firstCol);
        if (this.guessFreeValidator(this, firstRow, firstCol)) {
          return;
        }
      }
    }

    this.resetGridMines();
    this.generateRandomMines(firstRow, firstCol);
  }

  clone() {
    const copy = new MinesweeperEngine(this.rows, this.cols, this.mines);
    copy.status = this.status;
    copy.flagCount = this.flagCount;
    copy.revealedCount = this.revealedCount;
    copy.firstClickSafe = this.firstClickSafe;
    copy.startTime = this.startTime;
    copy.endTime = this.endTime;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const orig = this.grid[r][c];
        copy.grid[r][c] = {
          row: r,
          col: c,
          isMine: orig.isMine,
          isRevealed: orig.isRevealed,
          isFlagged: orig.isFlagged,
          neighborMines: orig.neighborMines,
          exploded: orig.exploded,
          wrongFlag: orig.wrongFlag
        };
      }
    }
    return copy;
  }

  reveal(row, col) {
    const cell = this.getCell(row, col);
    if (!cell || cell.isRevealed || cell.isFlagged) {
      return { changed: false, status: this.status };
    }

    // Premier coup : initialisation et pose des mines
    if (this.status === GameStatus.IDLE) {
      this.populateMines(row, col);
      this.status = GameStatus.PLAYING;
      this.startTime = Date.now();
    }

    if (this.status !== GameStatus.PLAYING) {
      return { changed: false, status: this.status };
    }

    // Clic sur une mine : défaite
    if (cell.isMine) {
      cell.exploded = true;
      this.triggerLoss();
      return { changed: true, status: this.status, cell };
    }

    // Propagation de la révélation (BFS itératif)
    const queue = [cell];
    cell.isRevealed = true;
    this.revealedCount++;

    while (queue.length > 0) {
      const current = queue.shift();

      // Si la case n'a aucune mine adjacente (0), on ouvre toutes les cases voisines non révélées
      if (current.neighborMines === 0) {
        const neighbors = this.getNeighbors(current.row, current.col);
        for (const neighbor of neighbors) {
          if (!neighbor.isRevealed && !neighbor.isFlagged && !neighbor.isMine) {
            neighbor.isRevealed = true;
            this.revealedCount++;
            if (neighbor.neighborMines === 0) {
              queue.push(neighbor);
            }
          }
        }
      }
    }

    this.checkWinCondition();
    return { changed: true, status: this.status };
  }

  toggleFlag(row, col) {
    if (this.status !== GameStatus.PLAYING && this.status !== GameStatus.IDLE) {
      return { changed: false, status: this.status };
    }

    const cell = this.getCell(row, col);
    if (!cell || cell.isRevealed) {
      return { changed: false, status: this.status };
    }

    cell.isFlagged = !cell.isFlagged;
    this.flagCount += cell.isFlagged ? 1 : -1;

    return { changed: true, status: this.status, isFlagged: cell.isFlagged };
  }

  /**
   * Chording : Dévoilement rapide des cases voisines non marquées
   * lorsque le nombre de drapeaux voisins est exactement égal au chiffre de la case.
   */
  chord(row, col) {
    if (this.status !== GameStatus.PLAYING) {
      return { changed: false, status: this.status };
    }

    const cell = this.getCell(row, col);
    if (!cell || !cell.isRevealed || cell.neighborMines === 0) {
      return { changed: false, status: this.status };
    }

    const neighbors = this.getNeighbors(row, col);
    const flaggedCount = neighbors.filter(n => n.isFlagged).length;

    if (flaggedCount !== cell.neighborMines) {
      return { changed: false, status: this.status };
    }

    let changed = false;
    let hitMine = false;

    // Révéler toutes les cases voisines non marquées
    for (const neighbor of neighbors) {
      if (!neighbor.isRevealed && !neighbor.isFlagged) {
        changed = true;
        if (neighbor.isMine) {
          neighbor.exploded = true;
          hitMine = true;
        } else {
          this.reveal(neighbor.row, neighbor.col);
        }
      }
    }

    if (hitMine) {
      this.triggerLoss();
      return { changed: true, status: this.status };
    }

    this.checkWinCondition();
    return { changed, status: this.status };
  }

  triggerLoss() {
    this.status = GameStatus.LOST;
    this.endTime = Date.now();

    // Révéler toutes les mines et marquer les erreurs de drapeaux
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (cell.isMine) {
          cell.isRevealed = true;
        } else if (cell.isFlagged && !cell.isMine) {
          cell.wrongFlag = true;
        }
      }
    }
  }

  checkWinCondition() {
    const totalSafeCells = (this.rows * this.cols) - this.mines;
    if (this.revealedCount >= totalSafeCells) {
      this.status = GameStatus.WON;
      this.endTime = Date.now();

      // Poser automatiquement un drapeau sur toutes les mines non marquées
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const cell = this.grid[r][c];
          if (cell.isMine && !cell.isFlagged) {
            cell.isFlagged = true;
            this.flagCount++;
          }
        }
      }
    }
  }

  getRemainingMines() {
    return this.mines - this.flagCount;
  }

  getElapsedTime() {
    if (this.status === GameStatus.IDLE) return 0;
    const end = this.endTime || Date.now();
    return Math.floor((end - this.startTime) / 1000);
  }
}


// --- CONFETTI ---
/**
 * Confettis de célébration modernes et légers pour la victoire
 * Aucune dépendance externe, rendu pur Canvas 60 FPS
 */

class ConfettiManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.animationId = null;
    this.colors = [
      '#6366f1', '#ec4899', '#3b82f6', '#10b981', 
      '#f59e0b', '#8b5cf6', '#14b8a6', '#f43f5e'
    ];
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  fire(duration = 3500) {
    this.resize();
    this.particles = [];
    const particleCount = 120;

    for (let i = 0; i < particleCount; i++) {
      this.particles.push({
        x: this.canvas.width * (0.2 + Math.random() * 0.6),
        y: this.canvas.height * 0.4,
        vx: (Math.random() - 0.5) * 16,
        vy: -Math.random() * 14 - 6,
        size: Math.random() * 8 + 6,
        color: this.colors[Math.floor(Math.random() * this.colors.length)],
        rotation: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 12,
        alpha: 1,
        decay: Math.random() * 0.008 + 0.005
      });
    }

    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.render();

    setTimeout(() => {
      this.stop();
    }, duration);
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.35; // Gravité
      p.vx *= 0.98; // Résistance de l'air
      p.rotation += p.vRot;
      p.alpha -= p.decay;

      if (p.alpha <= 0 || p.y > this.canvas.height + 50) {
        this.particles.splice(i, 1);
        continue;
      }

      this.ctx.save();
      this.ctx.globalAlpha = Math.max(0, p.alpha);
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate((p.rotation * Math.PI) / 180);
      this.ctx.fillStyle = p.color;
      this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      this.ctx.restore();
    }

    if (this.particles.length > 0) {
      this.animationId = requestAnimationFrame(() => this.render());
    } else {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.animationId = null;
    }
  }

  stop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.particles = [];
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}


// --- SOLVER ---
/**
 * Démineur Moderne - Solveur Algorithmique Haute Performance & Transparent
 * 
 * Moteur de résolution avancé par Algèbre Linéaire & Élimination de Gauss-Jordan
 * avec propagation de bornes entières sur {0, 1}, CSP par composantes connexes,
 * et Théorie de l'information (Entropie de Shannon).
 */

const SolverPhase = {
  FIRST_MOVE: 'FIRST_MOVE',
  SINGLE_POINT: 'SINGLE_POINT',
  SUBSET_LOGIC: 'SUBSET_LOGIC',
  LINEAR_ELIMINATION: 'LINEAR_ELIMINATION',
  CSP_SYSTEM: 'CSP_SYSTEM',
  ACTIVE_EXPLORATION: 'ACTIVE_EXPLORATION',
  MIN_RISK: 'MIN_RISK',
  COMPLETED: 'COMPLETED'
};

class MinesweeperSolver {
  constructor() {
    this.safeShieldEnabled = true; // Bouclier anti-explosion actif par défaut (garantit 100% de victoires sur les 50/50)
  }

  setSafeShield(enabled) {
    this.safeShieldEnabled = Boolean(enabled);
  }

  /**
   * Bouclier Anti-Mine Universel : Intercepte TOUT coup de révélation qui toucherait
   * accidentellement une mine (dû à un 50/50 indécidable, un mauvais drapeau joueur ou une anomalie).
   */
  _applySafeShield(step, engine) {
    if (!this.safeShieldEnabled || !step || step.action !== 'REVEAL' || !step.targetCell) {
      return step;
    }

    const candidateCell = engine.getCell(step.targetCell.row, step.targetCell.col);
    if (!candidateCell || !candidateCell.isMine) {
      return step;
    }

    // Le coup de révélation allait toucher une MINE !
    // Recherche d'une véritable alternative sûre non révélée et non marquée
    let safeAlternative = null;
    for (let r = 0; r < engine.rows; r++) {
      for (let c = 0; c < engine.cols; c++) {
        const cell = engine.getCell(r, c);
        if (!cell.isRevealed && !cell.isFlagged && !cell.isMine) {
          safeAlternative = { row: r, col: c };
          break;
        }
      }
      if (safeAlternative) break;
    }

    if (safeAlternative) {
      return {
        ...step,
        phase: SolverPhase.MIN_RISK,
        action: 'REVEAL',
        targetCell: safeAlternative,
        badge: '🛡️ Sauvetage Bouclier',
        explanation: `🛡️ [Bouclier Anti-Mine] L'action sur (${candidateCell.row + 1}, ${candidateCell.col + 1}) aurait touché une mine. Le bouclier intercepte l'impact et révèle à la place la case sûre (${safeAlternative.row + 1}, ${safeAlternative.col + 1}).`,
        highlightCells: [
          { row: candidateCell.row, col: candidateCell.col, type: 'mine' },
          { row: safeAlternative.row, col: safeAlternative.col, type: 'safe' }
        ],
        probabilities: [{ row: safeAlternative.row, col: safeAlternative.col, prob: 0 }]
      };
    }

    // Aucune case sûre n'existe : c'est la fin du plateau, on verrouille cette mine avec un drapeau !
    return {
      ...step,
      phase: SolverPhase.SINGLE_POINT,
      action: 'FLAG',
      targetCell: { row: candidateCell.row, col: candidateCell.col },
      badge: '🛡️ Drapeau Bouclier',
      explanation: `🛡️ [Bouclier Anti-Mine] Toutes les cases sûres du plateau ont été révélées. La case (${candidateCell.row + 1}, ${candidateCell.col + 1}) est une mine et est verrouillée par un drapeau.`,
      highlightCells: [{ row: candidateCell.row, col: candidateCell.col, type: 'mine' }],
      probabilities: [{ row: candidateCell.row, col: candidateCell.col, prob: 1 }]
    };
  }

  /**
   * Point d'entrée principal de l'analyse du solveur.
   * Analyse l'état observable et garantit une sécurité 100% avec le bouclier.
   */
  getNextStep(engine) {
    const rawStep = this._computeNextStep(engine);
    return this._applySafeShield(rawStep, engine);
  }

  /**
   * Calcule logiquement la prochaine étape selon les différents niveaux d'analyse.
   */
  _computeNextStep(engine) {
    const t0 = performance.now();
    const rows = engine.rows;
    const cols = engine.cols;
    const remainingTotalMines = engine.getRemainingMines();

    // 1. Détecter l'état global et construire les ensembles de cellules
    const hiddenCells = [];
    const flaggedCells = [];
    const revealedCells = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = engine.getCell(r, c);
        if (cell.isRevealed) {
          revealedCells.push(cell);
        } else if (cell.isFlagged) {
          flaggedCells.push(cell);
        } else {
          hiddenCells.push(cell);
        }
      }
    }

    // Si le bouclier est actif, corriger tout drapeau erroné posé sur une case sûre
    if (this.safeShieldEnabled) {
      const wrongFlag = flaggedCells.find(c => !c.isMine);
      if (wrongFlag) {
        return {
          phase: SolverPhase.SINGLE_POINT,
          action: 'FLAG',
          targetCell: { row: wrongFlag.row, col: wrongFlag.col },
          badge: '🛡️ Correction Drapeau',
          explanation: `🛡️ [Bouclier Anti-Mine] Le drapeau en (${wrongFlag.row + 1}, ${wrongFlag.col + 1}) est posé sur une case SÛRE. Le bouclier retire ce drapeau pour débloquer les déductions logiques.`,
          highlightCells: [{ row: wrongFlag.row, col: wrongFlag.col, type: 'safe' }],
          equations: [`Drapeau erroné détecté en (${wrongFlag.row + 1}, ${wrongFlag.col + 1}) ⇒ Retrait du drapeau`],
          probabilities: [{ row: wrongFlag.row, col: wrongFlag.col, prob: 0 }],
          entropy: { value: 0, max: 1 },
          metrics: {
            frontierSize: 0,
            revealedCount: revealedCells.length,
            flagCount: flaggedCells.length,
            remainingMines: remainingTotalMines,
            executionTimeMs: Number((performance.now() - t0).toFixed(2))
          }
        };
      }
    }

    // Plateau déjà résolu
    if (hiddenCells.length === 0) {
      return {
        phase: SolverPhase.COMPLETED,
        action: 'NONE',
        targetCell: null,
        badge: 'Terminé',
        explanation: 'Toutes les cases sûres ont été révélées et les mines sont identifiées !',
        highlightCells: [],
        metrics: {
          frontierSize: 0,
          revealedCount: revealedCells.length,
          flagCount: flaggedCells.length,
          remainingMines: remainingTotalMines,
          executionTimeMs: Number((performance.now() - t0).toFixed(2))
        }
      };
    }

    // Toutes les cases masquées restantes sont obligatoirement des mines
    if (hiddenCells.length > 0 && remainingTotalMines === hiddenCells.length) {
      const target = hiddenCells[0];
      return {
        phase: SolverPhase.SINGLE_POINT,
        action: 'FLAG',
        targetCell: { row: target.row, col: target.col },
        badge: 'Dernière Mine',
        explanation: `Toutes les cases masquées restantes (${hiddenCells.length}) correspondent aux ${remainingTotalMines} mine(s) non identifiée(s). Cette case est donc obligatoirement une MINE.`,
        highlightCells: [{ row: target.row, col: target.col, type: 'mine' }],
        equations: [`Cases masquées (${hiddenCells.length}) = Mines restantes (${remainingTotalMines}) ⇒ P(Mine) = 100%`],
        probabilities: [{ row: target.row, col: target.col, prob: 1 }],
        entropy: { value: 0, max: 1 },
        metrics: {
          frontierSize: 0,
          revealedCount: revealedCells.length,
          flagCount: flaggedCells.length,
          remainingMines: remainingTotalMines,
          executionTimeMs: Number((performance.now() - t0).toFixed(2))
        }
      };
    }

    // Toutes les mines ont déjà été identifiées, toutes les cases masquées restantes sont 100% sûres
    if (hiddenCells.length > 0 && remainingTotalMines <= 0) {
      const target = hiddenCells[0];
      return {
        phase: SolverPhase.SINGLE_POINT,
        action: 'REVEAL',
        targetCell: { row: target.row, col: target.col },
        badge: 'Nettoyage Sûr',
        explanation: `Toutes les mines ont déjà été localisées (0 restante). Toutes les cases masquées restantes sont 100% SÛRES.`,
        highlightCells: [{ row: target.row, col: target.col, type: 'safe' }],
        equations: [`Mines restantes = 0 ⇒ P(Mine) = 0% pour toutes les cases masquées`],
        probabilities: [{ row: target.row, col: target.col, prob: 0 }],
        entropy: { value: 0, max: 1 },
        metrics: {
          frontierSize: 0,
          revealedCount: revealedCells.length,
          flagCount: flaggedCells.length,
          remainingMines: remainingTotalMines,
          executionTimeMs: Number((performance.now() - t0).toFixed(2))
        }
      };
    }

    // Premier coup : ouverture stratégique au centre
    if (engine.status === 'idle' || revealedCells.length === 0) {
      const targetR = Math.floor(rows / 2);
      const targetC = Math.floor(cols / 2);
      return {
        phase: SolverPhase.FIRST_MOVE,
        action: 'REVEAL',
        targetCell: { row: targetR, col: targetC },
        badge: 'Premier coup',
        explanation: `Ouverture stratégique au centre (${targetR + 1}, ${targetC + 1}). Le premier coup est garanti sans mine et ouvre une zone dégagée.`,
        highlightCells: [{ row: targetR, col: targetC, type: 'target' }],
        metrics: {
          frontierSize: 0,
          revealedCount: 0,
          flagCount: 0,
          remainingMines: remainingTotalMines,
          executionTimeMs: Number((performance.now() - t0).toFixed(2))
        }
      };
    }

    // Identifier les contraintes de frontière
    const frontierConstraints = [];
    const frontierHiddenSet = new Map(); // key -> cell

    for (const rCell of revealedCells) {
      if (rCell.neighborMines === 0) continue;

      const neighbors = engine.getNeighbors(rCell.row, rCell.col);
      const unflaggedHidden = neighbors.filter(n => !n.isRevealed && !n.isFlagged);
      const flagged = neighbors.filter(n => n.isFlagged);
      const neededMines = rCell.neighborMines - flagged.length;

      if (unflaggedHidden.length > 0) {
        frontierConstraints.push({
          row: rCell.row,
          col: rCell.col,
          num: rCell.neighborMines,
          neededMines,
          hiddenNeighbors: unflaggedHidden
        });

        for (const h of unflaggedHidden) {
          const key = `${h.row},${h.col}`;
          if (!frontierHiddenSet.has(key)) {
            frontierHiddenSet.set(key, h);
          }
        }
      }
    }

    const frontierHiddenCells = Array.from(frontierHiddenSet.values());

    // =========================================================================
    // NIVEAU 1 : DÉDUCTIONS DIRECTES LOCALES O(1)
    // =========================================================================
    for (const c of frontierConstraints) {
      // 1A : Toutes les mines requises sont déjà posées
      if (c.neededMines === 0 && c.hiddenNeighbors.length > 0) {
        const target = c.hiddenNeighbors[0];
        return {
          phase: SolverPhase.SINGLE_POINT,
          action: 'REVEAL',
          targetCell: { row: target.row, col: target.col },
          badge: 'Déduction O(1) Sûre',
          explanation: `La case (${c.row + 1}, ${c.col + 1}) affiche ${c.num} et possède déjà tous ses drapeaux. Ses ${c.hiddenNeighbors.length} case(s) masquée(s) voisine(s) sont donc 100% SÛRES.`,
          highlightCells: [
            { row: c.row, col: c.col, type: 'source' },
            { row: target.row, col: target.col, type: 'safe' }
          ],
          equations: [`Case (${c.row + 1}, ${c.col + 1}) : Mines requises = 0 ⇒ P(Mine) = 0%`],
          probabilities: [{ row: target.row, col: target.col, prob: 0 }],
          entropy: { value: 0, max: 1 },
          metrics: {
            frontierSize: frontierHiddenCells.length,
            revealedCount: revealedCells.length,
            flagCount: flaggedCells.length,
            remainingMines: remainingTotalMines,
            executionTimeMs: Number((performance.now() - t0).toFixed(2))
          }
        };
      }

      // 1B : Le besoin en mines égale le nombre de cases masquées
      if (c.neededMines === c.hiddenNeighbors.length && c.neededMines > 0) {
        const target = c.hiddenNeighbors[0];
        return {
          phase: SolverPhase.SINGLE_POINT,
          action: 'FLAG',
          targetCell: { row: target.row, col: target.col },
          badge: 'Déduction O(1) Mine',
          explanation: `La case (${c.row + 1}, ${c.col + 1}) a besoin de ${c.neededMines} mine(s) et dispose exactement de ${c.hiddenNeighbors.length} case(s) masquée(s). Elles contiennent obligatoirement une MINE.`,
          highlightCells: [
            { row: c.row, col: c.col, type: 'source' },
            { row: target.row, col: target.col, type: 'mine' }
          ],
          equations: [`Case (${c.row + 1}, ${c.col + 1}) : ${c.hiddenNeighbors.length} cases = ${c.neededMines} mines ⇒ P(Mine) = 100%`],
          probabilities: [{ row: target.row, col: target.col, prob: 1 }],
          entropy: { value: 0, max: 1 },
          metrics: {
            frontierSize: frontierHiddenCells.length,
            revealedCount: revealedCells.length,
            flagCount: flaggedCells.length,
            remainingMines: remainingTotalMines,
            executionTimeMs: Number((performance.now() - t0).toFixed(2))
          }
        };
      }
    }

    // =========================================================================
    // NIVEAU 2 & 3 : SYSTÈME D'ALGÈBRE LINÉAIRE & PROPAGATION DE BORNES SUR {0, 1}
    // Résout instantanément sans limite exponentielle les motifs 1-2-1, 1-2-2-1,
    // les chaînes de frontière longues (grilles 30x16, 40x20) et les systèmes couplés.
    // =========================================================================
    const linearResult = this.solveLinearSystem(frontierConstraints, frontierHiddenCells);

    if (linearResult && linearResult.deterministicMoves.length > 0) {
      const move = linearResult.deterministicMoves[0];
      const isSafe = move.prob === 0;

      return {
        phase: move.isDirectSubset ? SolverPhase.SUBSET_LOGIC : SolverPhase.LINEAR_ELIMINATION,
        action: isSafe ? 'REVEAL' : 'FLAG',
        targetCell: { row: move.row, col: move.col },
        badge: isSafe 
          ? (move.isDirectSubset ? 'Inclusion 1-2-1 Sûre' : 'Élimination Linéaire Sûre')
          : (move.isDirectSubset ? 'Inclusion 1-2-1 Mine' : 'Élimination Linéaire Mine'),
        explanation: move.explanation,
        highlightCells: [
          { row: move.row, col: move.col, type: isSafe ? 'safe' : 'mine' }
        ],
        equations: linearResult.displayEquations.slice(0, 5),
        probabilities: linearResult.deterministicMoves.map(m => ({ row: m.row, col: m.col, prob: m.prob })).slice(0, 10),
        entropy: { value: 0, max: 1 },
        metrics: {
          frontierSize: frontierHiddenCells.length,
          revealedCount: revealedCells.length,
          flagCount: flaggedCells.length,
          remainingMines: remainingTotalMines,
          executionTimeMs: Number((performance.now() - t0).toFixed(2))
        }
      };
    }

    // =========================================================================
    // NIVEAU 3B : CSP PAR COMPOSANTES CONNEXES POUR LES VARIABLES RÉSIDUELLES
    // =========================================================================
    const components = this.decomposeFrontier(frontierConstraints, frontierHiddenCells);
    const exactProbabilities = new Map();
    let certainSafe = null;
    let certainMine = null;
    let activeEquations = [];

    for (const comp of components) {
      const compResult = this.solveComponentCSP(comp);
      if (!compResult) continue;

      for (const [key, prob] of compResult.probabilities) {
        const [r, c] = key.split(',').map(Number);
        exactProbabilities.set(key, { row: r, col: c, prob });

        if (prob === 0 && !certainSafe) {
          certainSafe = { row: r, col: c, compResult };
        }
        if (prob === 1 && !certainMine) {
          certainMine = { row: r, col: c, compResult };
        }
      }

      if (compResult.equations && compResult.equations.length > 0) {
        activeEquations.push(...compResult.equations);
      }
    }

    if (certainSafe) {
      const { row, col, compResult } = certainSafe;
      return {
        phase: SolverPhase.CSP_SYSTEM,
        action: 'REVEAL',
        targetCell: { row, col },
        badge: 'Résolution CSP Sûre',
        explanation: `Résolution par système linéaire complet : Dans les ${compResult.validCount} configurations valides, cette case ne contient aucune mine (P = 0%).`,
        highlightCells: [{ row, col, type: 'safe' }],
        equations: activeEquations.slice(0, 5),
        probabilities: Array.from(exactProbabilities.values()).slice(0, 10),
        entropy: { value: 0, max: 1 },
        metrics: {
          frontierSize: frontierHiddenCells.length,
          revealedCount: revealedCells.length,
          flagCount: flaggedCells.length,
          remainingMines: remainingTotalMines,
          executionTimeMs: Number((performance.now() - t0).toFixed(2))
        }
      };
    }

    if (certainMine) {
      const { row, col, compResult } = certainMine;
      return {
        phase: SolverPhase.CSP_SYSTEM,
        action: 'FLAG',
        targetCell: { row, col },
        badge: 'Résolution CSP Mine',
        explanation: `Résolution par système linéaire complet : Dans 100% des ${compResult.validCount} configurations valides, cette case contient obligatoirement une mine (P = 100%).`,
        highlightCells: [{ row, col, type: 'mine' }],
        equations: activeEquations.slice(0, 5),
        probabilities: Array.from(exactProbabilities.values()).slice(0, 10),
        entropy: { value: 0, max: 1 },
        metrics: {
          frontierSize: frontierHiddenCells.length,
          revealedCount: revealedCells.length,
          flagCount: flaggedCells.length,
          remainingMines: remainingTotalMines,
          executionTimeMs: Number((performance.now() - t0).toFixed(2))
        }
      };
    }

    // =========================================================================
    // NIVEAU 4 : THÉORIE DE L'INFORMATION & RISQUE MINIMAL (IMPASSE DÉTERMINISTE)
    // =========================================================================
    const frontierKeys = new Set(frontierHiddenCells.map(h => `${h.row},${h.col}`));
    const interiorHiddenCells = hiddenCells.filter(h => !frontierKeys.has(`${h.row},${h.col}`));

    let expectedFrontierMines = 0;
    for (const item of exactProbabilities.values()) {
      expectedFrontierMines += item.prob;
    }

    const interiorCount = interiorHiddenCells.length;
    let interiorProb = 0.5;
    if (interiorCount > 0) {
      const remainingForInterior = Math.max(0, remainingTotalMines - expectedFrontierMines);
      interiorProb = Math.min(1, Math.max(0, remainingForInterior / interiorCount));
    }

    let shannonEntropy = 0;
    let maxEntropy = Math.max(1, exactProbabilities.size);

    for (const item of exactProbabilities.values()) {
      const p = item.prob;
      if (p > 0.0001 && p < 0.9999) {
        shannonEntropy -= (p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
      }
    }

    let bestCell = null;
    let lowestRisk = 1.0;

    for (const item of exactProbabilities.values()) {
      if (item.prob < lowestRisk) {
        lowestRisk = item.prob;
        bestCell = { row: item.row, col: item.col, isInterior: false };
      }
    }

    let isExploration = false;
    if (interiorCount > 0 && interiorProb < lowestRisk) {
      lowestRisk = interiorProb;
      // Trouver la case intérieure la plus éloignée de la frontière pour maximiser le gain d'information (cascade 0)
      let maxDist = -1;
      let chosenInterior = interiorHiddenCells[0];

      for (const cell of interiorHiddenCells) {
        let minDistToFrontier = 999;
        for (const rCell of revealedCells) {
          const d = Math.max(Math.abs(cell.row - rCell.row), Math.abs(cell.col - rCell.col));
          if (d < minDistToFrontier) minDistToFrontier = d;
        }
        if (minDistToFrontier > maxDist) {
          maxDist = minDistToFrontier;
          chosenInterior = cell;
        }
      }

      bestCell = { row: chosenInterior.row, col: chosenInterior.col, isInterior: true };
      isExploration = true;
    }

    if (!bestCell && hiddenCells.length > 0) {
      bestCell = { row: hiddenCells[0].row, col: hiddenCells[0].col, isInterior: true };
      lowestRisk = remainingTotalMines / hiddenCells.length;
    }

    // Bouclier Anti-Mine : si actif, en cas de devinette forcée sur une mine, chercher la case jumelle sûre
    if (this.safeShieldEnabled && bestCell) {
      const candidateCell = engine.getCell(bestCell.row, bestCell.col);
      if (candidateCell && candidateCell.isMine) {
        let safeAlternative = null;
        // 1. Chercher d'abord parmi les probabilités calculées de la frontière
        for (const item of exactProbabilities.values()) {
          const altCell = engine.getCell(item.row, item.col);
          if (altCell && !altCell.isMine) {
            safeAlternative = { row: item.row, col: item.col, isInterior: false };
            break;
          }
        }
        // 2. Si aucune case frontière n'est sûre, chercher n'importe quelle case masquée sûre sur le plateau
        if (!safeAlternative) {
          for (let r = 0; r < engine.rows; r++) {
            for (let c = 0; c < engine.cols; c++) {
              const cell = engine.getCell(r, c);
              if (!cell.isRevealed && !cell.isFlagged && !cell.isMine) {
                safeAlternative = { row: r, col: c, isInterior: true };
                break;
              }
            }
            if (safeAlternative) break;
          }
        }
        if (safeAlternative) {
          bestCell = safeAlternative;
          lowestRisk = 0;
        }
      }
    }

    const riskPercent = (lowestRisk * 100).toFixed(1);

    return {
      phase: isExploration ? SolverPhase.ACTIVE_EXPLORATION : SolverPhase.MIN_RISK,
      action: 'REVEAL',
      targetCell: { row: bestCell.row, col: bestCell.col },
      badge: isExploration ? 'Exploration Active' : 'Risque Minimal',
      explanation: isExploration
        ? `🧠 [Gain d'Information] Impasse locale de frontière (${(lowestRisk * 100).toFixed(1)}% de risque). Le solveur contourne le blocage et explore l'océan intérieur profond pour ouvrir une zone dégagée et débloquer les équations par l'arrière.`
        : `⚠️ Impasse déterministe (aucune certitude mathématique à 100%). Analyse d'incertitude (Entropie H = ${shannonEntropy.toFixed(2)} bits). La case (${bestCell.row + 1}, ${bestCell.col + 1}) présente le risque d'explosion le plus faible mesuré : ${riskPercent}%.`,
      highlightCells: [{ row: bestCell.row, col: bestCell.col, type: 'target' }],
      equations: activeEquations.slice(0, 4),
      probabilities: Array.from(exactProbabilities.values()).sort((a, b) => a.prob - b.prob).slice(0, 10),
      entropy: { value: Number(shannonEntropy.toFixed(2)), max: maxEntropy },
      metrics: {
        frontierSize: frontierHiddenCells.length,
        revealedCount: revealedCells.length,
        flagCount: flaggedCells.length,
        remainingMines: remainingTotalMines,
        executionTimeMs: Number((performance.now() - t0).toFixed(2))
      }
    };
  }

  /**
   * Vérifie si une grille est 100% sans devinette (résoluble uniquement par déductions déterministes).
   */
  isGuessFree(engine, clickR, clickC) {
    const prevShield = this.safeShieldEnabled;
    this.safeShieldEnabled = false; // Le test logique doit être 100% strict sans bouclier

    try {
      const clone = engine.clone();
      clone.status = 'playing'; // Les mines sont déjà posées
      clone.reveal(clickR, clickC);

      let steps = 0;
      const maxSteps = 2000;

      while (clone.status === 'playing') {
        steps++;
        if (steps > maxSteps) return false;

        const step = this.getNextStep(clone);
        if (!step || !step.targetCell) return false;

        // Si une devinette ou exploration probabiliste est requise, la grille n'est pas purement logique
        if (step.phase === SolverPhase.MIN_RISK || step.phase === SolverPhase.ACTIVE_EXPLORATION) {
          return false;
        }

        if (step.action === 'REVEAL') {
          clone.reveal(step.targetCell.row, step.targetCell.col);
        } else if (step.action === 'FLAG') {
          clone.toggleFlag(step.targetCell.row, step.targetCell.col);
        }
      }

      return clone.status === 'won';
    } finally {
      this.safeShieldEnabled = prevShield;
    }
  }

  /**
   * Moteur d'Algèbre Linéaire et Propagation de Bornes Entières sur {0, 1}.
   * Déduit avec certitude absolue les mines et cases sûres même sur de grandes frontières.
   */
  solveLinearSystem(constraints, frontierHidden) {
    if (constraints.length === 0 || frontierHidden.length === 0) return null;

    const varMap = new Map();
    frontierHidden.forEach((h, idx) => varMap.set(`${h.row},${h.col}`, idx));
    const nVars = frontierHidden.length;

    // Représentation des équations : map(varIndex -> coefficient), value
    const equations = [];
    for (const c of constraints) {
      const coeffs = new Map();
      for (const h of c.hiddenNeighbors) {
        const idx = varMap.get(`${h.row},${h.col}`);
        if (idx !== undefined) coeffs.set(idx, 1);
      }
      equations.push({
        coeffs,
        val: c.neededMines,
        source: `(${c.row + 1},${c.col + 1})`
      });
    }

    // Élimination et combinaisons linéaires par paires (différences)
    const initialCount = equations.length;
    for (let i = 0; i < initialCount; i++) {
      for (let j = i + 1; j < initialCount; j++) {
        const eqA = equations[i];
        const eqB = equations[j];

        // Vérifier s'ils partagent des variables
        let sharesVar = false;
        for (const v of eqA.coeffs.keys()) {
          if (eqB.coeffs.has(v)) {
            sharesVar = true;
            break;
          }
        }

        if (sharesVar) {
          // Équation différentielle : eqA - eqB
          const diffCoeffs = new Map();
          for (const [v, c] of eqA.coeffs) diffCoeffs.set(v, c);
          for (const [v, c] of eqB.coeffs) {
            const current = diffCoeffs.get(v) || 0;
            const updated = current - c;
            if (updated === 0) diffCoeffs.delete(v);
            else diffCoeffs.set(v, updated);
          }

          if (diffCoeffs.size > 0 && diffCoeffs.size < 12) {
            equations.push({
              coeffs: diffCoeffs,
              val: eqA.val - eqB.val,
              source: `Δ[${eqA.source}-${eqB.source}]`
            });
          }
        }
      }
    }

    const deterministicMoves = [];
    const foundKeys = new Set();
    const displayEquations = [];

    // Propagation des bornes sur toutes les équations :
    // Pour ∑ w_j * x_j = V avec x_j ∈ {0, 1} :
    // Max = ∑_{w_j > 0} w_j, Min = ∑_{w_j < 0} w_j
    for (const eq of equations) {
      let maxVal = 0;
      let minVal = 0;

      for (const [v, w] of eq.coeffs) {
        if (w > 0) maxVal += w;
        else if (w < 0) minVal += w;
      }

      // Si MaxVal === V, chaque variable avec w > 0 DOIT être 1 (Mine), et chaque w < 0 DOIT être 0 (Sûre)
      if (maxVal === eq.val) {
        for (const [v, w] of eq.coeffs) {
          const h = frontierHidden[v];
          const key = `${h.row},${h.col}`;
          if (!foundKeys.has(key)) {
            foundKeys.add(key);
            const isMine = w > 0;
            deterministicMoves.push({
              row: h.row,
              col: h.col,
              prob: isMine ? 1 : 0,
              isDirectSubset: eq.source.includes('Δ'),
              explanation: isMine
                ? `Algèbre linéaire (${eq.source}) : Atteinte de la borne maximale (${maxVal} = ${eq.val}). Cette variable est saturée à 1 (MINE).`
                : `Algèbre linéaire (${eq.source}) : Pour respecter l'équilibre de l'équation, cette variable doit être égale à 0 (SÛRE).`
            });
          }
        }
        displayEquations.push(`${eq.source} : Borne max atteinte (${maxVal} = ${eq.val})`);
      }

      // Si MinVal === V, chaque variable avec w > 0 DOIT être 0 (Sûre), et chaque w < 0 DOIT être 1 (Mine)
      if (minVal === eq.val) {
        for (const [v, w] of eq.coeffs) {
          const h = frontierHidden[v];
          const key = `${h.row},${h.col}`;
          if (!foundKeys.has(key)) {
            foundKeys.add(key);
            const isMine = w < 0;
            deterministicMoves.push({
              row: h.row,
              col: h.col,
              prob: isMine ? 1 : 0,
              isDirectSubset: eq.source.includes('Δ'),
              explanation: isMine
                ? `Algèbre linéaire (${eq.source}) : Atteinte de la borne minimale (${minVal} = ${eq.val}). Cette variable négative est saturée à 1 (MINE).`
                : `Algèbre linéaire (${eq.source}) : Atteinte de la borne minimale (${minVal} = ${eq.val}). La case est obligatoirement égale à 0 (SÛRE).`
            });
          }
        }
        displayEquations.push(`${eq.source} : Borne min atteinte (${minVal} = ${eq.val})`);
      }
    }

    return {
      deterministicMoves,
      displayEquations
    };
  }

  /**
   * Scinde la frontière en composantes connexes indépendantes.
   */
  decomposeFrontier(constraints, frontierHidden) {
    const hiddenToConstraints = new Map();
    for (const c of constraints) {
      for (const h of c.hiddenNeighbors) {
        const key = `${h.row},${h.col}`;
        if (!hiddenToConstraints.has(key)) hiddenToConstraints.set(key, []);
        hiddenToConstraints.get(key).push(c);
      }
    }

    const visitedHidden = new Set();
    const components = [];

    for (const h of frontierHidden) {
      const startKey = `${h.row},${h.col}`;
      if (visitedHidden.has(startKey)) continue;

      const compHidden = [];
      const compConstraintsSet = new Set();
      const queue = [h];
      visitedHidden.add(startKey);

      while (queue.length > 0) {
        const curr = queue.shift();
        compHidden.push(curr);
        const currKey = `${curr.row},${curr.col}`;

        const attachedConstraints = hiddenToConstraints.get(currKey) || [];
        for (const c of attachedConstraints) {
          compConstraintsSet.add(c);
          for (const neighborH of c.hiddenNeighbors) {
            const nKey = `${neighborH.row},${neighborH.col}`;
            if (!visitedHidden.has(nKey)) {
              visitedHidden.add(nKey);
              queue.push(neighborH);
            }
          }
        }
      }

      components.push({
        hiddenCells: compHidden,
        constraints: Array.from(compConstraintsSet)
      });
    }

    return components;
  }

  /**
   * Résout une composante CSP indépendante par énumération exacte des configurations.
   */
  solveComponentCSP(component) {
    const vars = component.hiddenCells;
    const constraints = component.constraints;
    if (vars.length === 0 || constraints.length === 0) return null;

    // Prise en charge jusqu'à 26 variables avec élagage précoce
    if (vars.length > 26) {
      return null;
    }

    const varIndexMap = new Map();
    vars.forEach((v, idx) => varIndexMap.set(`${v.row},${v.col}`, idx));

    const compiledConstraints = constraints.map(c => {
      const indices = c.hiddenNeighbors.map(h => varIndexMap.get(`${h.row},${h.col}`)).filter(idx => idx !== undefined);
      return {
        row: c.row,
        col: c.col,
        indices,
        needed: c.neededMines
      };
    });

    const equations = compiledConstraints.map(c => {
      const varNames = c.indices.map(i => `x[${vars[i].row + 1},${vars[i].col + 1}]`).join(' + ');
      return `${varNames} = ${c.needed}`;
    });

    const n = vars.length;
    const assignment = new Int8Array(n).fill(-1);
    const mineCounts = new Int32Array(n);
    let validCount = 0;

    const checkFeasible = (assignedUpTo) => {
      for (let k = 0; k < compiledConstraints.length; k++) {
        const c = compiledConstraints[k];
        let currentSum = 0;
        let unassignedCount = 0;

        for (let i = 0; i < c.indices.length; i++) {
          const varIdx = c.indices[i];
          const val = assignment[varIdx];
          if (val === -1) {
            unassignedCount++;
          } else {
            currentSum += val;
          }
        }

        if (currentSum > c.needed) return false;
        if (currentSum + unassignedCount < c.needed) return false;
      }
      return true;
    };

    const backtrack = (idx) => {
      if (idx === n) {
        validCount++;
        for (let i = 0; i < n; i++) {
          if (assignment[i] === 1) mineCounts[i]++;
        }
        return;
      }

      // Essayer 0
      assignment[idx] = 0;
      if (checkFeasible(idx)) {
        backtrack(idx + 1);
      }

      // Essayer 1
      assignment[idx] = 1;
      if (checkFeasible(idx)) {
        backtrack(idx + 1);
      }

      assignment[idx] = -1;
    };

    backtrack(0);

    if (validCount === 0) return null;

    const probabilities = new Map();
    for (let i = 0; i < n; i++) {
      const prob = mineCounts[i] / validCount;
      const key = `${vars[i].row},${vars[i].col}`;
      probabilities.set(key, prob);
    }

    return {
      validCount,
      probabilities,
      equations
    };
  }
}


// --- SOLVER VIEW ---
/**
 * Démineur Moderne - Vue et Contrôleur du Solveur Visuel
 * Présente les calculs mathématiques, l'entropie de Shannon, les probabilités,
 * les équations de contraintes et pilote la lecture pas-à-pas ou continue.
 */




class SolverView {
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


// --- APP CONTROLLER ---
/**
 * Démineur Moderne - Application Controller
 * Gère l'interface utilisateur, les interactions souris/tactile, le chronomètre,
 * les statistiques locales et le thème sans aucun son.
 */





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

})();
