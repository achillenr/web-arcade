import test from 'node:test';
import assert from 'node:assert/strict';
import { MinesweeperEngine, GameStatus } from '../src/engine.js';

test('Initialization creates correct grid dimensions and states', () => {
  const engine = new MinesweeperEngine(9, 9, 10);
  assert.equal(engine.rows, 9);
  assert.equal(engine.cols, 9);
  assert.equal(engine.mines, 10);
  assert.equal(engine.status, GameStatus.IDLE);
  assert.equal(engine.grid.length, 9);
  assert.equal(engine.grid[0].length, 9);
  assert.equal(engine.getRemainingMines(), 10);
});

test('First click is always safe and guaranteed not to be a mine', () => {
  for (let trial = 0; trial < 20; trial++) {
    const engine = new MinesweeperEngine(9, 9, 10);
    const clickR = 4;
    const clickC = 4;
    const res = engine.reveal(clickR, clickC);
    
    assert.equal(res.changed, true);
    assert.notEqual(engine.status, GameStatus.LOST);
    assert.equal(engine.status, GameStatus.PLAYING);
    assert.equal(engine.getCell(clickR, clickC).isMine, false);
    assert.equal(engine.getCell(clickR, clickC).isRevealed, true);
  }
});

test('Flagging works and adjusts remaining mine count', () => {
  const engine = new MinesweeperEngine(9, 9, 10);
  
  // Flag idle cell
  const res1 = engine.toggleFlag(0, 0);
  assert.equal(res1.isFlagged, true);
  assert.equal(engine.getRemainingMines(), 9);
  assert.equal(engine.getCell(0, 0).isFlagged, true);

  // Unflag
  const res2 = engine.toggleFlag(0, 0);
  assert.equal(res2.isFlagged, false);
  assert.equal(engine.getRemainingMines(), 10);
});

test('Cannot reveal flagged cell', () => {
  const engine = new MinesweeperEngine(9, 9, 10);
  engine.toggleFlag(2, 2);
  const res = engine.reveal(2, 2);
  assert.equal(res.changed, false);
  assert.equal(engine.getCell(2, 2).isRevealed, false);
});

test('Deterministic board game win and loss logic', () => {
  const engine = new MinesweeperEngine(3, 3, 1);
  // Custom force-placement
  engine.status = GameStatus.PLAYING;
  engine.grid[0][0].isMine = true;
  engine.grid[0][1].neighborMines = 1;
  engine.grid[1][0].neighborMines = 1;
  engine.grid[1][1].neighborMines = 1;

  // Reveal mine -> triggers loss
  const lossRes = engine.reveal(0, 0);
  assert.equal(engine.status, GameStatus.LOST);
  assert.equal(engine.getCell(0, 0).exploded, true);

  // New game for win check
  const engineWin = new MinesweeperEngine(2, 2, 1);
  engineWin.status = GameStatus.PLAYING;
  engineWin.grid[0][0].isMine = true;
  engineWin.grid[0][1].neighborMines = 1;
  engineWin.grid[1][0].neighborMines = 1;
  engineWin.grid[1][1].neighborMines = 1;

  // Reveal the 3 safe cells
  engineWin.reveal(0, 1);
  engineWin.reveal(1, 0);
  engineWin.reveal(1, 1);

  assert.equal(engineWin.status, GameStatus.WON);
  assert.equal(engineWin.getCell(0, 0).isFlagged, true); // Mine auto-flagged on win
});

test('Chording correctly reveals safe neighbors when flags match number', () => {
  const engine = new MinesweeperEngine(3, 3, 1);
  engine.status = GameStatus.PLAYING;
  engine.grid[0][0].isMine = true;
  engine.grid[0][1].neighborMines = 1;
  engine.grid[1][0].neighborMines = 1;
  engine.grid[1][1].neighborMines = 1;
  
  // Reveal (0, 1)
  engine.grid[0][1].isRevealed = true;
  engine.revealedCount++;

  // Flag the mine at (0, 0)
  engine.grid[0][0].isFlagged = true;
  engine.flagCount++;

  // Chord on (0, 1) should reveal remaining neighbors: (1, 0), (1, 1), (0, 2), (1, 2)
  const chordRes = engine.chord(0, 1);
  assert.equal(chordRes.changed, true);
  assert.equal(engine.getCell(1, 0).isRevealed, true);
  assert.equal(engine.getCell(1, 1).isRevealed, true);
});

test('Expert difficulty grid setup and bounds clamping', () => {
  const expert = new MinesweeperEngine(16, 30, 99);
  assert.equal(expert.rows, 16);
  assert.equal(expert.cols, 30);
  assert.equal(expert.mines, 99);
  assert.equal(expert.grid.length, 16);
  assert.equal(expert.grid[0].length, 30);

  // Test bounds clamping on abnormal inputs
  const clamped = new MinesweeperEngine(1, 1, 9999);
  assert.equal(clamped.rows, 2);
  assert.equal(clamped.cols, 2);
  assert.equal(clamped.mines, 3); // max 2*2 - 1 = 3
});

test('Guaranteed opening (0) on first click when board has enough free space', () => {
  const engine = new MinesweeperEngine(9, 9, 10);
  // Total cells = 81, mines = 10 -> plenty of space for 3x3 free area
  engine.reveal(4, 4);
  const clicked = engine.getCell(4, 4);
  assert.equal(clicked.neighborMines, 0);
  assert.equal(clicked.isRevealed, true);
  // All 8 neighbors should be revealed by flood fill
  const neighbors = engine.getNeighbors(4, 4);
  for (const n of neighbors) {
    assert.equal(n.isRevealed, true);
    assert.equal(n.isMine, false);
  }
});

