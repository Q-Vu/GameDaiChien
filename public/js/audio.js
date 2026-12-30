/*
 * NEXUS PULSE - Procedural Web Audio SFX Synthesizer
 * Zero external audio assets required; crisp, responsive futuristic sounds.
 */
(function (root) {
  'use strict';

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastHealSound = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(m) {
      this.muted = !!m;
    }

    tone(freqStart, freqEnd, dur, type, vol, delay) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
      }
      gain.gain.setValueAtTime(vol || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }

    shoot(arch, distanceScale) {
      const vol = 0.065 * (distanceScale || 1);
      if (vol < 0.008) return;
      if (arch === 'striker') {
        this.tone(720, 260, 0.08, 'triangle', vol);
      } else if (arch === 'medic') {
        this.tone(540, 320, 0.09, 'sine', vol * 0.9);
      } else {
        this.tone(420, 140, 0.11, 'sawtooth', vol * 0.75);
      }
    }

    hit(isShield) {
      if (isShield) {
        this.tone(860, 1200, 0.05, 'triangle', 0.045);
      } else {
        this.tone(240, 95, 0.065, 'square', 0.04);
      }
    }

    shieldBreak() {
      this.tone(980, 180, 0.22, 'sawtooth', 0.07);
      this.tone(620, 110, 0.26, 'triangle', 0.06, 0.03);
    }

    heal() {
      const now = performance.now();
      if (now - this.lastHealSound < 240) return;
      this.lastHealSound = now;
      this.tone(520, 780, 0.12, 'sine', 0.045);
    }

    revive() {
      this.tone(440, 660, 0.14, 'triangle', 0.09, 0);
      this.tone(554, 880, 0.16, 'triangle', 0.09, 0.08);
      this.tone(659, 1108, 0.26, 'sine', 0.1, 0.16);
    }

    ko() {
      this.tone(180, 48, 0.28, 'sawtooth', 0.11);
      this.tone(360, 90, 0.2, 'triangle', 0.07, 0.04);
    }

    dash() {
      this.tone(260, 560, 0.09, 'sine', 0.06);
      this.tone(520, 180, 0.11, 'triangle', 0.04, 0.03);
    }

    nova() {
      this.tone(140, 520, 0.14, 'sawtooth', 0.1);
      this.tone(520, 65, 0.48, 'sawtooth', 0.11, 0.1);
      this.tone(880, 220, 0.4, 'sine', 0.08, 0.1);
    }

    pactFormed() {
      this.tone(523, 523, 0.15, 'sine', 0.09, 0);
      this.tone(659, 659, 0.15, 'sine', 0.09, 0.09);
      this.tone(784, 1046, 0.32, 'triangle', 0.1, 0.18);
    }

    betrayal() {
      this.tone(340, 140, 0.16, 'sawtooth', 0.12, 0);
      this.tone(280, 95, 0.28, 'sawtooth', 0.12, 0.12);
    }

    pickup() {
      this.tone(660, 990, 0.11, 'sine', 0.055);
    }

    victory() {
      [523, 659, 784, 1046].forEach((f, idx) => {
        this.tone(f, f * 1.02, 0.28, 'triangle', 0.09, idx * 0.11);
      });
    }
  }

  root.SoundFX = SoundFX;
})(window);
