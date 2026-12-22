/**
 * Generative Audio Engine with Web Audio API
 * - Purely reactive: NO constant background noise/drone
 * - Absolute silence when paused or idle
 * - Gentle crystalline chimes on cell births
 * - Tactile ASMR Water Drop / Bubble pops on user cell drawing
 * - Sub-bass chime on mine detonations
 */
export class GenerativeAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.filterNode = null;
    this.delayNode = null;
    this.feedbackNode = null;
    this.isMuted = true;
    this.volume = 0.3;

    // Musical scale presets
    this.scalePresets = {
      celestial: {
        name: 'Pentatonique Céleste',
        notes: [130.81, 146.83, 164.81, 196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00]
      },
      hirajoshi: {
        name: 'Hirajoshi (Zen)',
        notes: [130.81, 146.83, 155.56, 196.00, 207.65, 261.63, 293.66, 311.13, 392.00, 415.30, 523.25, 587.33, 622.25, 783.99, 830.61]
      },
      synthwave: {
        name: 'Synthwave / Cyber',
        notes: [110.00, 130.81, 146.83, 164.81, 196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 880.00]
      },
      dorian: {
        name: 'Dorien Mystique',
        notes: [146.83, 164.81, 174.61, 196.00, 220.00, 246.94, 261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25, 587.33]
      }
    };

    this.currentScaleKey = 'celestial';
    this.scale = this.scalePresets.celestial.notes;
    this.maxVoicesPerTick = 3;
  }

  init() {
    if (this.ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();

    // Master Lowpass Filter to keep sound warm and soft
    this.filterNode = this.ctx.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.setValueAtTime(1400, this.ctx.currentTime);
    this.filterNode.Q.setValueAtTime(1.0, this.ctx.currentTime);

    // Master Gain
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);

    // Stereo Echo / Soft Delay
    this.delayNode = this.ctx.createDelay();
    this.delayNode.delayTime.setValueAtTime(0.24, this.ctx.currentTime);

    this.feedbackNode = this.ctx.createGain();
    this.feedbackNode.gain.setValueAtTime(0.25, this.ctx.currentTime);

    this.delayNode.connect(this.feedbackNode);
    this.feedbackNode.connect(this.delayNode);

    // Master Routing
    this.filterNode.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    this.delayNode.connect(this.masterGain);
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setScale(key) {
    if (this.scalePresets[key]) {
      this.currentScaleKey = key;
      this.scale = this.scalePresets[key].notes;
    }
  }

  setMuted(muted) {
    this.isMuted = muted;
    if (!this.ctx) return;
    const target = muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (!this.ctx || this.isMuted) return;
    this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  /**
   * Tactile ASMR Water Drop pop (disabled per user request for peaceful silence)
   */
  triggerDrawPop() {
    // Intentionally silent
  }

  triggerNote(normalizedX, normalizedY) {
    if (this.isMuted || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const t = this.ctx.currentTime;
    const scaleIndex = Math.floor((1 - normalizedY) * (this.scale.length - 1));
    const freq = this.scale[Math.max(0, Math.min(this.scale.length - 1, scaleIndex))];

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      const pan = (normalizedX * 2) - 1;
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t);
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    const noteGain = this.ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, t);
    noteGain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);

    osc.connect(noteGain);

    if (panner) {
      noteGain.connect(panner);
      panner.connect(this.filterNode);
      panner.connect(this.delayNode);
    } else {
      noteGain.connect(this.filterNode);
      noteGain.connect(this.delayNode);
    }

    osc.start(t);
    osc.stop(t + 0.4);

    osc.onended = () => {
      osc.disconnect();
      noteGain.disconnect();
      if (panner) panner.disconnect();
    };
  }

  triggerExplosion() {
    if (this.isMuted || !this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.3);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.38);
  }

  processBirths(births, gridWidth, gridHeight, explosions = []) {
    if (this.isMuted) return;
    this.init();

    if (explosions.length > 0) {
      this.triggerExplosion();
    }

    if (births.length === 0) return;

    const sampleCount = Math.min(this.maxVoicesPerTick, births.length);
    const step = Math.max(1, Math.floor(births.length / sampleCount));

    for (let i = 0; i < sampleCount; i++) {
      const birth = births[(i * step) % births.length];
      const nx = birth.x / gridWidth;
      const ny = birth.y / gridHeight;
      this.triggerNote(nx, ny);
    }
  }
}
