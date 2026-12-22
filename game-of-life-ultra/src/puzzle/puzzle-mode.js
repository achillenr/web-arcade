/**
 * Enhanced Puzzle Mode
 * Includes:
 * - Campaign missions with Portals, Walls, Conveyors and Mines
 * - In-Game Puzzle Builder & Level Editor
 * - Instant URL Sharing (Base64 hash encoding & loading)
 */

export const PUZZLE_LEVELS = [
  {
    id: 1,
    title: "Mission 1 : Premier Contact",
    difficulty: "Facile",
    description: "Placez au maximum 3 cellules dans la zone verte pour que la réaction atteigne la balise rouge.",
    maxCells: 3,
    rule: "B3/S23",
    placementZone: { x: 30, y: 30, w: 10, h: 10 },
    targetZone: { x: 44, y: 34, w: 4, h: 4 },
    walls: [],
    mines: [],
    conveyors: [],
    portals: [],
    objectiveType: 'hit_target'
  },
  {
    id: 2,
    title: "Mission 2 : Le Messager Glissant",
    difficulty: "Intermédiaire",
    description: "Construisez un Glider (5 cellules) orienté vers le sud-est pour atteindre la balise lointaine.",
    maxCells: 5,
    rule: "B3/S23",
    placementZone: { x: 20, y: 20, w: 10, h: 10 },
    targetZone: { x: 50, y: 50, w: 6, h: 6 },
    walls: [],
    mines: [],
    conveyors: [],
    portals: [],
    objectiveType: 'hit_target'
  },
  {
    id: 3,
    title: "Mission 3 : Le Tunnel Téléporteur",
    difficulty: "Intermédiaire",
    description: "Un mur infranchissable bloque la cible ! Envoyez vos cellules dans le Portail A pour ressortir par le Portail B.",
    maxCells: 5,
    rule: "B3/S23",
    placementZone: { x: 15, y: 30, w: 10, h: 10 },
    targetZone: { x: 65, y: 32, w: 6, h: 6 },
    walls: [
      // Tall barrier between A and B
      { x: 40, y: 20, w: 2, h: 25 }
    ],
    mines: [],
    conveyors: [],
    portals: [
      { ax: 35, ay: 34, bx: 50, by: 34 }
    ],
    objectiveType: 'hit_target'
  },
  {
    id: 4,
    title: "Mission 4 : Tapis Roulant & Mines",
    difficulty: "Difficile",
    description: "Utilisez le convoyeur rapide pour propulser vos cellules et faire exploser la mine protectrice qui libère l'accès à la cible.",
    maxCells: 4,
    rule: "B3/S23",
    placementZone: { x: 20, y: 35, w: 8, h: 8 },
    targetZone: { x: 60, y: 35, w: 6, h: 6 },
    walls: [],
    mines: [
      { x: 52, y: 37 }
    ],
    conveyors: [
      // Line of RIGHT conveyors
      { x: 30, y: 37, dir: 2 }, { x: 31, y: 37, dir: 2 }, { x: 32, y: 37, dir: 2 },
      { x: 33, y: 37, dir: 2 }, { x: 34, y: 37, dir: 2 }, { x: 35, y: 37, dir: 2 },
      { x: 36, y: 37, dir: 2 }, { x: 37, y: 37, dir: 2 }, { x: 38, y: 37, dir: 2 }
    ],
    portals: [],
    objectiveType: 'hit_target'
  },
  {
    id: 5,
    title: "Mission 5 : Réaction en Chaîne",
    difficulty: "Expert",
    description: "Atteignez une population d'au moins 45 cellules vivantes en plaçant au maximum 6 cellules (astuce : Acorn ou R-Pentamino).",
    maxCells: 6,
    rule: "B3/S23",
    placementZone: { x: 35, y: 35, w: 10, h: 10 },
    targetPopulation: 45,
    walls: [],
    mines: [],
    conveyors: [],
    portals: [],
    objectiveType: 'reach_population'
  }
];

export class PuzzleManager {
  constructor(engine, renderer2d) {
    this.engine = engine;
    this.renderer = renderer2d;
    this.currentLevelIndex = 0;
    this.isPuzzleMode = false;
    this.isEditorMode = false;
    this.placedCount = 0;
    this.hasWon = false;

    // Custom level loaded from URL
    this.customLevel = null;

    this.onStateChange = null;

    // Check URL on startup
    this.checkUrlForPuzzle();
  }

  checkUrlForPuzzle() {
    if (window.location.hash.startsWith('#puzzle=')) {
      try {
        const encoded = window.location.hash.replace('#puzzle=', '');
        const json = atob(decodeURIComponent(encoded));
        const data = JSON.parse(json);
        this.customLevel = data;
      } catch (e) {
        console.warn('Failed to parse puzzle from URL:', e);
      }
    }
  }

  getCurrentLevel() {
    if (this.customLevel) return this.customLevel;
    return PUZZLE_LEVELS[this.currentLevelIndex];
  }

  enable() {
    this.isPuzzleMode = true;
    this.loadLevel(this.currentLevelIndex);
  }

  disable() {
    this.isPuzzleMode = false;
    this.isEditorMode = false;
    this.renderer.puzzleConfig = null;
    this.engine.clearTerrain();
  }

  loadLevel(index) {
    this.currentLevelIndex = Math.max(0, Math.min(PUZZLE_LEVELS.length - 1, index));
    const lvl = this.getCurrentLevel();
    this.hasWon = false;
    this.placedCount = 0;

    // Reset Engine
    this.engine.clear();
    this.engine.clearTerrain();
    this.engine.setRule(lvl.rule || 'B3/S23');

    // Spawn Walls
    if (lvl.walls) {
      for (const w of lvl.walls) {
        const width = w.w || 1;
        const height = w.h || 1;
        for (let dy = 0; dy < height; dy++) {
          for (let dx = 0; dx < width; dx++) {
            this.engine.setWall(w.x + dx, w.y + dy, true);
          }
        }
      }
    }

    // Spawn Conveyors
    if (lvl.conveyors) {
      for (const c of lvl.conveyors) {
        this.engine.setConveyor(c.x, c.y, c.dir);
      }
    }

    // Spawn Mines
    if (lvl.mines) {
      for (const m of lvl.mines) {
        this.engine.setMine(m.x, m.y, true);
      }
    }

    // Spawn Portals
    if (lvl.portals) {
      for (const p of lvl.portals) {
        this.engine.addPortal(p.ax, p.ay, p.bx, p.by);
      }
    }

    // Renderer Config
    this.renderer.puzzleConfig = {
      placementZone: lvl.placementZone,
      targetZone: lvl.targetZone || null,
      targetHit: false
    };

    // Center view
    const cx = (lvl.placementZone.x + (lvl.targetZone ? lvl.targetZone.x : lvl.placementZone.x)) / 2;
    const cy = (lvl.placementZone.y + (lvl.targetZone ? lvl.targetZone.y : lvl.placementZone.y)) / 2;
    const screenCenter = this.renderer.gridToScreen(cx, cy);
    this.renderer.camera.x += (this.renderer.displayWidth / 2 - screenCenter.x);
    this.renderer.camera.y += (this.renderer.displayHeight / 2 - screenCenter.y);

    this.notifyUpdate();
  }

  nextLevel() {
    if (this.currentLevelIndex < PUZZLE_LEVELS.length - 1) {
      this.loadLevel(this.currentLevelIndex + 1);
    }
  }

  prevLevel() {
    if (this.currentLevelIndex > 0) {
      this.loadLevel(this.currentLevelIndex - 1);
    }
  }

  resetCurrentLevel() {
    this.loadLevel(this.currentLevelIndex);
  }

  canPlaceCell(gx, gy) {
    if (!this.isPuzzleMode) return true;
    const lvl = this.getCurrentLevel();
    const pz = lvl.placementZone;

    const insideZone = (gx >= pz.x && gx < pz.x + pz.w && gy >= pz.y && gy < pz.y + pz.h);
    if (!insideZone) return false;

    if (this.placedCount >= lvl.maxCells && this.engine.getCell(gx, gy) === 0) {
      return false;
    }
    return true;
  }

  onCellToggled(gx, gy, newState) {
    if (!this.isPuzzleMode) return;
    if (newState === 1) {
      this.placedCount++;
    } else {
      this.placedCount = Math.max(0, this.placedCount - 1);
    }
    this.notifyUpdate();
  }

  checkVictory() {
    if (!this.isPuzzleMode || this.hasWon) return;
    const lvl = this.getCurrentLevel();

    if (lvl.objectiveType === 'hit_target' && lvl.targetZone) {
      const tz = lvl.targetZone;
      let hit = false;
      for (let y = tz.y; y < tz.y + tz.h; y++) {
        for (let x = tz.x; x < tz.x + tz.w; x++) {
          if (this.engine.getCell(x, y) === 1) {
            hit = true;
            break;
          }
        }
        if (hit) break;
      }

      if (hit) {
        this.hasWon = true;
        this.renderer.puzzleConfig.targetHit = true;
        this.notifyUpdate(true);
      }
    } else if (lvl.objectiveType === 'reach_population') {
      if (this.engine.population >= lvl.targetPopulation) {
        this.hasWon = true;
        this.notifyUpdate(true);
      }
    }
  }

  notifyUpdate(victoryTriggered = false) {
    if (this.onStateChange) {
      this.onStateChange({
        level: this.getCurrentLevel(),
        placedCount: this.placedCount,
        hasWon: this.hasWon,
        victoryTriggered
      });
    }
  }

  /**
   * Export current puzzle configuration to a shareable URL
   */
  exportToUrl(customPuzzle) {
    const json = JSON.stringify(customPuzzle);
    const base64 = btoa(json);
    const url = `${window.location.origin}${window.location.pathname}#puzzle=${encodeURIComponent(base64)}`;
    return url;
  }
}
