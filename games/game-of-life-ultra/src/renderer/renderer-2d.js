/**
 * Enhanced Canvas 2D Renderer
 * Clean visual presentation:
 * - Elastic Pop & Dissolve Cell Animation (Smooth scaling lerp)
 * - Organic Squircles (Rounded corners)
 * - Micro Screen-Shake on explosions (subtle)
 * - Crisp Particle Engine (sparks)
 * - 5 Visual Color Themes
 * - Special Terrain rendering: Walls, Portals, Conveyors, Mines
 */

export const THEMES = {
  cyberpunk: {
    name: 'Cyberpunk',
    bg: '#06080d',
    grid: 'rgba(0, 240, 255, 0.05)',
    trail: 'rgba(157, 78, 221, ',
    newborn: '#00f0ff',
    mature: '#39ff14',
    elder: '#ffb703',
    ancient: '#ff007f'
  },
  matrix: {
    name: 'Matrix Code',
    bg: '#020b05',
    grid: 'rgba(0, 255, 65, 0.06)',
    trail: 'rgba(0, 143, 17, ',
    newborn: '#5aff75',
    mature: '#00ff41',
    elder: '#008f11',
    ancient: '#003b00'
  },
  solar: {
    name: 'Solar Flare',
    bg: '#0d0705',
    grid: 'rgba(255, 106, 0, 0.06)',
    trail: 'rgba(180, 40, 0, ',
    newborn: '#fff176',
    mature: '#ffb300',
    elder: '#ff5722',
    ancient: '#d50000'
  },
  blueprint: {
    name: 'Blueprint',
    bg: '#07162c',
    grid: 'rgba(255, 255, 255, 0.08)',
    trail: 'rgba(30, 144, 255, ',
    newborn: '#ffffff',
    mature: '#64b5f6',
    elder: '#2196f3',
    ancient: '#0d47a1'
  },
  synthwave: {
    name: 'Synthwave 80s',
    bg: '#0f051d',
    grid: 'rgba(255, 0, 128, 0.07)',
    trail: 'rgba(106, 13, 173, ',
    newborn: '#ff77e9',
    mature: '#ff007f',
    elder: '#7928ca',
    ancient: '#4300ff'
  }
};

export class Renderer2D {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.engine = engine;

    // Camera transform
    this.camera = {
      x: 0,
      y: 0,
      zoom: 12,
      minZoom: 1.5,
      maxZoom: 60
    };

    // Camera Shake
    this.shakeMagnitude = 0;

    // Visual options
    this.showHeatmap = true;
    this.showGrid = true;
    this.activeThemeKey = 'cyberpunk';
    this.theme = THEMES.cyberpunk;

    // Animation visual scale buffer for Pop & Dissolve
    this.visualScales = new Float32Array(this.engine.size);

    // Particle system
    this.particles = [];

    // Interactive Stamp preview state
    this.stamp = null;
    this.mouseGridPos = { x: -1, y: -1 };

    // Puzzle Mode overlays
    this.puzzleConfig = null;

    this.resize();
    this.centerCamera();
    window.addEventListener('resize', () => this.resize());
  }

  onGridResized() {
    this.visualScales = new Float32Array(this.engine.size);
    this.centerCamera();
  }

  setTheme(themeKey) {
    if (THEMES[themeKey]) {
      this.activeThemeKey = themeKey;
      this.theme = THEMES[themeKey];
    }
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;
    this.ctx.scale(dpr, dpr);
    this.displayWidth = rect.width;
    this.displayHeight = rect.height;
  }

  centerCamera() {
    this.camera.zoom = Math.min(
      (this.displayWidth * 0.85) / this.engine.width,
      (this.displayHeight * 0.85) / this.engine.height
    );
    this.camera.zoom = Math.max(2, Math.min(24, this.camera.zoom));

    this.camera.x = (this.displayWidth - this.engine.width * this.camera.zoom) / 2;
    this.camera.y = (this.displayHeight - this.engine.height * this.camera.zoom) / 2;
  }

  screenToGrid(sx, sy) {
    const gx = Math.floor((sx - this.camera.x) / this.camera.zoom);
    const gy = Math.floor((sy - this.camera.y) / this.camera.zoom);
    return { x: gx, y: gy };
  }

  gridToScreen(gx, gy) {
    const sx = gx * this.camera.zoom + this.camera.x;
    const sy = gy * this.camera.zoom + this.camera.y;
    return { x: sx, y: sy };
  }

  zoomAt(screenX, screenY, zoomFactor) {
    const oldZoom = this.camera.zoom;
    const newZoom = Math.max(this.camera.minZoom, Math.min(this.camera.maxZoom, oldZoom * zoomFactor));
    if (newZoom === oldZoom) return;

    const gridX = (screenX - this.camera.x) / oldZoom;
    const gridY = (screenY - this.camera.y) / oldZoom;

    this.camera.zoom = newZoom;
    this.camera.x = screenX - gridX * newZoom;
    this.camera.y = screenY - gridY * newZoom;
  }

  setStamp(pattern, rotation = 0) {
    if (!pattern) {
      this.stamp = null;
      return;
    }
    this.stamp = {
      matrix: pattern.matrix,
      name: pattern.name,
      rotation: rotation
    };
  }

  rotateStamp(deltaDegrees = 90) {
    if (!this.stamp) return;
    this.stamp.rotation = (this.stamp.rotation + deltaDegrees) % 360;
  }

  getCellColor(age) {
    const t = this.theme;
    if (age <= 2) return t.newborn;
    if (age <= 8) return t.mature;
    if (age <= 25) return t.elder;
    return t.ancient;
  }

  spawnBirthSparks(births) {
    const sample = Math.min(5, births.length);
    for (let i = 0; i < sample; i++) {
      const b = births[Math.floor(Math.random() * births.length)];
      this.particles.push({
        gx: b.x + 0.5,
        gy: b.y + 0.5,
        vx: (Math.random() - 0.5) * 1.2,
        vy: (Math.random() - 0.5) * 1.2,
        life: 1.0,
        decay: 0.045 + Math.random() * 0.03,
        color: this.theme.newborn,
        size: 1.8 + Math.random() * 1.5
      });
    }
  }

  spawnExplosion(x, y) {
    this.shakeMagnitude = 4.0; // subtle shake

    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.0 + Math.random() * 2.8;
      this.particles.push({
        gx: x + 0.5,
        gy: y + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        decay: 0.03 + Math.random() * 0.02,
        color: Math.random() < 0.5 ? '#ff0055' : '#ffb700',
        size: 2.5 + Math.random() * 2.5
      });
    }
  }

  updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.gx += p.vx * 0.15;
      p.gy += p.vy * 0.15;
      p.life -= p.decay;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  /**
   * Main Render Method
   */
  render() {
    const ctx = this.ctx;
    const dw = this.displayWidth;
    const dh = this.displayHeight;
    const zoom = this.camera.zoom;
    const engine = this.engine;
    const theme = this.theme;

    // Apply Screen Shake
    let camX = this.camera.x;
    let camY = this.camera.y;
    if (this.shakeMagnitude > 0.05) {
      camX += (Math.random() - 0.5) * this.shakeMagnitude;
      camY += (Math.random() - 0.5) * this.shakeMagnitude;
      this.shakeMagnitude *= 0.85;
    }

    // 1. Clear background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, dw, dh);

    // Visible bounding box culling
    const startX = Math.max(0, Math.floor(-camX / zoom));
    const startY = Math.max(0, Math.floor(-camY / zoom));
    const endX = Math.min(engine.width, Math.ceil((dw - camX) / zoom));
    const endY = Math.min(engine.height, Math.ceil((dh - camY) / zoom));

    // 2. Heatmap Trails
    if (this.showHeatmap) {
      for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
          if (engine.getCell(x, y) === 0) {
            const heat = engine.getCellHeat(x, y);
            if (heat > 0.05) {
              const px = camX + x * zoom;
              const py = camY + y * zoom;
              ctx.fillStyle = `${theme.trail}${heat * 0.35})`;
              ctx.fillRect(px, py, zoom, zoom);
            }
          }
        }
      }
    }

    // 3. Dynamic Grid Lines
    if (this.showGrid && zoom >= 5) {
      ctx.strokeStyle = theme.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const gridLeft = camX + startX * zoom;
      const gridRight = camX + endX * zoom;
      const gridTop = camY + startY * zoom;
      const gridBottom = camY + endY * zoom;

      for (let x = startX; x <= endX; x++) {
        const px = Math.floor(camX + x * zoom) + 0.5;
        ctx.moveTo(px, gridTop);
        ctx.lineTo(px, gridBottom);
      }
      for (let y = startY; y <= endY; y++) {
        const py = Math.floor(camY + y * zoom) + 0.5;
        ctx.moveTo(gridLeft, py);
        ctx.lineTo(gridRight, py);
      }
      ctx.stroke();
    }

    // Border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(camX, camY, engine.width * zoom, engine.height * zoom);

    // 4. Special Terrain: Conveyors, Walls, Mines
    const time = performance.now() * 0.003;

    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const idx = y * engine.width + x;
        const px = camX + x * zoom;
        const py = camY + y * zoom;

        // Conveyors
        const conv = engine.conveyors[idx];
        if (conv > 0) {
          ctx.fillStyle = 'rgba(0, 240, 255, 0.15)';
          ctx.fillRect(px, py, zoom, zoom);
          if (zoom >= 8) {
            ctx.fillStyle = '#00f0ff';
            ctx.font = `${Math.floor(zoom * 0.7)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const arrow = conv === 1 ? '↑' : conv === 2 ? '→' : conv === 3 ? '↓' : '←';
            ctx.fillText(arrow, px + zoom / 2, py + zoom / 2);
          }
        }

        // Unbreakable Walls
        if (engine.walls[idx] === 1) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px, py, zoom, zoom);
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 1, py + 1, zoom - 2, zoom - 2);
          if (zoom >= 8) {
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + zoom, py + zoom);
            ctx.stroke();
          }
        }

        // Radioactive Hotzones
        if (engine.radioactive && engine.radioactive[idx] === 1) {
          const radioPulse = 0.14 + 0.08 * Math.sin(time * 3 + x * 0.2);
          ctx.fillStyle = `rgba(57, 255, 20, ${radioPulse})`;
          ctx.fillRect(px, py, zoom, zoom);
          if (zoom >= 9) {
            ctx.fillStyle = 'rgba(57, 255, 20, 0.75)';
            ctx.font = `${Math.floor(zoom * 0.55)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('☢️', px + zoom / 2, py + zoom / 2);
          }
        }

        // Mines
        if (engine.mines[idx] === 1) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 3);
          ctx.fillStyle = `rgba(255, 0, 85, ${0.4 + pulse * 0.4})`;
          ctx.fillRect(px + 1, py + 1, zoom - 2, zoom - 2);
          ctx.strokeStyle = '#ff0055';
          ctx.strokeRect(px + 1, py + 1, zoom - 2, zoom - 2);
          if (zoom >= 8) {
            ctx.fillStyle = '#fff';
            ctx.font = `${Math.floor(zoom * 0.6)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('💣', px + zoom / 2, py + zoom / 2);
          }
        }
      }
    }

    // Render Portals
    for (const portal of engine.portals) {
      const renderPortalEndpoint = (pos, color, label) => {
        const px = camX + pos.x * zoom;
        const py = camY + pos.y * zoom;
        const radius = (zoom / 2) * (0.8 + 0.2 * Math.sin(time * 4));

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px + zoom / 2, py + zoom / 2, radius, 0, Math.PI * 2);
        ctx.fill();

        if (zoom >= 10) {
          ctx.fillStyle = '#fff';
          ctx.font = `bold ${Math.floor(zoom * 0.5)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, px + zoom / 2, py + zoom / 2);
        }
      };

      renderPortalEndpoint(portal.a, 'rgba(0, 240, 255, 0.7)', 'A');
      renderPortalEndpoint(portal.b, 'rgba(157, 78, 221, 0.7)', 'B');
    }

    // 5. Puzzle Overlays
    if (this.puzzleConfig) {
      const { placementZone, targetZone, targetHit } = this.puzzleConfig;

      if (placementZone) {
        const pzX = camX + placementZone.x * zoom;
        const pzY = camY + placementZone.y * zoom;
        const pzW = placementZone.w * zoom;
        const pzH = placementZone.h * zoom;

        ctx.fillStyle = 'rgba(57, 255, 20, 0.08)';
        ctx.fillRect(pzX, pzY, pzW, pzH);
        ctx.strokeStyle = 'rgba(57, 255, 20, 0.7)';
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(pzX, pzY, pzW, pzH);
        ctx.setLineDash([]);
      }

      if (targetZone) {
        const tzX = camX + targetZone.x * zoom;
        const tzY = camY + targetZone.y * zoom;
        const tzW = targetZone.w * zoom;
        const tzH = targetZone.h * zoom;

        const targetColor = targetHit ? 'rgba(57, 255, 20, 0.8)' : 'rgba(255, 0, 119, 0.8)';
        ctx.fillStyle = targetHit ? 'rgba(57, 255, 20, 0.25)' : 'rgba(255, 0, 119, 0.15)';
        ctx.fillRect(tzX, tzY, tzW, tzH);
        ctx.strokeStyle = targetColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(tzX, tzY, tzW, tzH);

        ctx.beginPath();
        ctx.moveTo(tzX + tzW / 2, tzY);
        ctx.lineTo(tzX + tzW / 2, tzY + tzH);
        ctx.moveTo(tzX, tzY + tzH / 2);
        ctx.lineTo(tzX + tzW, tzY + tzH / 2);
        ctx.stroke();
      }
    }

    // 6. Living Cells with Smooth Pop & Dissolve Animation and Organic Squircles
    const padding = zoom > 6 ? 1.5 : 0;
    const baseCellSize = Math.max(1, zoom - padding * 2);

    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const idx = y * engine.width + x;
        const state = engine.getCell(x, y);

        // Smooth spring scale interpolation
        const targetScale = state === 1 ? 1.0 : 0.0;
        this.visualScales[idx] += (targetScale - this.visualScales[idx]) * 0.28;
        const scale = this.visualScales[idx];

        if (scale > 0.03) {
          const age = engine.getCellAge(x, y);
          const color = this.getCellColor(age);

          const size = baseCellSize * scale;
          const centerX = camX + x * zoom + zoom / 2;
          const centerY = camY + y * zoom + zoom / 2;
          const px = centerX - size / 2;
          const py = centerY - size / 2;

          ctx.fillStyle = color;

          // Render squircle with rounded corners if large enough
          if (zoom > 7 && typeof ctx.roundRect === 'function') {
            const radius = Math.min(size / 2, Math.max(2, size * 0.25));
            ctx.beginPath();
            ctx.roundRect(px, py, size, size, radius);
            ctx.fill();
          } else {
            ctx.fillRect(px, py, size, size);
          }

          // Subtle specular core highlight on zoom
          if (zoom > 10 && scale > 0.7) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
            const hlSize = Math.max(1, size * 0.45);
            ctx.fillRect(px + 1.5, py + 1.5, hlSize, hlSize);
          }
        }
      }
    }

    // 7. Particle Sparks Rendering
    this.updateParticles();
    for (const p of this.particles) {
      const px = camX + p.gx * zoom;
      const py = camY + p.gy * zoom;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // 8. Stamp Tool Holographic Preview
    if (this.stamp && this.mouseGridPos.x >= 0 && this.mouseGridPos.y >= 0) {
      const rotated = engine.rotateMatrix(this.stamp.matrix, this.stamp.rotation);
      const patH = rotated.length;
      const patW = rotated[0].length;
      const startGx = this.mouseGridPos.x;
      const startGy = this.mouseGridPos.y;

      ctx.fillStyle = 'rgba(0, 240, 255, 0.45)';
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.8)';
      ctx.lineWidth = 1;

      for (let py = 0; py < patH; py++) {
        for (let px = 0; px < patW; px++) {
          if (rotated[py][px] === 1) {
            const gx = startGx + px;
            const gy = startGy + py;
            if (gx >= 0 && gx < engine.width && gy >= 0 && gy < engine.height) {
              const spx = camX + gx * zoom;
              const spy = camY + gy * zoom;
              ctx.fillRect(spx, spy, zoom, zoom);
              ctx.strokeRect(spx, spy, zoom, zoom);
            }
          }
        }
      }
    }
  }
}
