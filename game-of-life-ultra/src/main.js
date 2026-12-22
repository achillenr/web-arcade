import { LifeEngine } from './core/life-engine.js';
import { Renderer2D } from './renderer/renderer-2d.js';
import { Renderer3D } from './renderer/renderer-3d.js';
import { GenerativeAudio } from './audio/generative-audio.js';
import { PuzzleManager } from './puzzle/puzzle-mode.js';
import { UIController } from './ui/ui-controller.js';
import { PATTERN_CATALOG } from './core/rle-catalog.js';

window.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize Engine (160x120 grid)
  const engine = new LifeEngine(160, 120);

  // 2. Initialize 2D Canvas Renderer
  const canvas = document.getElementById('life-canvas-2d');
  const renderer2d = new Renderer2D(canvas, engine);

  // 3. Initialize 3D Voxel Renderer
  const threeContainer = document.getElementById('three-container');
  const renderer3d = new Renderer3D(threeContainer, engine);

  // 4. Initialize Audio Engine
  const audio = new GenerativeAudio();

  // 5. Initialize Puzzle Mode
  const puzzle = new PuzzleManager(engine, renderer2d);

  // 6. Initialize UI & Event Controller
  const ui = new UIController({
    engine,
    renderer2d,
    renderer3d,
    audio,
    puzzle
  });

  // Seed default starting demo: Gosper Glider Gun at center
  const gosper = PATTERN_CATALOG.find(p => p.id === 'gosper_gun');
  if (gosper) {
    const startX = Math.floor(engine.width / 2 - 20);
    const startY = Math.floor(engine.height / 2 - 10);
    engine.stampPattern(gosper.matrix, startX, startY);
  }
  renderer2d.centerCamera();
  ui.updateHUD();

  // Start main loop
  ui.startLoop();
});
