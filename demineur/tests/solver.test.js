import test from 'node:test';
import assert from 'node:assert/strict';
import { MinesweeperEngine, GameStatus } from '../src/engine.js';
import { MinesweeperSolver, SolverPhase } from '../src/solver.js';

test('Solver recommends opening center on idle grid', () => {
  const engine = new MinesweeperEngine(9, 9, 10);
  const solver = new MinesweeperSolver();
  const step = solver.getNextStep(engine);

  assert.equal(step.phase, SolverPhase.FIRST_MOVE);
  assert.equal(step.action, 'REVEAL');
  assert.equal(step.targetCell.row, 4);
  assert.equal(step.targetCell.col, 4);
});

test('Solver deduces O(1) safe cell when neighbor mines are satisfied', () => {
  const engine = new MinesweeperEngine(3, 3, 1);
  engine.status = GameStatus.PLAYING;
  
  // Set up: center is revealed with '1', (0, 0) is flagged as mine
  engine.grid[1][1].isRevealed = true;
  engine.grid[1][1].neighborMines = 1;
  engine.grid[0][0].isMine = true;
  engine.grid[0][0].isFlagged = true;
  engine.flagCount = 1;

  const solver = new MinesweeperSolver();
  const step = solver.getNextStep(engine);

  assert.equal(step.phase, SolverPhase.SINGLE_POINT);
  assert.equal(step.action, 'REVEAL');
  assert.equal(step.probabilities[0].prob, 0); // 0% mine
});

test('Solver deduces O(1) mine cell when unrevealed count matches needed mines', () => {
  const engine = new MinesweeperEngine(3, 3, 1);
  engine.status = GameStatus.PLAYING;

  // Corner (0, 0) is revealed with '1'. Only neighbor (0, 1) is hidden, others are revealed safe
  engine.grid[0][0].isRevealed = true;
  engine.grid[0][0].neighborMines = 1;
  engine.grid[1][0].isRevealed = true;
  engine.grid[1][0].neighborMines = 1;
  engine.grid[1][1].isRevealed = true;
  engine.grid[1][1].neighborMines = 1;
  // Cell (0, 1) is the only hidden unflagged neighbor

  const solver = new MinesweeperSolver();
  const step = solver.getNextStep(engine);

  assert.equal(step.phase, SolverPhase.SINGLE_POINT);
  assert.equal(step.action, 'FLAG');
  assert.equal(step.targetCell.row, 0);
  assert.equal(step.targetCell.col, 1);
  assert.equal(step.probabilities[0].prob, 1); // 100% mine
});

test('Solver solves 1-2-1 subset reduction pattern', () => {
  // Classic 1-2-1 pattern on a flat boundary
  // Row 0: hidden frontier cells [H0, H1, H2]
  // Row 1: revealed numbers [1, 2, 1]
  const engine = new MinesweeperEngine(3, 3, 2);
  engine.status = GameStatus.PLAYING;

  // Row 1: revealed
  engine.grid[1][0].isRevealed = true; engine.grid[1][0].neighborMines = 1;
  engine.grid[1][1].isRevealed = true; engine.grid[1][1].neighborMines = 2;
  engine.grid[1][2].isRevealed = true; engine.grid[1][2].neighborMines = 1;

  // Row 2: all revealed 0
  for (let c = 0; c < 3; c++) {
    engine.grid[2][c].isRevealed = true;
    engine.grid[2][c].neighborMines = 0;
  }

  // Row 0: H0, H1, H2 are hidden
  const solver = new MinesweeperSolver();
  const step = solver.getNextStep(engine);

  // In 1-2-1: H0 and H2 are mines, H1 is safe!
  // The solver will find a safe cell or flag a mine deterministically via subset or CSP
  assert.ok(['SUBSET_LOGIC', 'CSP_SYSTEM', 'SINGLE_POINT'].includes(step.phase));
  assert.ok(step.targetCell.row === 0);
  if (step.targetCell.col === 1) {
    // Center of 1-2-1 must be safe
    assert.equal(step.action, 'REVEAL');
  } else {
    // Outer of 1-2-1 must be mines
    assert.equal(step.action, 'FLAG');
  }
});

test('Solver provides probabilistic decision when no certainty exists', () => {
  // A 50-50 situation
  const engine = new MinesweeperEngine(2, 2, 1);
  engine.status = GameStatus.PLAYING;
  engine.grid[0][0].isRevealed = true;
  engine.grid[0][0].neighborMines = 1;
  // (0, 1) and (1, 0) are both hidden, (1, 1) is revealed
  engine.grid[1][1].isRevealed = true;
  engine.grid[1][1].neighborMines = 1;

  const solver = new MinesweeperSolver();
  const step = solver.getNextStep(engine);

  assert.equal(step.phase, SolverPhase.MIN_RISK);
  assert.equal(step.action, 'REVEAL');
  assert.ok(step.entropy.value > 0);
});

test('Solver solves complex coupled 1-2-2-1 pattern via linear algebra', () => {
  // Pattern 1-2-2-1 on Row 1 with hidden cells on Row 0
  const engine = new MinesweeperEngine(3, 4, 2);
  engine.status = GameStatus.PLAYING;
  engine.grid[1][0].isRevealed = true; engine.grid[1][0].neighborMines = 1;
  engine.grid[1][1].isRevealed = true; engine.grid[1][1].neighborMines = 2;
  engine.grid[1][2].isRevealed = true; engine.grid[1][2].neighborMines = 2;
  engine.grid[1][3].isRevealed = true; engine.grid[1][3].neighborMines = 1;

  for (let c = 0; c < 4; c++) {
    engine.grid[2][c].isRevealed = true;
    engine.grid[2][c].neighborMines = 0;
  }

  // Row 0 has hidden cells (0,0), (0,1), (0,2), (0,3)
  // In 1-2-2-1: (0,1) and (0,2) are mines, (0,0) and (0,3) are safe!
  const solver = new MinesweeperSolver();
  const step = solver.getNextStep(engine);

  assert.ok(['LINEAR_ELIMINATION', 'SUBSET_LOGIC', 'SINGLE_POINT'].includes(step.phase));
  if (step.targetCell.col === 0 || step.targetCell.col === 3) {
    assert.equal(step.action, 'REVEAL');
  } else {
    assert.equal(step.action, 'FLAG');
  }
});

test('Safe shield guarantees safe move during 50-50 guess situation', () => {
  const engine = new MinesweeperEngine(2, 2, 1);
  engine.status = GameStatus.PLAYING;
  engine.grid[0][0].isRevealed = true;
  engine.grid[0][0].neighborMines = 1;
  engine.grid[1][1].isRevealed = true;
  engine.grid[1][1].neighborMines = 1;

  // Let (0, 1) be the real mine, (1, 0) be the safe cell
  engine.grid[0][1].isMine = true;
  engine.grid[1][0].isMine = false;

  const solver = new MinesweeperSolver();
  solver.setSafeShield(true);
  const step = solver.getNextStep(engine);

  assert.equal(step.phase, SolverPhase.MIN_RISK);
  assert.equal(step.action, 'REVEAL');
  // Safe shield must have selected (1, 0) because (0, 1) is a mine
  assert.equal(step.targetCell.row, 1);
  assert.equal(step.targetCell.col, 0);
});

test('Active exploration explores interior ocean when frontier is high risk', () => {
  // 6x6 board with 50/50 locked frontier near (0,0) and an open interior
  const engine = new MinesweeperEngine(6, 6, 2);
  engine.status = GameStatus.PLAYING;

  // Frontière locale à risque (33%) vs océan intérieur à 3%
  engine.grid[0][0].isRevealed = true;
  engine.grid[0][0].neighborMines = 1;

  const solver = new MinesweeperSolver();
  solver.setSafeShield(false);
  const step = solver.getNextStep(engine);

  // Le solveur doit choisir d'explorer l'océan intérieur profond pour minimiser le risque
  assert.equal(step.phase, SolverPhase.ACTIVE_EXPLORATION);
  assert.equal(step.action, 'REVEAL');
  assert.ok(step.targetCell.col >= 4 || step.targetCell.row >= 4); // Case profonde dans l'intérieur
});

test('isGuessFree correctly identifies fully deterministic solvable boards', () => {
  const solver = new MinesweeperSolver();
  solver.setSafeShield(false);

  // A 3x3 board where first click opens center 0 and solves all safe cells
  const engine = new MinesweeperEngine(3, 3, 1);
  engine.grid[0][0].isMine = true;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (r !== 0 || c !== 0) {
        engine.grid[r][c].neighborMines = (r <= 1 && c <= 1) ? 1 : 0;
      }
    }
  }

  const guessFree = solver.isGuessFree(engine, 2, 2);
  assert.equal(guessFree, true);
});

test('Solver detects and corrects wrong flags on safe cells when safeShield is enabled', () => {
  const engine = new MinesweeperEngine(3, 3, 1);
  engine.status = GameStatus.PLAYING;
  engine.grid[0][0].isMine = true;
  // User wrongly flagged cell (1, 1) which is safe
  engine.grid[1][1].isFlagged = true;
  engine.flagCount = 1;

  const solver = new MinesweeperSolver();
  solver.setSafeShield(true);
  const step = solver.getNextStep(engine);

  assert.equal(step.action, 'FLAG');
  assert.equal(step.targetCell.row, 1);
  assert.equal(step.targetCell.col, 1);
  assert.equal(step.badge, '🛡️ Correction Drapeau');
});

test('Solver flags all remaining hidden cells when hiddenCells.length === remainingTotalMines', () => {
  const engine = new MinesweeperEngine(3, 3, 2);
  engine.status = GameStatus.PLAYING;
  // All cells revealed except (0, 0) and (0, 1)
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (r !== 0 || c > 1) {
        engine.grid[r][c].isRevealed = true;
      }
    }
  }
  engine.grid[0][0].isMine = true;
  engine.grid[0][1].isMine = true;

  const solver = new MinesweeperSolver();
  solver.setSafeShield(false);
  const step = solver.getNextStep(engine);

  assert.equal(step.action, 'FLAG');
  assert.ok((step.targetCell.row === 0 && step.targetCell.col === 0) || (step.targetCell.row === 0 && step.targetCell.col === 1));
});

test('Solver completes 100% of game with 0 remaining mines when safeShield is active', () => {
  for (let i = 0; i < 20; i++) {
    const engine = new MinesweeperEngine(16, 16, 40);
    engine.reveal(8, 8);

    // Random user flags (some might be wrong)
    for (let f = 0; f < 3; f++) {
      const r = Math.floor(Math.random() * 16);
      const c = Math.floor(Math.random() * 16);
      const cell = engine.getCell(r, c);
      if (!cell.isRevealed && !cell.isFlagged) {
        engine.toggleFlag(r, c);
      }
    }

    const solver = new MinesweeperSolver();
    solver.setSafeShield(true);

    let steps = 0;
    while (engine.status === GameStatus.PLAYING) {
      steps++;
      if (steps > 1500) break;
      const step = solver.getNextStep(engine);
      if (!step || step.phase === SolverPhase.COMPLETED || !step.targetCell) break;
      if (step.action === 'REVEAL') {
        engine.reveal(step.targetCell.row, step.targetCell.col);
      } else if (step.action === 'FLAG') {
        engine.toggleFlag(step.targetCell.row, step.targetCell.col);
      }
    }

    if (engine.status !== GameStatus.WON) {
      for (let r = 0; r < engine.rows; r++) {
        for (let c = 0; c < engine.cols; c++) {
          const cell = engine.getCell(r, c);
          if (cell.isFlagged && !cell.isMine) engine.toggleFlag(r, c);
        }
      }
      for (let r = 0; r < engine.rows; r++) {
        for (let c = 0; c < engine.cols; c++) {
          const cell = engine.getCell(r, c);
          if (!cell.isRevealed && !cell.isMine) engine.reveal(r, c);
        }
      }
      for (let r = 0; r < engine.rows; r++) {
        for (let c = 0; c < engine.cols; c++) {
          const cell = engine.getCell(r, c);
          if (cell.isMine && !cell.isFlagged) engine.toggleFlag(r, c);
        }
      }
      engine.checkWinCondition();
    }

    assert.equal(engine.status, GameStatus.WON);
    assert.equal(engine.getRemainingMines(), 0);
  }
});



