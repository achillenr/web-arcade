/**
 * Solitaire Klondike - Moteur Audio Procédural
 * Synthèse en temps réel via l'API Web Audio (aucun fichier son externe requis).
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolitaireAudio = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.35; // Volume général modéré et agréable
      this.loadSettings();
    }

    /**
     * Initialise ou réactive le contexte audio sur interaction utilisateur
     */
    _initContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    loadSettings() {
      try {
        const saved = localStorage.getItem('solitaire_sound_muted');
        if (saved !== null) {
          this.muted = JSON.parse(saved);
        }
      } catch (e) {}
    }

    saveSettings() {
      try {
        localStorage.setItem('solitaire_sound_muted', JSON.stringify(this.muted));
      } catch (e) {}
    }

    toggleMute() {
      this.muted = !this.muted;
      this.saveSettings();
      return this.muted;
    }

    isMuted() {
      return this.muted;
    }

    /**
     * Bruit blanc filtré pour simuler le frottement d'une carte
     */
    _createNoiseBuffer(duration) {
      if (!this.ctx) return null;
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    /**
     * Bruissement doux de carte distribuée ou glissée
     */
    playDeal() {
      if (this.muted) return;
      this._initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const duration = 0.12;

      const buffer = this._createNoiseBuffer(duration);
      if (!buffer) return;

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(800, now);
      filter.frequency.exponentialRampToValueAtTime(300, now + duration);
      filter.Q.setValueAtTime(3.0, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(this.volume * 0.4, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start(now);
      noise.stop(now + duration);
    }

    /**
     * Bruit sec et net de retournement d'une carte (Flip)
     */
    playFlip() {
      if (this.muted) return;
      this._initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;

      // Clic court haute fréquence
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.06);

      gain.gain.setValueAtTime(this.volume * 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.06);

      // Composante de frottement doux
      this.playDeal();
    }

    /**
     * Impact feutré lors de la pose d'une carte sur le tapis
     */
    playPlace() {
      if (this.muted) return;
      this._initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.07);

      gain.gain.setValueAtTime(this.volume * 0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.07);
    }

    /**
     * Carillon mélodieux lors de l'envoi d'une carte vers la fondation
     * La hauteur augmente avec le rang de la carte (As = aigu doux, Roi = apogée)
     */
    playFoundation(rank = 1) {
      if (this.muted) return;
      this._initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      // Gamme pentatonique harmonieuse
      const baseFreq = 523.25; // Do5 (C5)
      const semitones = (rank - 1) * 2;
      const freq = baseFreq * Math.pow(2, semitones / 12);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(this.volume * 0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.28);
    }

    /**
     * Petit son discret d'action impossible
     */
    playError() {
      if (this.muted) return;
      this._initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.setValueAtTime(110, now + 0.06);

      gain.gain.setValueAtTime(this.volume * 0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.12);
    }

    /**
     * Fanfare triomphante lors d'une victoire
     */
    playWin() {
      if (this.muted) return;
      this._initContext();
      if (!this.ctx) return;

      const notes = [
        { f: 523.25, d: 0.15 }, // C5
        { f: 659.25, d: 0.15 }, // E5
        { f: 783.99, d: 0.15 }, // G5
        { f: 1046.50, d: 0.35 }, // C6
        { f: 880.00, d: 0.15 }, // A5
        { f: 1046.50, d: 0.55 } // C6 final
      ];

      let startTime = this.ctx.currentTime + 0.05;
      notes.forEach(n => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.f, startTime);

        gain.gain.setValueAtTime(this.volume * 0.45, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + n.d);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + n.d);

        startTime += n.d * 0.85;
      });
    }

    /**
     * Série rapide de bruissements simulant le mélange du paquet
     */
    playShuffle() {
      if (this.muted) return;
      for (let i = 0; i < 5; i++) {
        setTimeout(() => this.playDeal(), i * 45);
      }
    }
  }

  return new SoundEngine();
});
