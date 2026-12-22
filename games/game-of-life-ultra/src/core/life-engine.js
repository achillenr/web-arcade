/**
 * LifeEngine - High performance Cellular Automata Engine
 * Enhanced with:
 * - Special Terrain Elements: Unbreakable Walls, Portals (A <-> B), Conveyors, Mines/Explosives
 * - Period / Oscillator Detection (Hash & snapshot comparison)
 * - Population History for real-time oscilloscope / sparkline
 * - Typed arrays and ring-buffer rewind
 */
export class LifeEngine {
  constructor(width = 160, height = 120) {
    this.width = width;
    this.height = height;
    this.size = width * height;

    // Core simulation buffers
    this.current = new Uint8Array(this.size);
    this.next = new Uint8Array(this.size);
    this.age = new Uint8Array(this.size);
    this.heatmap = new Float32Array(this.size);

    // Special Terrain & Gimmicks buffers
    this.walls = new Uint8Array(this.size);         // 1 = solid unbreakable wall
    this.conveyors = new Uint8Array(this.size);    // 0 = none, 1 = UP, 2 = RIGHT, 3 = DOWN, 4 = LEFT
    this.mines = new Uint8Array(this.size);        // 1 = explosive mine
    this.portals = []; // Array of { id, a: {x, y}, b: {x, y} }

    // Climate & Mutation properties
    this.temperature = 20;               // -20°C to 60°C (default 20°C)
    this.mutationRate = 0.0;             // 0.0 to 0.05 (0% to 5%)
    this.radioactive = new Uint8Array(this.size); // 1 = radioactive hotspot
    this.dayNightCycle = false;
    this.dayNightPhase = 'day';          // 'day' | 'night'
    this.baseRuleString = 'B3/S23';

    // Rules
    this.birth = new Uint8Array(9);
    this.survive = new Uint8Array(9);
    this.ruleString = 'B3/S23';
    this.setRule(this.ruleString);

    // Settings
    this.wrap = true;
    this.heatmapDecay = 0.92;

    // Simulation Stats
    this.generation = 0;
    this.population = 0;
    this.peakPopulation = 0;
    this.lastBirths = [];
    this.lastDeaths = [];
    this.lastExplosions = []; // { x, y }

    // History ring-buffer for rewind & cycle detection
    this.maxHistory = 120;
    this.history = []; // Array of snapshots
    this.populationHistory = [0]; // Array of numbers for sparkline

    // Cycle / Period detection
    this.detectedPeriod = null; // null | number
    this.statusText = 'Actif';  // 'Actif' | 'Stable' | 'Oscillateur (P=...)' | 'Éteint'

    // Callbacks
    this.onStepCallbacks = [];
  }

  resizeGrid(newWidth, newHeight) {
    this.width = newWidth;
    this.height = newHeight;
    this.size = newWidth * newHeight;

    this.current = new Uint8Array(this.size);
    this.next = new Uint8Array(this.size);
    this.age = new Uint8Array(this.size);
    this.heatmap = new Float32Array(this.size);

    this.walls = new Uint8Array(this.size);
    this.conveyors = new Uint8Array(this.size);
    this.mines = new Uint8Array(this.size);
    this.radioactive = new Uint8Array(this.size);
    this.portals = [];

    this.generation = 0;
    this.population = 0;
    this.peakPopulation = 0;
    this.history = [];
    this.populationHistory = [0];
    this.detectedPeriod = null;
    this.statusText = 'Éteint';

    this.notifyStep([], [], []);
  }

  setRule(ruleStr) {
    const clean = ruleStr.trim().toUpperCase();
    const match = clean.match(/^B(\d*)\/S(\d*)$/);
    if (!match) {
      console.warn(`Invalid rule "${ruleStr}", fallback to B3/S23`);
      return this.setRule('B3/S23');
    }

    this.birth.fill(0);
    this.survive.fill(0);

    for (const d of match[1]) {
      const n = parseInt(d, 10);
      if (n >= 0 && n <= 8) this.birth[n] = 1;
    }
    for (const d of match[2]) {
      const n = parseInt(d, 10);
      if (n >= 0 && n <= 8) this.survive[n] = 1;
    }
    this.ruleString = clean;
    this.baseRuleString = clean;
  }

  setRuleInternal(ruleStr) {
    const clean = ruleStr.trim().toUpperCase();
    const match = clean.match(/^B(\d*)\/S(\d*)$/);
    if (!match) return;
    this.birth.fill(0);
    this.survive.fill(0);
    for (const d of match[1]) {
      const n = parseInt(d, 10);
      if (n >= 0 && n <= 8) this.birth[n] = 1;
    }
    for (const d of match[2]) {
      const n = parseInt(d, 10);
      if (n >= 0 && n <= 8) this.survive[n] = 1;
    }
    this.ruleString = clean;
  }

  saveSnapshot() {
    if (this.history.length >= this.maxHistory) {
      this.history.shift();
    }
    this.history.push({
      cells: new Uint8Array(this.current),
      age: new Uint8Array(this.age),
      generation: this.generation,
      population: this.population
    });
  }

  stepBackward() {
    if (this.history.length === 0) return false;
    const snap = this.history.pop();
    this.current.set(snap.cells);
    this.age.set(snap.age);
    this.generation = snap.generation;
    this.population = snap.population;

    if (this.populationHistory.length > 1) {
      this.populationHistory.pop();
    }

    this.detectPeriod();
    this.notifyStep([], [], []);
    return true;
  }

  /**
   * Advance simulation by 1 generation with special terrain physics & climate
   */
  stepForward() {
    // 0. Frozen check (< 0°C)
    if (this.temperature <= 0) {
      this.statusText = `Gelé (${this.temperature}°C)`;
      this.notifyStep([], [], []);
      return;
    }

    // Day / Night cycle
    if (this.dayNightCycle) {
      const cycleLen = 80;
      const isNight = Math.floor(this.generation / cycleLen) % 2 === 1;
      const phase = isNight ? 'night' : 'day';
      if (phase !== this.dayNightPhase) {
        this.dayNightPhase = phase;
        if (phase === 'night') {
          this.setRuleInternal('B3678/S34678');
        } else {
          this.setRuleInternal(this.baseRuleString);
        }
      }
    }

    this.saveSnapshot();

    const w = this.width;
    const h = this.height;
    const cur = this.current;
    const nxt = this.next;
    const ages = this.age;
    const heat = this.heatmap;
    const walls = this.walls;
    const conveyors = this.conveyors;
    const mines = this.mines;
    const radio = this.radioactive;
    const birth = this.birth;
    const survive = this.survive;
    const wrap = this.wrap;
    const decay = this.heatmapDecay;
    const baseMutRate = this.mutationRate;
    const temp = this.temperature;

    let pop = 0;
    const births = [];
    const deaths = [];
    const explosions = [];

    // Temporary array for conveyor and portal movements
    const movedCells = new Uint8Array(this.size);

    // 1. Process Conveyors and Portals on living cells
    for (let y = 0; y < h; y++) {
      const yRow = y * w;
      for (let x = 0; x < w; x++) {
        const idx = yRow + x;
        if (cur[idx] === 1) {
          // Check portal
          const portal = this.findPortal(x, y);
          if (portal) {
            const dest = (portal.a.x === x && portal.a.y === y) ? portal.b : portal.a;
            movedCells[dest.y * w + dest.x] = 1;
            continue;
          }

          // Check conveyor
          const conv = conveyors[idx];
          if (conv > 0) {
            let tx = x;
            let ty = y;
            if (conv === 1) ty = wrap ? (y - 1 + h) % h : Math.max(0, y - 1);
            else if (conv === 2) tx = wrap ? (x + 1) % w : Math.min(w - 1, x + 1);
            else if (conv === 3) ty = wrap ? (y + 1) % h : Math.min(h - 1, y + 1);
            else if (conv === 4) tx = wrap ? (x - 1 + w) % w : Math.max(0, x - 1);

            if (walls[ty * w + tx] === 0) {
              movedCells[ty * w + tx] = 1;
              continue;
            }
          }
          movedCells[idx] = 1;
        }
      }
    }

    // 2. Main Cellular Automata Rules + Climate & Mutations
    for (let y = 0; y < h; y++) {
      const yUp = wrap ? ((y - 1 + h) % h) * w : (y > 0 ? (y - 1) * w : -1);
      const yRow = y * w;
      const yDown = wrap ? ((y + 1) % h) * w : (y < h - 1 ? (y + 1) * w : -1);

      for (let x = 0; x < w; x++) {
        const idx = yRow + x;

        // Unbreakable walls are impervious
        if (walls[idx] === 1) {
          nxt[idx] = 0;
          ages[idx] = 0;
          continue;
        }

        const state = movedCells[idx];

        // Count 8 neighbors
        let neighbors = 0;
        const xLeft = wrap ? (x - 1 + w) % w : (x > 0 ? x - 1 : -1);
        const xRight = wrap ? (x + 1) % w : (x < w - 1 ? x + 1 : -1);

        if (yUp !== -1) {
          if (xLeft !== -1 && movedCells[yUp + xLeft]) neighbors++;
          if (movedCells[yUp + x]) neighbors++;
          if (xRight !== -1 && movedCells[yUp + xRight]) neighbors++;
        }
        if (xLeft !== -1 && movedCells[yRow + xLeft]) neighbors++;
        if (xRight !== -1 && movedCells[yRow + xRight]) neighbors++;
        if (yDown !== -1) {
          if (xLeft !== -1 && movedCells[yDown + xLeft]) neighbors++;
          if (movedCells[yDown + x]) neighbors++;
          if (xRight !== -1 && movedCells[yDown + xRight]) neighbors++;
        }

        let nextState = 0;
        if (state === 1) {
          if (survive[neighbors]) {
            nextState = 1;
            ages[idx] = Math.min(255, ages[idx] + 1);
            heat[idx] = 1.0;
          } else {
            nextState = 0;
            ages[idx] = 0;
            deaths.push({ x, y });
          }
        } else {
          if (birth[neighbors]) {
            nextState = 1;
            ages[idx] = 1;
            heat[idx] = 1.0;
            births.push({ x, y });
          } else {
            nextState = 0;
            ages[idx] = 0;
            heat[idx] *= decay;
            if (heat[idx] < 0.01) heat[idx] = 0;
          }
        }

        // Apply Genetic Mutation & Radioactive Hotzones
        const isRadio = radio[idx] === 1;
        const mutChance = baseMutRate + (isRadio ? 0.06 : 0);
        if (mutChance > 0 && Math.random() < mutChance) {
          nextState = nextState === 1 ? 0 : 1;
          if (nextState === 1) {
            ages[idx] = 1;
            heat[idx] = 1.0;
            births.push({ x, y });
          }
        }

        // Thermal chaos (> 40°C)
        if (temp >= 40 && nextState === 0) {
          const thermalSparkChance = (temp - 40) * 0.0003;
          if (Math.random() < thermalSparkChance) {
            nextState = 1;
            ages[idx] = 1;
            heat[idx] = 1.0;
            births.push({ x, y });
          }
        }

        nxt[idx] = nextState;
      }
    }

    // 3. Process Mine Explosions
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (mines[idx] === 1 && nxt[idx] === 1) {
          // Trigger explosion! Clear 3x3 radius
          explosions.push({ x, y });
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const ex = wrap ? (x + dx + w) % w : x + dx;
              const ey = wrap ? (y + dy + h) % h : y + dy;
              if (ex >= 0 && ex < w && ey >= 0 && ey < h) {
                const eIdx = ey * w + ex;
                nxt[eIdx] = 0;
                ages[eIdx] = 0;
                heat[eIdx] = 1.0;
                mines[eIdx] = 0; // consumed
              }
            }
          }
        }
      }
    }

    // Count living population & update buffer
    for (let i = 0; i < this.size; i++) {
      if (nxt[i] === 1) pop++;
    }

    this.current.set(nxt);
    this.generation++;
    this.population = pop;
    if (pop > this.peakPopulation) {
      this.peakPopulation = pop;
    }

    // Population history (limit to 100 entries for sparkline)
    this.populationHistory.push(pop);
    if (this.populationHistory.length > 100) {
      this.populationHistory.shift();
    }

    this.lastBirths = births;
    this.lastDeaths = deaths;
    this.lastExplosions = explosions;

    // Detect period / cycle
    this.detectPeriod();

    this.notifyStep(births, deaths, explosions);
  }

  detectPeriod() {
    if (this.population === 0) {
      this.detectedPeriod = null;
      this.statusText = 'Éteint';
      return;
    }

    const len = this.history.length;
    if (len === 0) {
      this.detectedPeriod = null;
      this.statusText = 'Actif';
      return;
    }

    const cur = this.current;
    let foundPeriod = null;

    // Compare with past snapshots (from most recent to oldest)
    for (let p = 1; p <= Math.min(len, 40); p++) {
      const snap = this.history[len - p];
      if (snap.population !== this.population) continue;

      let isIdentical = true;
      for (let i = 0; i < this.size; i++) {
        if (cur[i] !== snap.cells[i]) {
          isIdentical = false;
          break;
        }
      }

      if (isIdentical) {
        foundPeriod = p;
        break;
      }
    }

    this.detectedPeriod = foundPeriod;
    if (foundPeriod === 1) {
      this.statusText = 'Stable (P=1)';
    } else if (foundPeriod !== null) {
      this.statusText = `Oscillateur (P=${foundPeriod})`;
    } else {
      this.statusText = 'Actif / Chaotique';
    }
  }

  findPortal(x, y) {
    for (const p of this.portals) {
      if ((p.a.x === x && p.a.y === y) || (p.b.x === x && p.b.y === y)) {
        return p;
      }
    }
    return null;
  }

  addPortal(ax, ay, bx, by) {
    const id = 'portal_' + Date.now();
    this.portals.push({ id, a: { x: ax, y: ay }, b: { x: bx, y: by } });
  }

  clearPortals() {
    this.portals = [];
  }

  notifyStep(births, deaths, explosions = []) {
    for (const cb of this.onStepCallbacks) {
      cb({
        generation: this.generation,
        population: this.population,
        peak: this.peakPopulation,
        period: this.detectedPeriod,
        status: this.statusText,
        births,
        deaths,
        explosions
      });
    }
  }

  onStep(cb) {
    this.onStepCallbacks.push(cb);
  }

  setCell(x, y, state) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    const idx = y * this.width + x;
    if (this.walls[idx] === 1) return; // cannot put cell inside wall

    const old = this.current[idx];
    if (old !== state) {
      this.current[idx] = state ? 1 : 0;
      this.age[idx] = state ? 1 : 0;
      this.heatmap[idx] = state ? 1.0 : 0.0;
      this.population += state ? 1 : -1;
      if (this.population > this.peakPopulation) this.peakPopulation = this.population;
    }
  }

  setWall(x, y, isWall) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    const idx = y * this.width + x;
    this.walls[idx] = isWall ? 1 : 0;
    if (isWall) {
      this.current[idx] = 0;
      this.age[idx] = 0;
    }
  }

  setConveyor(x, y, dir) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    this.conveyors[y * this.width + x] = dir; // 0, 1=UP, 2=RIGHT, 3=DOWN, 4=LEFT
  }

  setMine(x, y, isMine) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    this.mines[y * this.width + x] = isMine ? 1 : 0;
  }

  getCell(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return 0;
    return this.current[y * this.width + x];
  }

  getCellAge(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return 0;
    return this.age[y * this.width + x];
  }

  getCellHeat(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return 0;
    return this.heatmap[y * this.width + x];
  }

  clear() {
    this.current.fill(0);
    this.next.fill(0);
    this.age.fill(0);
    this.heatmap.fill(0);
    this.generation = 0;
    this.population = 0;
    this.peakPopulation = 0;
    this.history = [];
    this.populationHistory = [0];
    this.detectedPeriod = null;
    this.statusText = 'Éteint';
    this.notifyStep([], [], []);
  }

  setTemperature(t) {
    this.temperature = Math.max(-20, Math.min(60, t));
  }

  setMutationRate(r) {
    this.mutationRate = Math.max(0, Math.min(0.05, r));
  }

  setRadioactive(x, y, isRadio) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    this.radioactive[y * this.width + x] = isRadio ? 1 : 0;
  }

  setDayNightCycle(enabled) {
    this.dayNightCycle = enabled;
    if (!enabled) {
      this.dayNightPhase = 'day';
      this.setRuleInternal(this.baseRuleString);
    }
  }

  clearTerrain() {
    this.walls.fill(0);
    this.conveyors.fill(0);
    this.mines.fill(0);
    this.radioactive.fill(0);
    this.portals = [];
  }

  randomize(density = 0.15) {
    this.clear();
    let pop = 0;
    for (let i = 0; i < this.size; i++) {
      if (this.walls[i] === 0 && Math.random() < density) {
        this.current[i] = 1;
        this.age[i] = 1;
        this.heatmap[i] = 1.0;
        pop++;
      }
    }
    this.population = pop;
    this.peakPopulation = pop;
    this.notifyStep([], [], []);
  }

  stampPattern(patternMatrix, startX, startY, rotation = 0) {
    const rotated = this.rotateMatrix(patternMatrix, rotation);
    const patH = rotated.length;
    const patW = rotated[0].length;

    for (let py = 0; py < patH; py++) {
      for (let px = 0; px < patW; px++) {
        if (rotated[py][px] === 1) {
          const gx = startX + px;
          const gy = startY + py;
          this.setCell(gx, gy, 1);
        }
      }
    }
    this.notifyStep([], [], []);
  }

  rotateMatrix(matrix, degrees) {
    const deg = ((degrees % 360) + 360) % 360;
    if (deg === 0) return matrix;

    let res = matrix;
    const times = deg / 90;
    for (let t = 0; t < times; t++) {
      const h = res.length;
      const w = res[0].length;
      const rotated = Array.from({ length: w }, () => new Array(h).fill(0));
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          rotated[x][h - 1 - y] = res[y][x];
        }
      }
      res = rotated;
    }
    return res;
  }
}
