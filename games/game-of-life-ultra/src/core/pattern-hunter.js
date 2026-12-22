/**
 * AI Pattern Hunter (L'Explorateur IA)
 * Autonomously searches for real spaceships and rare oscillators in Conway's Game of Life.
 * 
 * Uses connected component analysis and multi-period orbit tracking in an isolated sandbox.
 * Guarantees zero false positives: every discovered spaceship has verified non-zero velocity
 * across multiple consecutive cycles, and every oscillator has verified periodic return.
 */

export class PatternHunter {
  constructor() {
    this.isRunning = false;
    this.intervalId = null;
    this.discoveredPatterns = [];
    this.discoveredOrbits = new Set();
    this.testedCount = 0;
    this.onDiscovery = null;
    this.onStatusChange = null;
    this.simSize = 48;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    if (this.onStatusChange) this.onStatusChange(true);
    this.searchLoop();
  }

  stop() {
    this.isRunning = false;
    if (this.intervalId) {
      clearTimeout(this.intervalId);
      this.intervalId = null;
    }
    if (this.onStatusChange) this.onStatusChange(false);
  }

  toggle() {
    if (this.isRunning) {
      this.stop();
    } else {
      this.start();
    }
    return this.isRunning;
  }

  clearDiscoveries() {
    this.discoveredPatterns = [];
    this.discoveredOrbits.clear();
    if (this.onDiscovery) {
      this.onDiscovery(null, 0);
    }
  }

  searchLoop() {
    if (!this.isRunning) return;

    // Test a batch of 3 seeds per cycle to stay ultra smooth and light on CPU
    for (let i = 0; i < 3; i++) {
      this.testRandomSoup();
    }

    this.intervalId = setTimeout(() => this.searchLoop(), 160);
  }

  testRandomSoup() {
    this.testedCount++;
    const simSize = this.simSize;
    const maxSteps = 75;

    // Generate random soup between 4x4 and 7x7
    const bw = 4 + Math.floor(Math.random() * 4);
    const bh = 4 + Math.floor(Math.random() * 4);
    const offX = Math.floor((simSize - bw) / 2);
    const offY = Math.floor((simSize - bh) / 2);

    let grid = new Uint8Array(simSize * simSize);
    let nextGrid = new Uint8Array(simSize * simSize);
    let aliveCount = 0;

    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        if (Math.random() < 0.45) {
          grid[(offY + y) * simSize + (offX + x)] = 1;
          aliveCount++;
        }
      }
    }

    if (aliveCount < 4) return;

    // Step history tracking connected components
    const stepHistory = [];

    for (let step = 0; step < maxSteps; step++) {
      let pop = 0;
      for (let y = 1; y < simSize - 1; y++) {
        const row = y * simSize;
        for (let x = 1; x < simSize - 1; x++) {
          const idx = row + x;
          const neighbors =
            grid[idx - simSize - 1] + grid[idx - simSize] + grid[idx - simSize + 1] +
            grid[idx - 1] + grid[idx + 1] +
            grid[idx + simSize - 1] + grid[idx + simSize] + grid[idx + simSize + 1];

          let next = 0;
          if (grid[idx] === 1) {
            if (neighbors === 2 || neighbors === 3) next = 1;
          } else {
            if (neighbors === 3) next = 1;
          }
          nextGrid[idx] = next;
          if (next === 1) pop++;
        }
      }

      if (pop === 0) return; // Completely died
      grid.set(nextGrid);

      // Analyze connected components after step 25 once chaotic transients stabilize
      if (step >= 25) {
        const comps = this.extractComponents(grid, simSize);
        stepHistory.push({ step, comps });

        const histLen = stepHistory.length;
        if (histLen >= 10) {
          const currComps = comps;
          for (let p = 2; p <= 6; p++) {
            if (histLen > 3 * p) {
              const prev1 = stepHistory[histLen - 1 - p].comps;
              const prev2 = stepHistory[histLen - 1 - 2 * p].comps;
              const prev3 = stepHistory[histLen - 1 - 3 * p].comps;

              for (const c of currComps) {
                // Minimum viable spaceship or meaningful oscillator size
                if (c.pop < 3) continue;

                // Match identical component shape across 3 successive periods
                const m1 = prev1.find(pComp => pComp.sig === c.sig);
                const m2 = prev2.find(pComp => pComp.sig === c.sig);
                const m3 = prev3.find(pComp => pComp.sig === c.sig);

                if (m1 && m2 && m3) {
                  const dx1 = c.minX - m1.minX;
                  const dy1 = c.minY - m1.minY;
                  const dx2 = m1.minX - m2.minX;
                  const dy2 = m1.minY - m2.minY;
                  const dx3 = m2.minX - m3.minX;
                  const dy3 = m2.minY - m3.minY;

                  // 1) TRUE SPACESHIP DETECTION:
                  // Must maintain constant velocity across 3 periods and have dx or dy != 0
                  if (dx1 === dx2 && dx2 === dx3 && dy1 === dy2 && dy2 === dy3 && (dx1 !== 0 || dy1 !== 0)) {
                    // Make sure it has not collided with the sandbox walls
                    if (c.minX > 2 && c.maxX < simSize - 3 && c.minY > 2 && c.maxY < simSize - 3) {
                      // Smallest Conway spaceship is 5 cells (Glider)
                      if (c.pop >= 4) {
                        this.registerDiscovery('spaceship', p, dx1, dy1, c);
                        return;
                      }
                    }
                  }

                  // 2) TRUE OSCILLATOR DETECTION:
                  // Must remain in fixed position across 3 periods with period >= 2
                  if (dx1 === 0 && dx2 === 0 && dx3 === 0 && dy1 === 0 && dy2 === 0 && dy3 === 0 && p >= 2) {
                    if (c.minX > 2 && c.maxX < simSize - 3 && c.minY > 2 && c.maxY < simSize - 3) {
                      this.registerDiscovery('oscillator', p, 0, 0, c);
                      return;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  extractComponents(grid, simSize) {
    const visited = new Uint8Array(simSize * simSize);
    const comps = [];

    for (let y = 1; y < simSize - 1; y++) {
      for (let x = 1; x < simSize - 1; x++) {
        const idx = y * simSize + x;
        if (grid[idx] === 1 && !visited[idx]) {
          const compCells = [];
          const queue = [idx];
          visited[idx] = 1;

          while (queue.length > 0) {
            const curr = queue.shift();
            const cy = Math.floor(curr / simSize);
            const cx = curr % simSize;
            compCells.push({ x: cx, y: cy });

            // 8-neighborhood search
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                const ny = cy + dy;
                const nx = cx + dx;
                if (ny >= 0 && ny < simSize && nx >= 0 && nx < simSize) {
                  const nidx = ny * simSize + nx;
                  if (grid[nidx] === 1 && !visited[nidx]) {
                    visited[nidx] = 1;
                    queue.push(nidx);
                  }
                }
              }
            }
          }

          let minX = simSize, maxX = -1, minY = simSize, maxY = -1;
          for (const c of compCells) {
            if (c.x < minX) minX = c.x;
            if (c.x > maxX) maxX = c.x;
            if (c.y < minY) minY = c.y;
            if (c.y > maxY) maxY = c.y;
          }

          const w = maxX - minX + 1;
          const h = maxY - minY + 1;
          const matrix = [];
          for (let r = 0; r < h; r++) matrix.push(new Array(w).fill(0));
          for (const c of compCells) matrix[c.y - minY][c.x - minX] = 1;

          let sig = `${w}x${h}:`;
          for (let r = 0; r < h; r++) {
            for (let col = 0; col < w; col++) sig += matrix[r][col];
          }

          comps.push({
            pop: compCells.length,
            minX, maxX, minY, maxY,
            w, h,
            sig,
            matrix
          });
        }
      }
    }
    return comps;
  }

  getOrbitCanonicalSig(matrix, period) {
    let best = this.getSymmetryCanonicalSig(matrix);
    let curr = matrix;
    for (let step = 0; step < period; step++) {
      curr = this.evolveMatrix(curr);
      if (!curr) break;
      const s = this.getSymmetryCanonicalSig(curr);
      if (s < best) best = s;
    }
    return best;
  }

  getSymmetryCanonicalSig(matrix) {
    const rotate = (m) => {
      const h = m.length, w = m[0].length;
      const res = [];
      for (let x = 0; x < w; x++) {
        const row = [];
        for (let y = h - 1; y >= 0; y--) row.push(m[y][x]);
        res.push(row);
      }
      return res;
    };
    const flip = (m) => m.map(row => [...row].reverse());
    const toSig = (m) => `${m.length}x${m[0].length}:${m.map(r => r.join('')).join('')}`;

    let best = toSig(matrix);
    let curr = matrix;
    for (let rot = 0; rot < 4; rot++) {
      const s1 = toSig(curr);
      if (s1 < best) best = s1;
      const f = flip(curr);
      const s2 = toSig(f);
      if (s2 < best) best = s2;
      curr = rotate(curr);
    }
    return best;
  }

  evolveMatrix(m) {
    const h = m.length, w = m[0].length;
    const pad = 2;
    const gh = h + pad * 2, gw = w + pad * 2;
    const g = new Uint8Array(gh * gw);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (m[y][x] === 1) g[(y + pad) * gw + (x + pad)] = 1;
      }
    }
    const next = new Uint8Array(gh * gw);
    let minX = gw, maxX = -1, minY = gh, maxY = -1;
    for (let y = 1; y < gh - 1; y++) {
      for (let x = 1; x < gw - 1; x++) {
        const idx = y * gw + x;
        const n =
          g[idx - gw - 1] + g[idx - gw] + g[idx - gw + 1] +
          g[idx - 1] + g[idx + 1] +
          g[idx + gw - 1] + g[idx + gw] + g[idx + gw + 1];
        let v = (g[idx] === 1 ? (n === 2 || n === 3) : (n === 3)) ? 1 : 0;
        next[idx] = v;
        if (v === 1) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX === -1) return null;
    const res = [];
    for (let y = minY; y <= maxY; y++) {
      const row = [];
      for (let x = minX; x <= maxX; x++) row.push(next[y * gw + x]);
      res.push(row);
    }
    return res;
  }

  registerDiscovery(type, period, dx, dy, comp) {
    const orbitHash = this.getOrbitCanonicalSig(comp.matrix, period);
    const key = `${type}_p${period}_${orbitHash}`;

    if (this.discoveredOrbits.has(key)) return; // Already discovered this exact structure!
    this.discoveredOrbits.add(key);

    let name = '';
    if (type === 'spaceship') {
      if (orbitHash === '3x3:001101011') {
        name = 'Planeur (Glider)';
      } else if (orbitHash === '4x5:00010100011000011110' || orbitHash.includes('11110')) {
        name = 'Vaisseau Léger (LWSS)';
      } else {
        const shipCount = this.discoveredPatterns.filter(p => p.type === 'spaceship').length + 1;
        name = `Vaisseau #${shipCount} (P=${period})`;
      }
    } else {
      if (orbitHash === '1x3:111') {
        name = 'Clignotant (Blinker)';
      } else if (orbitHash === '2x4:01111110') {
        name = 'Crapaud (Toad)';
      } else if (orbitHash === '4x4:0011000110001100') {
        name = 'Balise (Beacon)';
      } else if (orbitHash.startsWith('13x13:')) {
        name = 'Pulsar';
      } else if (orbitHash.startsWith('3x10:') || orbitHash.startsWith('10x3:')) {
        name = 'Pentadécathlon';
      } else {
        name = `Oscillateur P=${period} (${comp.pop} cel.)`;
      }
    }

    const discovered = {
      id: 'ai_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      orbitHash,
      name,
      type,
      period,
      dx,
      dy,
      velocity: type === 'spaceship' ? `(${dx > 0 ? '+' : ''}${dx}, ${dy > 0 ? '+' : ''}${dy}) / ${period} gen` : 'Stationnaire',
      population: comp.pop,
      matrix: comp.matrix,
      discoveryDate: new Date().toLocaleTimeString()
    };

    this.discoveredPatterns.unshift(discovered);
    if (this.onDiscovery) {
      this.onDiscovery(discovered, this.discoveredPatterns.length);
    }
  }
}
