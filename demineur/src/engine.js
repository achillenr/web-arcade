/**
 * Démineur - Moteur de jeu pur (Game Engine)
 * Gère la logique de la grille, le placement sécurisé des mines,
 * la propagation en cascade (flood fill), le chording et les états du jeu.
 */

export const GameStatus = {
  IDLE: 'idle',
  PLAYING: 'playing',
  WON: 'won',
  LOST: 'lost'
};

export class MinesweeperEngine {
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
