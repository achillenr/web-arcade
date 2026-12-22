import { PATTERN_CATALOG, parseRLE, encodeRLE } from '../core/rle-catalog.js';
import { ImageImporter } from '../core/image-importer.js';
import { CanvasRecorder } from './recorder.js';
import { PatternHunter } from '../core/pattern-hunter.js';

export class UIController {
  constructor({ engine, renderer2d, renderer3d, audio, puzzle }) {
    this.engine = engine;
    this.renderer2d = renderer2d;
    this.renderer3d = renderer3d;
    this.audio = audio;
    this.puzzle = puzzle;

    // AI Pattern Hunter instance
    this.hunter = new PatternHunter();

    // Video recorder instance
    this.recorder = new CanvasRecorder();
    this.recordTimeout = null;

    // Simulation Loop state
    this.isRunning = false;
    this.targetTPS = 20;
    this.lastTickTime = 0;
    this.viewMode = '2d';

    // Tool state
    this.activeTool = 'draw'; // 'draw', 'erase', 'pan', 'stamp', 'wall', 'conveyor', 'mine', 'portal'
    this.conveyorDir = 2;     // 1=UP, 2=RIGHT, 3=DOWN, 4=LEFT
    this.portalStep = null;   // null | { x, y } (waiting for 2nd portal point)

    this.isMouseDown = false;
    this.isSpacePressed = false;
    this.lastMousePos = { x: 0, y: 0 };
    this.lastGridPos = { x: -1, y: -1 };

    // FPS
    this.fps = 60;
    this.frameCount = 0;
    this.lastFpsUpdate = performance.now();

    this.cacheDOMElements();
    this.bindEvents();
    this.populateCatalog();
    this.updateHUD();
  }

  cacheDOMElements() {
    this.dom = {
      // Playback
      playPauseBtn: document.getElementById('btn-play-pause'),
      playPauseIcon: document.getElementById('play-pause-icon'),
      stepBtn: document.getElementById('btn-step'),
      rewindBtn: document.getElementById('btn-rewind'),
      clearBtn: document.getElementById('btn-clear'),
      randomBtn: document.getElementById('btn-random'),
      speedSlider: document.getElementById('speed-slider'),
      speedDisplay: document.getElementById('speed-display'),

      // Rules & Themes & Grid Size
      ruleSelect: document.getElementById('rule-select'),
      currentRuleString: document.getElementById('current-rule-string'),
      themeSelect: document.getElementById('theme-select'),
      gridSizeSelect: document.getElementById('grid-size-select'),

      // Climate & Evolution
      tempSlider: document.getElementById('temp-slider'),
      tempDisplay: document.getElementById('temp-display'),
      toggleDayNightBtn: document.getElementById('toggle-daynight-btn'),
      dayNightIcon: document.getElementById('daynight-icon'),
      mutationSlider: document.getElementById('mutation-slider'),
      mutationDisplay: document.getElementById('mutation-display'),

      // Navigation & Views
      modeBadge: document.getElementById('mode-badge'),
      toggle3dBtn: document.getElementById('toggle-3d-btn'),
      togglePuzzleBtn: document.getElementById('toggle-puzzle-btn'),
      toggleAiHunterBtn: document.getElementById('toggle-ai-hunter-btn'),
      aiHunterCount: document.getElementById('ai-hunter-count'),
      aiPowerBtn: document.getElementById('ai-power-btn'),
      aiPowerIcon: document.getElementById('ai-power-icon'),
      toggleCatalogBtn: document.getElementById('toggle-catalog-btn'),
      closeCatalogBtn: document.getElementById('close-catalog-btn'),
      catalogDrawer: document.getElementById('catalog-drawer'),
      catalogList: document.getElementById('catalog-list'),
      catalogSearch: document.getElementById('catalog-search'),
      catalogTabs: document.querySelectorAll('.catalog-tabs .tab-btn'),

      // Audio
      audioToggleBtn: document.getElementById('audio-toggle-btn'),
      audioIcon: document.getElementById('audio-icon'),
      scaleSelect: document.getElementById('scale-select'),
      volumeSlider: document.getElementById('volume-slider'),

      // Tools
      toolDraw: document.getElementById('tool-draw'),
      toolErase: document.getElementById('tool-erase'),
      toolPan: document.getElementById('tool-pan'),
      toolWall: document.getElementById('tool-wall'),
      toolConveyor: document.getElementById('tool-conveyor'),
      toolMine: document.getElementById('tool-mine'),
      toolPortal: document.getElementById('tool-portal'),
      toolRadioactive: document.getElementById('tool-radioactive'),

      btnZoomIn: document.getElementById('btn-zoom-in'),
      btnZoomOut: document.getElementById('btn-zoom-out'),
      btnResetView: document.getElementById('btn-reset-view'),
      toggleHeatmapBtn: document.getElementById('toggle-heatmap-btn'),
      toggleWrapBtn: document.getElementById('toggle-wrap-btn'),

      // Stamp indicator
      stampIndicator: document.getElementById('stamp-indicator'),
      stampName: document.getElementById('stamp-name'),

      // Stats & Sparkline
      statGen: document.getElementById('stat-gen'),
      statPop: document.getElementById('stat-pop'),
      statStatus: document.getElementById('stat-status'),
      statFps: document.getElementById('stat-fps'),
      sparklineCanvas: document.getElementById('sparkline-canvas'),

      // Puzzle HUD
      puzzleHud: document.getElementById('puzzle-hud'),
      puzzleTitle: document.getElementById('puzzle-title'),
      puzzleDifficulty: document.getElementById('puzzle-difficulty'),
      puzzleDesc: document.getElementById('puzzle-desc'),
      puzzleCellsLeft: document.getElementById('puzzle-cells-left'),
      puzzleObjectiveStatus: document.getElementById('puzzle-objective-status'),
      puzzlePrevBtn: document.getElementById('puzzle-prev-btn'),
      puzzleNextBtn: document.getElementById('puzzle-next-btn'),
      puzzleResetBtn: document.getElementById('puzzle-reset-btn'),
      puzzleCreateBtn: document.getElementById('puzzle-create-btn'),

      // Import / Export & Media
      btnImportRLE: document.getElementById('btn-import-rle'),
      btnExportRLE: document.getElementById('btn-export-rle'),
      btnImportImg: document.getElementById('btn-import-img'),
      btnRecordVideo: document.getElementById('btn-record-video'),
      recordIcon: document.getElementById('record-icon'),
      recordText: document.getElementById('record-text'),

      // Modal
      modalContainer: document.getElementById('modal-container'),
      modalTitle: document.getElementById('modal-title'),
      modalBody: document.getElementById('modal-body'),
      modalFooter: document.getElementById('modal-footer'),
      modalCloseBtn: document.getElementById('modal-close-btn')
    };
  }

  bindEvents() {
    // Playback
    this.dom.playPauseBtn.addEventListener('click', () => this.togglePlayPause());
    this.dom.stepBtn.addEventListener('click', () => this.stepForward());
    this.dom.rewindBtn.addEventListener('click', () => this.stepBackward());
    this.dom.clearBtn.addEventListener('click', () => {
      this.engine.clear();
      this.updateHUD();
    });
    this.dom.randomBtn.addEventListener('click', () => {
      this.engine.randomize(0.18);
      this.updateHUD();
    });

    // Speed Slider
    this.dom.speedSlider.addEventListener('input', (e) => {
      this.targetTPS = parseInt(e.target.value, 10);
      this.dom.speedDisplay.textContent = this.targetTPS;
    });

    // Rule Selector
    this.dom.ruleSelect.addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === 'custom') {
        this.openCustomRuleModal();
      } else {
        this.engine.setRule(val);
        this.dom.currentRuleString.textContent = this.engine.ruleString;
      }
    });

    // Theme Selector
    this.dom.themeSelect.addEventListener('change', (e) => {
      this.renderer2d.setTheme(e.target.value);
    });

    // Grid Size Selector
    this.dom.gridSizeSelect.addEventListener('change', (e) => {
      this.handleGridSizeChange(e.target.value);
    });

    // Audio Scale Selector
    this.dom.scaleSelect.addEventListener('change', (e) => {
      this.audio.setScale(e.target.value);
    });

    // Climate & Evolution Controls
    this.dom.tempSlider.addEventListener('input', (e) => {
      const t = parseInt(e.target.value, 10);
      this.engine.setTemperature(t);
      this.dom.tempDisplay.textContent = `${t}°C`;
      this.updateHUD();
    });

    this.dom.mutationSlider.addEventListener('input', (e) => {
      const r = parseFloat(e.target.value);
      this.engine.setMutationRate(r);
      this.dom.mutationDisplay.textContent = `${Math.round(r * 100)}%`;
    });

    this.dom.toggleDayNightBtn.addEventListener('click', () => {
      this.engine.setDayNightCycle(!this.engine.dayNightCycle);
      this.dom.toggleDayNightBtn.classList.toggle('primary', this.engine.dayNightCycle);
      this.updateHUD();
    });

    // AI Pattern Hunter
    this.dom.toggleAiHunterBtn.addEventListener('click', () => this.openAiHunterModal());
    if (this.dom.aiPowerBtn) {
      this.dom.aiPowerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleAiHunter();
      });
    }

    this.hunter.onDiscovery = (pattern, count) => {
      this.dom.aiHunterCount.textContent = count;
    };

    this.hunter.onStatusChange = (isRunning) => {
      this.updateAiPowerState(isRunning);
    };

    this.hunter.start();
    this.updateAiPowerState(this.hunter.isRunning);

    // 2D / 3D Toggle
    this.dom.toggle3dBtn.addEventListener('click', () => this.toggle3DView());

    // Puzzle Toggle
    this.dom.togglePuzzleBtn.addEventListener('click', () => this.togglePuzzleMode());
    this.dom.puzzlePrevBtn.addEventListener('click', () => this.puzzle.prevLevel());
    this.dom.puzzleNextBtn.addEventListener('click', () => this.puzzle.nextLevel());
    this.dom.puzzleResetBtn.addEventListener('click', () => this.puzzle.resetCurrentLevel());
    this.dom.puzzleCreateBtn.addEventListener('click', () => this.openPuzzleBuilderModal());

    this.puzzle.onStateChange = (state) => this.handlePuzzleStateChange(state);

    // Audio controls
    this.dom.audioToggleBtn.addEventListener('click', () => {
      const isMuted = !this.audio.isMuted;
      this.audio.setMuted(isMuted);
      this.dom.audioIcon.textContent = isMuted ? '🔇' : '🔊';
      if (!isMuted) this.audio.init();
    });
    this.dom.volumeSlider.addEventListener('input', (e) => {
      this.audio.setVolume(parseFloat(e.target.value));
    });

    // Tools
    this.dom.toolDraw.addEventListener('click', () => this.setTool('draw'));
    this.dom.toolErase.addEventListener('click', () => this.setTool('erase'));
    this.dom.toolPan.addEventListener('click', () => this.setTool('pan'));

    // Special Gimmicks Tools
    this.dom.toolWall.addEventListener('click', () => this.setTool('wall'));
    this.dom.toolConveyor.addEventListener('click', () => {
      if (this.activeTool === 'conveyor') {
        this.conveyorDir = (this.conveyorDir % 4) + 1;
        const arrows = { 1: '⬆️', 2: '➡️', 3: '⬇️', 4: '⬅️' };
        this.dom.toolConveyor.querySelector('span').textContent = arrows[this.conveyorDir];
      } else {
        this.setTool('conveyor');
      }
    });
    this.dom.toolMine.addEventListener('click', () => this.setTool('mine'));
    this.dom.toolPortal.addEventListener('click', () => this.setTool('portal'));
    this.dom.toolRadioactive.addEventListener('click', () => this.setTool('radioactive'));

    // Camera Navigation
    this.dom.btnZoomIn.addEventListener('click', () => {
      this.renderer2d.zoomAt(this.renderer2d.displayWidth / 2, this.renderer2d.displayHeight / 2, 1.25);
    });
    this.dom.btnZoomOut.addEventListener('click', () => {
      this.renderer2d.zoomAt(this.renderer2d.displayWidth / 2, this.renderer2d.displayHeight / 2, 0.8);
    });
    this.dom.btnResetView.addEventListener('click', () => {
      this.renderer2d.centerCamera();
    });

    this.dom.toggleHeatmapBtn.addEventListener('click', () => {
      this.renderer2d.showHeatmap = !this.renderer2d.showHeatmap;
      this.dom.toggleHeatmapBtn.classList.toggle('active', this.renderer2d.showHeatmap);
    });

    this.dom.toggleWrapBtn.addEventListener('click', () => {
      this.engine.wrap = !this.engine.wrap;
      this.dom.toggleWrapBtn.classList.toggle('active', this.engine.wrap);
    });

    // Catalog drawer
    this.dom.toggleCatalogBtn.addEventListener('click', () => {
      this.dom.catalogDrawer.classList.toggle('open');
    });
    this.dom.closeCatalogBtn.addEventListener('click', () => {
      this.dom.catalogDrawer.classList.remove('open');
    });
    this.dom.catalogSearch.addEventListener('input', (e) => {
      this.filterCatalog(e.target.value);
    });
    this.dom.catalogTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.dom.catalogTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.filterCatalog(this.dom.catalogSearch.value, tab.dataset.tab);
      });
    });

    // Import / Export & Media
    this.dom.btnImportRLE.addEventListener('click', () => this.openImportModal());
    this.dom.btnExportRLE.addEventListener('click', () => this.openExportModal());
    this.dom.btnImportImg.addEventListener('click', () => this.openImageImportModal());
    this.dom.btnRecordVideo.addEventListener('click', () => this.toggleRecording());
    this.dom.modalCloseBtn.addEventListener('click', () => this.closeModal());

    this.bindCanvasInteraction();
    this.bindKeyboardShortcuts();

    // Engine notification hook
    this.engine.onStep(({ births, explosions }) => {
      if (this.isRunning) {
        this.audio.processBirths(births, this.engine.width, this.engine.height, explosions);
      }

      // Particle sparks
      if (births.length > 0) {
        this.renderer2d.spawnBirthSparks(births);
      }
      for (const ex of explosions) {
        this.renderer2d.spawnExplosion(ex.x, ex.y);
      }

      if (this.puzzle.isPuzzleMode) {
        this.puzzle.checkVictory();
      }
      this.updateHUD();
    });
  }

  setTool(tool) {
    this.activeTool = tool;
    this.portalStep = null;

    const tools = ['draw', 'erase', 'pan', 'wall', 'conveyor', 'mine', 'portal', 'radioactive'];
    for (const t of tools) {
      const el = this.dom['tool' + t.charAt(0).toUpperCase() + t.slice(1)];
      if (el) el.classList.toggle('active', tool === t);
    }

    if (tool !== 'stamp') {
      this.renderer2d.setStamp(null);
      this.dom.stampIndicator.classList.add('hidden');
    }
  }

  bindCanvasInteraction() {
    const canvas = this.renderer2d.canvas;

    canvas.addEventListener('mousedown', (e) => {
      this.isMouseDown = true;
      this.lastMousePos = { x: e.clientX, y: e.clientY };

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const grid = this.renderer2d.screenToGrid(sx, sy);

      if (e.button === 1 || this.activeTool === 'pan' || this.isSpacePressed) {
        return;
      }

      if (this.activeTool === 'stamp' && this.renderer2d.stamp) {
        this.engine.stampPattern(
          this.renderer2d.stamp.matrix,
          grid.x,
          grid.y,
          this.renderer2d.stamp.rotation
        );
        this.updateHUD();
        return;
      }

      this.interactWithGrid(grid.x, grid.y);
    });

    window.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const grid = this.renderer2d.screenToGrid(sx, sy);
      this.renderer2d.mouseGridPos = grid;

      if (!this.isMouseDown) return;

      const deltaX = e.clientX - this.lastMousePos.x;
      const deltaY = e.clientY - this.lastMousePos.y;
      this.lastMousePos = { x: e.clientX, y: e.clientY };

      if (e.buttons === 4 || this.activeTool === 'pan' || this.isSpacePressed) {
        this.renderer2d.camera.x += deltaX;
        this.renderer2d.camera.y += deltaY;
      } else if (['draw', 'erase', 'wall', 'mine'].includes(this.activeTool)) {
        if (grid.x !== this.lastGridPos.x || grid.y !== this.lastGridPos.y) {
          this.interactWithGrid(grid.x, grid.y);
        }
      }
    });

    window.addEventListener('mouseup', () => {
      this.isMouseDown = false;
      this.lastGridPos = { x: -1, y: -1 };
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      this.renderer2d.zoomAt(sx, sy, factor);
    }, { passive: false });
  }

  interactWithGrid(gx, gy) {
    if (gx < 0 || gx >= this.engine.width || gy < 0 || gy >= this.engine.height) return;
    this.lastGridPos = { x: gx, y: gy };

    if (this.puzzle.isPuzzleMode) {
      if (!this.puzzle.canPlaceCell(gx, gy)) return;
      const current = this.engine.getCell(gx, gy);
      const next = this.activeTool === 'erase' ? 0 : 1;
      if (current !== next) {
        this.engine.setCell(gx, gy, next);
        this.puzzle.onCellToggled(gx, gy, next);
      }
      return;
    }

    // Special tools handling
    if (this.activeTool === 'wall') {
      const isWall = this.engine.walls[gy * this.engine.width + gx] === 1;
      this.engine.setWall(gx, gy, !isWall);
    } else if (this.activeTool === 'conveyor') {
      const cur = this.engine.conveyors[gy * this.engine.width + gx];
      this.engine.setConveyor(gx, gy, cur === this.conveyorDir ? 0 : this.conveyorDir);
    } else if (this.activeTool === 'mine') {
      const cur = this.engine.mines[gy * this.engine.width + gx];
      this.engine.setMine(gx, gy, cur === 1 ? 0 : 1);
    } else if (this.activeTool === 'portal') {
      if (!this.portalStep) {
        this.portalStep = { x: gx, y: gy };
      } else {
        this.engine.addPortal(this.portalStep.x, this.portalStep.y, gx, gy);
        this.portalStep = null;
      }
    } else if (this.activeTool === 'radioactive') {
      const cur = this.engine.radioactive[gy * this.engine.width + gx];
      this.engine.setRadioactive(gx, gy, cur === 1 ? 0 : 1);
    } else if (this.activeTool === 'erase') {
      this.engine.setCell(gx, gy, 0);
      this.engine.setWall(gx, gy, false);
      this.engine.setConveyor(gx, gy, 0);
      this.engine.setMine(gx, gy, false);
      this.engine.setRadioactive(gx, gy, false);
    } else {
      // Draw standard cell
      this.engine.setCell(gx, gy, 1);
    }
    this.updateHUD();
  }

  bindKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.togglePlayPause();
      } else if (e.code === 'ArrowRight') {
        this.stepForward();
      } else if (e.code === 'ArrowLeft') {
        this.stepBackward();
      } else if (e.key === 'r' || e.key === 'R') {
        if (this.activeTool === 'stamp') {
          this.renderer2d.rotateStamp(90);
        } else {
          this.engine.randomize(0.18);
          this.updateHUD();
        }
      } else if (e.key === 'c' || e.key === 'C') {
        this.renderer2d.centerCamera();
      } else if (e.key === 'd' || e.key === 'D') {
        this.setTool('draw');
      } else if (e.key === 'e' || e.key === 'E') {
        this.setTool('erase');
      } else if (e.key === 'Escape') {
        this.setTool('draw');
        this.closeModal();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        this.engine.clear();
        this.updateHUD();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') this.isSpacePressed = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.isSpacePressed = false;
    });
  }

  togglePlayPause() {
    this.isRunning = !this.isRunning;
    this.dom.playPauseIcon.textContent = this.isRunning ? '⏸' : '▶';
    this.dom.playPauseBtn.classList.toggle('primary', !this.isRunning);
    this.dom.playPauseBtn.classList.toggle('active', this.isRunning);
  }

  stepForward() {
    this.engine.stepForward();
  }

  stepBackward() {
    this.engine.stepBackward();
  }

  toggle3DView() {
    if (this.viewMode === '2d') {
      this.viewMode = '3d';
      this.renderer2d.canvas.classList.add('hidden');
      this.renderer3d.show();
      this.dom.toggle3dBtn.classList.add('primary');
      this.dom.toggle3dBtn.querySelector('.btn-text').textContent = 'Vue 2D';
      this.dom.modeBadge.textContent = 'VOXEL 3D';
    } else {
      this.viewMode = '2d';
      this.renderer3d.hide();
      this.renderer2d.canvas.classList.remove('hidden');
      this.dom.toggle3dBtn.classList.remove('primary');
      this.dom.toggle3dBtn.querySelector('.btn-text').textContent = 'Vue 3D';
      this.dom.modeBadge.textContent = this.puzzle.isPuzzleMode ? 'MODE PUZZLE' : 'SANDBOX 2D';
    }
  }

  togglePuzzleMode() {
    if (!this.puzzle.isPuzzleMode) {
      this.puzzle.enable();
      this.dom.puzzleHud.classList.remove('hidden');
      this.dom.togglePuzzleBtn.classList.add('primary');
      this.dom.modeBadge.textContent = 'MODE PUZZLE';
      this.setTool('draw');
    } else {
      this.puzzle.disable();
      this.dom.puzzleHud.classList.add('hidden');
      this.dom.togglePuzzleBtn.classList.remove('primary');
      this.dom.modeBadge.textContent = 'SANDBOX 2D';
    }
  }

  handlePuzzleStateChange(state) {
    const lvl = state.level;
    this.dom.puzzleTitle.textContent = lvl.title;
    this.dom.puzzleDifficulty.textContent = lvl.difficulty;
    this.dom.puzzleDesc.textContent = lvl.description;

    const remaining = lvl.maxCells - state.placedCount;
    this.dom.puzzleCellsLeft.textContent = `${remaining} / ${lvl.maxCells}`;
    this.dom.puzzleCellsLeft.className = remaining === 0 ? 'text-amber-400 font-mono' : 'text-cyan-400 font-mono';

    if (state.hasWon) {
      this.dom.puzzleObjectiveStatus.textContent = '🎉 MISSION RÉUSSIE !';
      this.dom.puzzleObjectiveStatus.className = 'text-lime-400 font-bold animate-pulse';
    } else {
      this.dom.puzzleObjectiveStatus.textContent = 'En cours...';
      this.dom.puzzleObjectiveStatus.className = 'text-slate-400';
    }
  }

  populateCatalog() {
    this.renderCatalogItems(PATTERN_CATALOG);
  }

  renderCatalogItems(items) {
    const list = this.dom.catalogList;
    list.innerHTML = '';

    items.forEach(pat => {
      const card = document.createElement('div');
      card.className = 'pattern-card';
      card.innerHTML = `
        <div class="pattern-card-info">
          <h4>${pat.name}</h4>
          <p>${pat.description}</p>
        </div>
        <div class="pattern-card-meta">${pat.matrix[0].length}x${pat.matrix.length}</div>
      `;

      card.addEventListener('click', () => {
        this.selectStampPattern(pat);
        this.dom.catalogDrawer.classList.remove('open');
      });

      list.appendChild(card);
    });
  }

  filterCatalog(query = '', category = 'all') {
    const q = query.toLowerCase();
    const filtered = PATTERN_CATALOG.filter(item => {
      const matchCat = category === 'all' || item.category === category;
      const matchQ = item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
    this.renderCatalogItems(filtered);
  }

  selectStampPattern(pattern) {
    this.renderer2d.setStamp(pattern);
    this.setTool('stamp');
    this.dom.stampIndicator.classList.remove('hidden');
    this.dom.stampName.textContent = pattern.name;
  }

  openCustomRuleModal() {
    this.dom.modalTitle.textContent = 'Définir une Règle Personnalisée';
    this.dom.modalBody.innerHTML = `
      <p class="text-slate-300">Entrez une règle en notation standard <strong>B.../S...</strong> :</p>
      <input type="text" id="custom-rule-input" class="cyber-input font-mono text-cyan-300 text-lg" value="${this.engine.ruleString}" placeholder="ex: B36/S23" />
      <div class="text-xs text-slate-400 mt-2 space-y-1">
        <div>• <strong>B (Birth)</strong> : Nombre de voisins pour qu'une cellule morte naisse.</div>
        <div>• <strong>S (Survive)</strong> : Nombre de voisins pour qu'une cellule vivante survive.</div>
      </div>
    `;

    this.dom.modalFooter.innerHTML = `
      <button id="modal-cancel-btn" class="cyber-btn">Annuler</button>
      <button id="modal-apply-rule-btn" class="cyber-btn primary">Appliquer la règle</button>
    `;

    this.dom.modalContainer.classList.remove('hidden');

    document.getElementById('modal-cancel-btn').onclick = () => this.closeModal();
    document.getElementById('modal-apply-rule-btn').onclick = () => {
      const val = document.getElementById('custom-rule-input').value.trim();
      this.engine.setRule(val);
      this.dom.currentRuleString.textContent = this.engine.ruleString;
      this.closeModal();
    };
  }

  handleGridSizeChange(val) {
    if (val === 'custom') {
      this.openCustomGridSizeModal();
      return;
    }
    const [w, h] = val.split('x').map(Number);
    this.applyGridSize(w, h);
  }

  applyGridSize(w, h) {
    this.engine.resizeGrid(w, h);
    this.renderer2d.onGridResized();
    this.renderer3d.onGridResized();
    this.updateHUD();
  }

  openCustomGridSizeModal() {
    this.dom.modalTitle.textContent = 'Définir la Taille de la Grille';
    this.dom.modalBody.innerHTML = `
      <p class="text-slate-300">Entrez les dimensions de la grille (largeur x hauteur) :</p>
      <div class="flex gap-4 my-3">
        <div class="flex-1">
          <label class="text-xs text-slate-400 block mb-1">Largeur (colonnes) :</label>
          <input type="number" id="custom-grid-w" class="cyber-input w-full font-mono text-cyan-300 text-lg" value="${this.engine.width}" min="40" max="1000" />
        </div>
        <div class="flex-1">
          <label class="text-xs text-slate-400 block mb-1">Hauteur (lignes) :</label>
          <input type="number" id="custom-grid-h" class="cyber-input w-full font-mono text-cyan-300 text-lg" value="${this.engine.height}" min="40" max="800" />
        </div>
      </div>
      <p class="text-xs text-slate-400">Recommandé : de 200 à 600 cellules pour des mondes gigantesques à 60 FPS.</p>
    `;

    this.dom.modalFooter.innerHTML = `
      <button id="modal-cancel-btn" class="cyber-btn">Annuler</button>
      <button id="modal-apply-grid-btn" class="cyber-btn primary">Appliquer la taille</button>
    `;

    this.dom.modalContainer.classList.remove('hidden');

    document.getElementById('modal-cancel-btn').onclick = () => this.closeModal();
    document.getElementById('modal-apply-grid-btn').onclick = () => {
      const w = parseInt(document.getElementById('custom-grid-w').value, 10);
      const h = parseInt(document.getElementById('custom-grid-h').value, 10);
      if (w >= 30 && h >= 30 && w <= 1200 && h <= 1000) {
        this.applyGridSize(w, h);
        this.closeModal();
      } else {
        alert('Dimensions invalides (doit être entre 30 et 1000).');
      }
    };
  }

  openPuzzleBuilderModal() {
    this.dom.modalTitle.textContent = 'Créateur de Puzzle & Partage par URL';
    this.dom.modalBody.innerHTML = `
      <p class="text-slate-300">Configurez votre propre niveau de casse-tête :</p>
      <div class="space-y-3">
        <div>
          <label class="text-xs text-slate-400">Titre de la mission :</label>
          <input type="text" id="custom-puzzle-title" class="cyber-input w-full" value="Défi de la Communauté" />
        </div>
        <div>
          <label class="text-xs text-slate-400">Description / Objectif :</label>
          <textarea id="custom-puzzle-desc" class="cyber-input w-full h-16">Allumez la cible en évitant les pièges !</textarea>
        </div>
        <div class="flex gap-4">
          <div class="flex-1">
            <label class="text-xs text-slate-400">Quota de cellules :</label>
            <input type="number" id="custom-puzzle-maxcells" class="cyber-input w-full" value="5" min="1" max="50" />
          </div>
          <div class="flex-1">
            <label class="text-xs text-slate-400">Règle B.../S... :</label>
            <input type="text" id="custom-puzzle-rule" class="cyber-input w-full font-mono" value="B3/S23" />
          </div>
        </div>
      </div>
    `;

    this.dom.modalFooter.innerHTML = `
      <button id="modal-cancel-btn" class="cyber-btn">Annuler</button>
      <button id="modal-gen-url-btn" class="cyber-btn primary">🔗 Obtenir le Lien de Partage</button>
    `;

    this.dom.modalContainer.classList.remove('hidden');

    document.getElementById('modal-cancel-btn').onclick = () => this.closeModal();
    document.getElementById('modal-gen-url-btn').onclick = () => {
      const title = document.getElementById('custom-puzzle-title').value;
      const desc = document.getElementById('custom-puzzle-desc').value;
      const maxCells = parseInt(document.getElementById('custom-puzzle-maxcells').value, 10);
      const rule = document.getElementById('custom-puzzle-rule').value;

      // Capture walls, conveyors, mines from current grid
      const walls = [];
      const conveyors = [];
      const mines = [];
      for (let y = 0; y < this.engine.height; y++) {
        for (let x = 0; x < this.engine.width; x++) {
          const idx = y * this.engine.width + x;
          if (this.engine.walls[idx] === 1) walls.push({ x, y });
          if (this.engine.conveyors[idx] > 0) conveyors.push({ x, y, dir: this.engine.conveyors[idx] });
          if (this.engine.mines[idx] === 1) mines.push({ x, y });
        }
      }

      const customData = {
        title,
        difficulty: "Personnalisé",
        description: desc,
        maxCells: maxCells || 5,
        rule: rule || "B3/S23",
        placementZone: { x: 25, y: 25, w: 12, h: 12 },
        targetZone: { x: 55, y: 35, w: 6, h: 6 },
        walls,
        mines,
        conveyors,
        portals: this.engine.portals.map(p => ({ ax: p.a.x, ay: p.a.y, bx: p.b.x, by: p.b.y })),
        objectiveType: 'hit_target'
      };

      const shareUrl = this.puzzle.exportToUrl(customData);
      navigator.clipboard.writeText(shareUrl);

      this.dom.modalBody.innerHTML = `
        <div class="text-center py-4">
          <div class="text-3xl mb-2">🎉</div>
          <p class="text-lime-400 font-bold mb-2">Lien copié dans le presse-papier !</p>
          <input type="text" class="cyber-input w-full text-xs font-mono" value="${shareUrl}" readonly />
          <p class="text-slate-400 text-xs mt-3">Envoyez ce lien à vos amis pour qu'ils relèvent votre défi instantanément !</p>
        </div>
      `;
      this.dom.modalFooter.innerHTML = `<button id="modal-close-share-btn" class="cyber-btn primary">Fermer</button>`;
      document.getElementById('modal-close-share-btn').onclick = () => this.closeModal();
    };
  }

  openImportModal() {
    this.dom.modalTitle.textContent = 'Importer un Motif RLE';
    this.dom.modalBody.innerHTML = `
      <p class="text-slate-300">Collez votre code standard RLE (LifeWiki, Golly, etc.) :</p>
      <textarea id="rle-input" class="cyber-input font-mono text-xs w-full h-32" placeholder="#N Mon Motif\nx = 3, y = 3, rule = B3/S23\nbo$2bo$3o!"></textarea>
    `;

    this.dom.modalFooter.innerHTML = `
      <button id="modal-cancel-btn" class="cyber-btn">Annuler</button>
      <button id="modal-import-btn" class="cyber-btn primary">Importer comme Tampon</button>
    `;

    this.dom.modalContainer.classList.remove('hidden');

    document.getElementById('modal-cancel-btn').onclick = () => this.closeModal();
    document.getElementById('modal-import-btn').onclick = () => {
      const text = document.getElementById('rle-input').value;
      if (!text.trim()) return;
      try {
        const parsed = parseRLE(text);
        if (parsed.rule) this.engine.setRule(parsed.rule);
        this.selectStampPattern({
          name: 'Motif RLE Importé',
          matrix: parsed.matrix
        });
        this.closeModal();
      } catch (err) {
        alert('Erreur lors du décodage du format RLE : ' + err.message);
      }
    };
  }

  openExportModal() {
    const matrix = [];
    for (let y = 0; y < this.engine.height; y++) {
      const row = [];
      for (let x = 0; x < this.engine.width; x++) {
        row.push(this.engine.getCell(x, y));
      }
      matrix.push(row);
    }
    const rleStr = encodeRLE(matrix, this.engine.ruleString);

    this.dom.modalTitle.textContent = 'Exporter le Monde (Format RLE)';
    this.dom.modalBody.innerHTML = `
      <p class="text-slate-300">Voici le code RLE correspondant à votre grille actuelle :</p>
      <textarea id="rle-output" class="cyber-input font-mono text-xs w-full h-40" readonly>${rleStr}</textarea>
    `;

    this.dom.modalFooter.innerHTML = `
      <button id="modal-close-btn2" class="cyber-btn">Fermer</button>
      <button id="modal-copy-btn" class="cyber-btn primary">📋 Copier dans le presse-papier</button>
    `;

    this.dom.modalContainer.classList.remove('hidden');

    document.getElementById('modal-close-btn2').onclick = () => this.closeModal();
    document.getElementById('modal-copy-btn').onclick = () => {
      navigator.clipboard.writeText(rleStr);
      document.getElementById('modal-copy-btn').textContent = '✅ Copié !';
    };
  }

  toggleRecording() {
    if (!this.recorder.isSupported()) {
      alert("Votre navigateur ne supporte pas l'enregistrement MediaRecorder.");
      return;
    }

    if (!this.recorder.isRecording) {
      // Start recording
      const started = this.recorder.start(this.renderer2d.canvas);
      if (!started) return;

      this.dom.btnRecordVideo.classList.add('recording-active');
      this.dom.recordIcon.textContent = '🔴';
      this.dom.recordText.textContent = '00:00';

      this.recorder.onTimerUpdate = (sec) => {
        const s = sec < 10 ? '0' + sec : sec;
        this.dom.recordText.textContent = `00:${s}`;
      };

      // Auto stop after 15s
      this.recordTimeout = setTimeout(() => {
        if (this.recorder.isRecording) {
          this.toggleRecording();
        }
      }, 15000);
    } else {
      // Stop recording
      if (this.recordTimeout) clearTimeout(this.recordTimeout);
      this.dom.btnRecordVideo.classList.remove('recording-active');
      this.dom.recordIcon.textContent = '🎥';
      this.dom.recordText.textContent = 'Enregistrer';

      this.recorder.stop().then(({ blob, videoUrl, duration }) => {
        this.openVideoPreviewModal(blob, videoUrl, duration);
      }).catch(err => {
        console.error('Recording error:', err);
      });
    }
  }

  openVideoPreviewModal(blob, videoUrl, duration) {
    this.dom.modalTitle.textContent = 'Enregistrement Vidéo Terminé !';
    this.dom.modalBody.innerHTML = `
      <p class="text-slate-300 mb-2">Aperçu de la vidéo générée (${duration} secondes) :</p>
      <video src="${videoUrl}" controls autoplay loop class="w-full rounded-lg border border-cyan-400/40 bg-black shadow-lg shadow-cyan-500/10 mb-3"></video>
      <div class="text-xs text-slate-400 space-y-1">
        <div>• <strong>Format :</strong> WebM HD 60 FPS (prêt pour Discord, Twitter, YouTube).</div>
        <div>• <strong>Taille :</strong> ${(blob.size / (1024 * 1024)).toFixed(2)} Mo.</div>
      </div>
    `;

    this.dom.modalFooter.innerHTML = `
      <button id="modal-close-vid-btn" class="cyber-btn">Fermer</button>
      <button id="modal-download-vid-btn" class="cyber-btn primary">⬇️ Télécharger la Vidéo (.webm)</button>
    `;

    this.dom.modalContainer.classList.remove('hidden');

    document.getElementById('modal-close-vid-btn').onclick = () => this.closeModal();
    document.getElementById('modal-download-vid-btn').onclick = () => {
      this.recorder.downloadVideo(blob, `life-ultra-${Date.now()}.webm`);
    };
  }

  openImageImportModal() {
    this.dom.modalTitle.textContent = 'Convertir une Image en Grille';
    this.dom.modalBody.innerHTML = `
      <div id="img-dropzone" class="image-dropzone mb-3">
        <input type="file" id="img-file-input" accept="image/*" class="hidden" />
        <div class="text-3xl mb-1">📁</div>
        <p class="text-sm font-semibold text-cyan-300">Cliquez ou déposez une image ici</p>
        <p class="text-xs text-slate-400">PNG, JPG, SVG, WebP...</p>
      </div>

      <div id="img-preview-section" class="hidden space-y-3">
        <div class="image-preview-box">
          <div class="flex-1 text-center">
            <span class="text-xs text-slate-400 block mb-1">Image originale</span>
            <img id="img-orig-thumb" class="max-h-24 mx-auto rounded border border-slate-700" />
          </div>
          <div class="text-slate-500 font-bold">➔</div>
          <div class="flex-1 text-center">
            <span class="text-xs text-slate-400 block mb-1">Matrice cellulaire (<span id="img-matrix-dim">0x0</span>)</span>
            <canvas id="img-matrix-canvas" class="pixel-preview-canvas mx-auto"></canvas>
          </div>
        </div>

        <div class="space-y-2 bg-black/30 p-3 rounded-lg border border-slate-800 text-xs">
          <div>
            <div class="flex justify-between mb-1">
              <span class="text-slate-300">Largeur cible :</span>
              <span id="img-width-display" class="font-mono text-cyan-300">60 cellules</span>
            </div>
            <input type="range" id="img-width-slider" min="15" max="120" value="60" class="cyber-slider w-full" />
          </div>

          <div>
            <div class="flex justify-between mb-1">
              <span class="text-slate-300">Seuil de luminosité :</span>
              <span id="img-thresh-display" class="font-mono text-cyan-300">128</span>
            </div>
            <input type="range" id="img-thresh-slider" min="0" max="255" value="128" class="cyber-slider w-full" />
          </div>

          <div class="flex items-center justify-between pt-1">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" id="img-invert-check" class="accent-cyan-400" />
              <span class="text-slate-300">Inverser (fond blanc)</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" id="img-dither-check" checked class="accent-cyan-400" />
              <span class="text-slate-300">Tramage (Floyd-Steinberg)</span>
            </label>
          </div>
        </div>
      </div>
    `;

    this.dom.modalFooter.innerHTML = `
      <button id="modal-cancel-btn" class="cyber-btn">Annuler</button>
      <button id="modal-stamp-img-btn" class="cyber-btn" disabled>Prendre comme Tampon</button>
      <button id="modal-load-img-btn" class="cyber-btn primary" disabled>Charger au Centre</button>
    `;

    this.dom.modalContainer.classList.remove('hidden');

    const dropzone = document.getElementById('img-dropzone');
    const fileInput = document.getElementById('img-file-input');
    const previewSection = document.getElementById('img-preview-section');
    const origThumb = document.getElementById('img-orig-thumb');
    const matrixCanvas = document.getElementById('img-matrix-canvas');
    const matrixDim = document.getElementById('img-matrix-dim');
    const widthSlider = document.getElementById('img-width-slider');
    const widthDisplay = document.getElementById('img-width-display');
    const threshSlider = document.getElementById('img-thresh-slider');
    const threshDisplay = document.getElementById('img-thresh-display');
    const invertCheck = document.getElementById('img-invert-check');
    const ditherCheck = document.getElementById('img-dither-check');
    const stampBtn = document.getElementById('modal-stamp-img-btn');
    const loadBtn = document.getElementById('modal-load-img-btn');

    let loadedImage = null;
    let currentMatrixResult = null;

    const updateConversion = () => {
      if (!loadedImage) return;
      const targetWidth = parseInt(widthSlider.value, 10);
      const threshold = parseInt(threshSlider.value, 10);
      const invert = invertCheck.checked;
      const dithering = ditherCheck.checked;

      widthDisplay.textContent = `${targetWidth} cellules`;
      threshDisplay.textContent = threshold;

      const result = ImageImporter.processImage(loadedImage, {
        targetWidth,
        threshold,
        invert,
        dithering
      });
      currentMatrixResult = result;

      matrixDim.textContent = `${result.width}x${result.height}`;

      // Render matrix to preview canvas
      matrixCanvas.width = result.width;
      matrixCanvas.height = result.height;
      const mctx = matrixCanvas.getContext('2d');
      mctx.fillStyle = '#000';
      mctx.fillRect(0, 0, result.width, result.height);

      mctx.fillStyle = '#00f0ff';
      for (let y = 0; y < result.height; y++) {
        for (let x = 0; x < result.width; x++) {
          if (result.matrix[y][x] === 1) {
            mctx.fillRect(x, y, 1, 1);
          }
        }
      }

      stampBtn.disabled = false;
      loadBtn.disabled = false;
    };

    const handleFile = (file) => {
      if (!file || !file.type.startsWith('image/')) return;
      ImageImporter.readFileAsImage(file).then(img => {
        loadedImage = img;
        origThumb.src = img.src;
        previewSection.classList.remove('hidden');
        dropzone.classList.add('hidden');
        updateConversion();
      });
    };

    dropzone.onclick = () => fileInput.click();
    fileInput.onchange = (e) => handleFile(e.target.files[0]);

    dropzone.ondragover = (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    };
    dropzone.ondragleave = () => dropzone.classList.remove('dragover');
    dropzone.ondrop = (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      handleFile(e.dataTransfer.files[0]);
    };

    widthSlider.oninput = updateConversion;
    threshSlider.oninput = updateConversion;
    invertCheck.onchange = updateConversion;
    ditherCheck.onchange = updateConversion;

    document.getElementById('modal-cancel-btn').onclick = () => this.closeModal();

    loadBtn.onclick = () => {
      if (!currentMatrixResult) return;
      this.engine.clear();
      const sx = Math.floor((this.engine.width - currentMatrixResult.width) / 2);
      const sy = Math.floor((this.engine.height - currentMatrixResult.height) / 2);
      this.engine.stampPattern(currentMatrixResult.matrix, Math.max(0, sx), Math.max(0, sy));
      this.renderer2d.centerCamera();
      this.updateHUD();
      this.closeModal();
    };

    stampBtn.onclick = () => {
      if (!currentMatrixResult) return;
      this.selectStampPattern({
        name: 'Image Importée',
        matrix: currentMatrixResult.matrix
      });
      this.closeModal();
    };
  }

  closeModal() {
    this.dom.modalContainer.classList.add('hidden');
  }

  drawSparkline() {
    const canvas = this.dom.sparklineCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const data = this.engine.populationHistory;

    ctx.clearRect(0, 0, w, h);
    if (data.length < 2) return;

    const max = Math.max(1, ...data);
    ctx.strokeStyle = this.renderer2d.theme.newborn;
    ctx.lineWidth = 1.5;
    ctx.beginPath();

    for (let i = 0; i < data.length; i++) {
      const x = (i / (data.length - 1)) * w;
      const y = h - (data[i] / max) * (h - 4) - 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Fill gradient
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 240, 255, 0.1)';
    ctx.fill();
  }

  updateHUD() {
    this.dom.statGen.textContent = this.engine.generation;
    this.dom.statPop.textContent = this.engine.population;
    this.dom.statStatus.textContent = this.engine.statusText;
    this.dom.currentRuleString.textContent = this.engine.ruleString;

    if (this.dom.dayNightIcon) {
      this.dom.dayNightIcon.textContent = this.engine.dayNightPhase === 'night' ? '🌙' : '☀️';
    }

    if (this.engine.detectedPeriod) {
      this.dom.statStatus.className = 'stat-value font-mono text-xs text-lime-400 font-bold';
    } else {
      this.dom.statStatus.className = 'stat-value font-mono text-xs text-cyan-400';
    }

    this.dom.statFps.textContent = Math.round(this.fps);
    this.drawSparkline();
  }

  toggleAiHunter() {
    const isRunning = this.hunter.toggle();
    this.updateAiPowerState(isRunning);
  }

  updateAiPowerState(isRunning) {
    if (this.dom.aiPowerIcon) {
      this.dom.aiPowerIcon.textContent = isRunning ? '⏸️' : '▶️';
    }
    if (this.dom.aiPowerBtn) {
      this.dom.aiPowerBtn.title = isRunning ? "Mettre en pause l'Explorateur IA" : "Relancer l'Explorateur IA";
      this.dom.aiPowerBtn.classList.toggle('primary', !isRunning);
    }
  }

  openAiHunterModal() {
    const renderModal = () => {
      const isRunning = this.hunter.isRunning;
      const count = this.hunter.discoveredPatterns.length;
      this.dom.modalTitle.textContent = `🤖 Explorateur IA (${count} motifs certifiés)`;

      let itemsHtml = '';
      if (count === 0) {
        itemsHtml = `
          <div class="text-center py-8 text-slate-400">
            <div class="text-3xl mb-2">${isRunning ? '🔍' : '⏸️'}</div>
            <p class="font-medium">${isRunning ? "L'IA explore activement l'espace cellulaire en arrière-plan..." : "L'exploration IA est actuellement en pause."}</p>
            <p class="text-xs text-slate-500 mt-2">Dès qu'un vrai vaisseau (vitesse vérifiée sur 3 cycles) ou un oscillateur est détecté, il apparaîtra ici avec son aperçu instantané.</p>
          </div>
        `;
      } else {
        itemsHtml = '<div class="space-y-2 max-h-72 overflow-y-auto pr-1">';
        this.hunter.discoveredPatterns.forEach(item => {
          const typeBadge = item.type === 'spaceship'
            ? `<span class="badge text-cyan-300 border-cyan-400/40">🚀 Vaisseau ${item.velocity}</span>`
            : `<span class="badge text-amber-300 border-amber-400/40">🔄 Oscillateur P=${item.period}</span>`;

          itemsHtml += `
            <div class="pattern-card p-3 flex justify-between items-center bg-black/40 border border-slate-800 rounded-lg hover:border-cyan-500/50 transition-all">
              <div class="flex items-center gap-3">
                <canvas class="ai-preview-canvas bg-black/60 rounded border border-slate-800" data-matrix='${JSON.stringify(item.matrix)}' width="40" height="40"></canvas>
                <div>
                  <div class="font-bold text-sm text-cyan-200">${item.name}</div>
                  <div class="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                    ${typeBadge}
                    <span>${item.population} cel.</span>
                    <span class="text-slate-500">• ${item.discoveryDate}</span>
                  </div>
                </div>
              </div>
              <button class="cyber-btn mini primary stamp-ai-btn" data-id="${item.id}">Tamponner</button>
            </div>
          `;
        });
        itemsHtml += '</div>';
      }

      this.dom.modalBody.innerHTML = `
        <div class="flex items-center justify-between mb-3 pb-2 border-b border-slate-800/80">
          <div class="flex items-center gap-2 text-xs">
            <span>État :</span>
            <span class="badge font-mono ${isRunning ? 'text-lime-400 border-lime-400/40' : 'text-amber-400 border-amber-400/40'}">
              ${isRunning ? '● RECHERCHE ACTIVE' : '⏸️ EN PAUSE'}
            </span>
            <span class="text-slate-500">(${this.hunter.testedCount} soupes testées)</span>
          </div>
          <div class="flex items-center gap-2">
            <button id="modal-toggle-ai-btn" class="cyber-btn mini ${isRunning ? 'danger' : 'primary'}">
              ${isRunning ? '⏸️ Suspendre' : '▶️ Reprendre'}
            </button>
            <button id="modal-clear-ai-btn" class="cyber-btn mini" title="Effacer la liste des découvertes">
              🗑️
            </button>
          </div>
        </div>
        ${itemsHtml}
      `;

      this.dom.modalFooter.innerHTML = `
        <button id="modal-close-ai-btn" class="cyber-btn">Fermer</button>
      `;

      // Render mini preview canvases
      document.querySelectorAll('.ai-preview-canvas').forEach(canvas => {
        try {
          const matrix = JSON.parse(canvas.dataset.matrix);
          const ctx = canvas.getContext('2d');
          const mh = matrix.length;
          const mw = matrix[0].length;
          const cellSize = Math.max(2, Math.min(Math.floor(32 / mw), Math.floor(32 / mh), 6));
          const totalW = mw * cellSize;
          const totalH = mh * cellSize;
          const startX = Math.floor((canvas.width - totalW) / 2);
          const startY = Math.floor((canvas.height - totalH) / 2);

          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#00f0ff';
          for (let y = 0; y < mh; y++) {
            for (let x = 0; x < mw; x++) {
              if (matrix[y][x] === 1) {
                ctx.fillRect(startX + x * cellSize, startY + y * cellSize, cellSize - 1, cellSize - 1);
              }
            }
          }
        } catch (e) {}
      });

      // Hook modal buttons
      const toggleBtn = document.getElementById('modal-toggle-ai-btn');
      if (toggleBtn) {
        toggleBtn.onclick = () => {
          this.toggleAiHunter();
          renderModal();
        };
      }

      const clearBtn = document.getElementById('modal-clear-ai-btn');
      if (clearBtn) {
        clearBtn.onclick = () => {
          this.hunter.clearDiscoveries();
          renderModal();
        };
      }

      document.getElementById('modal-close-ai-btn').onclick = () => this.closeModal();

      document.querySelectorAll('.stamp-ai-btn').forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.id;
          const pat = this.hunter.discoveredPatterns.find(p => p.id === id);
          if (pat) {
            this.selectStampPattern({
              name: pat.name,
              matrix: pat.matrix
            });
            this.closeModal();
          }
        };
      });
    };

    renderModal();
    this.dom.modalContainer.classList.remove('hidden');
  }

  startLoop() {
    const loop = (timestamp) => {
      const interval = 1000 / this.targetTPS;
      if (this.isRunning && timestamp - this.lastTickTime >= interval) {
        this.engine.stepForward();
        this.lastTickTime = timestamp;
      }

      if (this.viewMode === '2d') {
        this.renderer2d.render();
      } else {
        this.renderer3d.render();
      }

      this.frameCount++;
      if (timestamp - this.lastFpsUpdate >= 500) {
        this.fps = (this.frameCount * 1000) / (timestamp - this.lastFpsUpdate);
        this.dom.statFps.textContent = Math.round(this.fps);
        this.frameCount = 0;
        this.lastFpsUpdate = timestamp;
      }

      requestAnimationFrame(loop);
    };

    requestAnimationFrame(loop);
  }
}
