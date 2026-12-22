/**
 * Solitaire Klondike - Animation Culte de Victoire
 * Recrée la légendaire cascade de cartes rebondissantes avec traînées physiques
 * inspirée du Solitaire Windows, enrichie d'une pluie de confettis.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolitaireWinAnimation = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class WinAnimationController {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.animId = null;
      this.activeCards = [];
      this.cardQueue = [];
      this.cardImages = {};
      this.isRunning = false;
      this.lastSpawnTime = 0;
      this.spawnInterval = 280; // ms entre chaque carte
      this.onComplete = null;
    }

    /**
     * Initialise le canvas
     */
    _setupCanvas() {
      if (!this.canvas) {
        this.canvas = document.getElementById('win-canvas');
        if (!this.canvas) {
          this.canvas = document.createElement('canvas');
          this.canvas.id = 'win-canvas';
          this.canvas.className = 'win-canvas';
          document.body.appendChild(this.canvas);
        }
      }

      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }

    /**
     * Pré-dessine une carte sur un canvas temporaire pour un rendu rapide
     */
    _cacheCardCanvas(card, width, height) {
      const key = `${card.suit}-${card.rank}`;
      if (this.cardImages[key]) return this.cardImages[key];

      const offscreen = document.createElement('canvas');
      offscreen.width = width;
      offscreen.height = height;
      const oCtx = offscreen.getContext('2d');

      // Fond blanc avec bordure arrondie
      const radius = 6;
      oCtx.fillStyle = '#ffffff';
      oCtx.beginPath();
      oCtx.moveTo(radius, 0);
      oCtx.lineTo(width - radius, 0);
      oCtx.quadraticCurveTo(width, 0, width, radius);
      oCtx.lineTo(width, height - radius);
      oCtx.quadraticCurveTo(width, height, width - radius, height);
      oCtx.lineTo(radius, height);
      oCtx.quadraticCurveTo(0, height, 0, height - radius);
      oCtx.lineTo(0, radius);
      oCtx.quadraticCurveTo(0, 0, radius, 0);
      oCtx.closePath();
      oCtx.fill();

      // Bordure
      oCtx.strokeStyle = '#2c3e50';
      oCtx.lineWidth = 1.5;
      oCtx.stroke();

      // Texte et enseigne
      const isRed = (card.suit === 'hearts' || card.suit === 'diamonds');
      oCtx.fillStyle = isRed ? '#e53935' : '#1e293b';
      oCtx.font = `bold ${Math.round(width * 0.22)}px "Segoe UI", system-ui, sans-serif`;
      oCtx.textAlign = 'left';
      oCtx.textBaseline = 'top';

      const symbol = card.symbol || (card.suit === 'hearts' ? '♥' : card.suit === 'diamonds' ? '♦' : card.suit === 'clubs' ? '♣' : '♠');
      const label = card.label || String(card.rank);

      // Index coin haut-gauche
      oCtx.fillText(label, 6, 6);
      oCtx.font = `${Math.round(width * 0.18)}px "Segoe UI", system-ui, sans-serif`;
      oCtx.fillText(symbol, 6, Math.round(width * 0.26));

      // Symbole central
      oCtx.font = `${Math.round(width * 0.46)}px "Segoe UI", system-ui, sans-serif`;
      oCtx.textAlign = 'center';
      oCtx.textBaseline = 'middle';
      oCtx.fillText(symbol, width / 2, height / 2);

      this.cardImages[key] = offscreen;
      return offscreen;
    }

    /**
     * Démarre la cascade de cartes
     */
    start(foundationsState, foundationElements) {
      this.stop();
      this._setupCanvas();
      this.isRunning = true;
      this.canvas.style.display = 'block';

      // Efface le canvas au lancement
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      // Détermine la taille des cartes
      const firstEl = foundationElements && foundationElements[0];
      const rect = firstEl ? firstEl.getBoundingClientRect() : { width: 90, height: 126 };
      const cardWidth = Math.round(rect.width) || 90;
      const cardHeight = Math.round(rect.height) || 126;

      // Construction de la file de cartes à lancer : Rois en premier jusqu'aux As
      this.cardQueue = [];
      for (let rank = 13; rank >= 1; rank--) {
        for (let fIdx = 0; fIdx < 4; fIdx++) {
          const pile = foundationsState[fIdx];
          const card = pile.find(c => c.rank === rank) || { suit: ['hearts', 'spades', 'diamonds', 'clubs'][fIdx], rank, symbol: '♠', label: String(rank) };
          const fEl = foundationElements && foundationElements[fIdx];
          const startRect = fEl ? fEl.getBoundingClientRect() : { left: 100 + fIdx * 110, top: 80 };

          this.cardQueue.push({
            card,
            startX: startRect.left,
            startY: startRect.top,
            width: cardWidth,
            height: cardHeight,
            cache: this._cacheCardCanvas(card, cardWidth, cardHeight)
          });
        }
      }

      this.activeCards = [];
      this.lastSpawnTime = performance.now();

      // Confettis festifs
      this._launchConfetti();

      // Boucle d'animation principale
      const loop = (time) => {
        if (!this.isRunning) return;
        this._update(time);
        this.animId = requestAnimationFrame(loop);
      };

      this.animId = requestAnimationFrame(loop);
    }

    _spawnCard(item) {
      // Vitesse horizontale aléatoire : gauche ou droite avec impulsion vive
      const dir = Math.random() > 0.5 ? 1 : -1;
      const vx = dir * (2.5 + Math.random() * 5.5);
      const vy = -(1.5 + Math.random() * 4.0); // Léger saut initial vers le haut

      this.activeCards.push({
        ...item,
        x: item.startX,
        y: item.startY,
        vx,
        vy,
        gravity: 0.58,
        bounceCoeff: 0.82
      });
    }

    _update(time) {
      // Vérifie si on doit libérer la carte suivante
      if (this.cardQueue.length > 0 && (time - this.lastSpawnTime > this.spawnInterval)) {
        const next = this.cardQueue.shift();
        this._spawnCard(next);
        this.lastSpawnTime = time;
      }

      const floorY = this.canvas.height;

      // Mise à jour de chaque carte active
      for (let i = 0; i < this.activeCards.length; i++) {
        const c = this.activeCards[i];

        // Physique : vitesse et gravité
        c.vy += c.gravity;
        c.x += c.vx;
        c.y += c.vy;

        // Rebond au sol
        if (c.y + c.height >= floorY) {
          c.y = floorY - c.height;
          c.vy = -c.vy * c.bounceCoeff;

          // Ajout d'une petite variation dynamique
          c.vx += (Math.random() - 0.5) * 0.4;
        }

        // DESSIN SANS EFFACEMENT DU CANVAS : Effet classique des traînées !
        this.ctx.drawImage(c.cache, Math.round(c.x), Math.round(c.y), c.width, c.height);
      }

      // Nettoyage des cartes sorties de l'écran par les côtés
      this.activeCards = this.activeCards.filter(c => {
        return c.x > -c.width * 2 && c.x < this.canvas.width + c.width * 2;
      });
    }

    /**
     * Petite pluie de confettis modernes pour accompagner la victoire
     */
    _launchConfetti() {
      const colors = ['#ffd700', '#ff3838', '#2ed573', '#1e90ff', '#ff9f43', '#ffffff'];
      const particles = [];
      const count = 75;

      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * this.canvas.width,
          y: -20 - Math.random() * 200,
          vx: (Math.random() - 0.5) * 3,
          vy: 2 + Math.random() * 4,
          size: 5 + Math.random() * 7,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * 360,
          rotSpeed: (Math.random() - 0.5) * 8
        });
      }

      const confettiLoop = () => {
        if (!this.isRunning) return;
        particles.forEach(p => {
          p.x += p.vx;
          p.y += p.vy;
          p.rotation += p.rotSpeed;

          this.ctx.save();
          this.ctx.translate(p.x, p.y);
          this.ctx.rotate((p.rotation * Math.PI) / 180);
          this.ctx.fillStyle = p.color;
          this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          this.ctx.restore();
        });

        // Continue tant qu'il y a des confettis visibles
        const alive = particles.some(p => p.y < this.canvas.height);
        if (alive && this.isRunning) {
          requestAnimationFrame(confettiLoop);
        }
      };

      requestAnimationFrame(confettiLoop);
    }

    /**
     * Arrête l'animation et cache le canvas
     */
    stop() {
      this.isRunning = false;
      if (this.animId) {
        cancelAnimationFrame(this.animId);
        this.animId = null;
      }
      if (this.canvas) {
        this.canvas.style.display = 'none';
        if (this.ctx) {
          this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
      }
      this.activeCards = [];
      this.cardQueue = [];
    }
  }

  return new WinAnimationController();
});
