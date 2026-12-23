/**
 * Motor de audio chiptune 16-bit (Web Audio API, sin dependencias externas).
 * Genera música arcade estilo shonen manga + efectos de combate.
 */
export class RetroMangaAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmMode = 'none';
    this.step = 0;

    try {
      this.muted = localStorage.getItem('rms_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('rms_muted', this.muted ? '1' : '0');
    } catch {
      // Ignore storage failures
    }
    if (this.muted) {
      this.stopBgm();
    } else if (this.bgmMode !== 'none') {
      const mode = this.bgmMode;
      this.bgmMode = 'none';
      this.startBgm(mode);
    }
    return this.muted;
  }

  tone(freq, duration, type = 'square', gainVal = 0.09, slideTo = null, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise(duration, gainVal = 0.08, highpass = 600, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpass, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  play(sfx) {
    if (this.muted) return;
    switch (sfx) {
      case 'uiMove':
        this.tone(540, 0.045, 'square', 0.05, 680);
        break;
      case 'uiConfirm':
        this.tone(523, 0.06, 'square', 0.07);
        this.tone(784, 0.11, 'square', 0.07, null, 0.06);
        break;
      case 'hitLight':
        this.noise(0.055, 0.1, 900);
        this.tone(240, 0.07, 'square', 0.08, 90);
        break;
      case 'hitHeavy':
        this.noise(0.11, 0.14, 350);
        this.tone(180, 0.13, 'sawtooth', 0.12, 48);
        this.tone(95, 0.14, 'triangle', 0.12, 35);
        break;
      case 'jump':
        this.tone(210, 0.12, 'triangle', 0.08, 520);
        break;
      case 'dash':
        this.noise(0.08, 0.07, 1800);
        this.tone(420, 0.08, 'triangle', 0.06, 180);
        break;
      case 'bark':
        this.tone(360, 0.06, 'sawtooth', 0.1, 610);
        this.tone(520, 0.09, 'sawtooth', 0.1, 210, 0.05);
        break;
      case 'playerHurt':
        this.tone(220, 0.14, 'sawtooth', 0.1, 75);
        this.noise(0.08, 0.09, 500);
        break;
      case 'ko':
        this.noise(0.22, 0.16, 220);
        this.tone(320, 0.25, 'sawtooth', 0.12, 55);
        this.tone(140, 0.28, 'square', 0.1, 40, 0.04);
        break;
      case 'pickup':
        this.tone(587, 0.06, 'square', 0.07);
        this.tone(880, 0.08, 'square', 0.07, null, 0.055);
        this.tone(1174, 0.13, 'square', 0.07, null, 0.11);
        break;
      case 'assist':
        this.tone(440, 0.06, 'square', 0.08);
        this.tone(659, 0.06, 'square', 0.08, null, 0.05);
        this.tone(987, 0.14, 'square', 0.09, null, 0.1);
        break;
      case 'superCutIn':
        // Dramatic manga flash chord!
        this.tone(293.66, 0.12, 'sawtooth', 0.09);
        this.tone(440, 0.12, 'square', 0.09, null, 0.04);
        this.tone(587.33, 0.18, 'square', 0.1, null, 0.08);
        this.tone(880, 0.32, 'sawtooth', 0.11, 1174, 0.13);
        this.noise(0.18, 0.12, 1200, 0.08);
        break;
      case 'stageClear': {
        const notes = [523, 659, 784, 1046];
        notes.forEach((n, idx) => {
          this.tone(n, 0.15, 'square', 0.08, null, idx * 0.11);
        });
        break;
      }
      case 'gameOver': {
        const notes = [392, 349, 311, 261];
        notes.forEach((n, idx) => {
          this.tone(n, 0.2, 'sawtooth', 0.08, null, idx * 0.18);
        });
        break;
      }
      default:
        break;
    }
  }

  startBgm(mode = 'battle') {
    if (this.bgmMode === mode && this.bgmTimer) return;
    this.stopBgm();
    this.bgmMode = mode;
    if (this.muted) return;

    // 16-step shonen arcade loop (D minor / A minor pentatonic drive)
    const battleLead = [
      440, 0, 523, 587, 659, 0, 587, 523,
      440, 392, 440, 523, 587, 0, 659, 784,
      880, 0, 784, 659, 587, 0, 523, 587,
      659, 587, 523, 440, 392, 440, 523, 0,
    ];
    const battleBass = [
      110, 110, 110, 130, 146, 146, 130, 110,
      87, 87, 98, 98, 110, 110, 130, 146,
      110, 110, 130, 146, 164, 164, 146, 130,
      98, 98, 87, 87, 82, 98, 110, 110,
    ];

    const bossLead = [
      587, 622, 587, 523, 440, 0, 587, 622,
      698, 622, 587, 523, 440, 392, 440, 0,
      784, 0, 698, 622, 587, 523, 440, 523,
      587, 622, 698, 784, 880, 0, 784, 698,
    ];
    const bossBass = [
      146, 146, 155, 146, 130, 130, 110, 130,
      146, 146, 174, 155, 146, 130, 110, 98,
      146, 146, 155, 146, 130, 110, 98, 110,
      130, 130, 146, 155, 174, 174, 155, 146,
    ];

    const intervalMs = mode === 'boss' ? 128 : 150;
    this.step = 0;

    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.step % 32;
      const lead = mode === 'boss' ? bossLead[idx] : battleLead[idx];
      const bass = mode === 'boss' ? bossBass[idx] : battleBass[idx];

      if (lead > 0) {
        this.tone(lead, 0.11, 'square', 0.032);
      }
      if (bass > 0) {
        this.tone(bass, 0.12, 'triangle', 0.048);
      }
      if (idx % 4 === 0) {
        this.tone(90, 0.07, 'triangle', 0.05, 38);
      }
      if (idx % 4 === 2) {
        this.noise(0.04, 0.032, 1600);
      }
      this.step += 1;
    }, intervalMs);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmMode = 'none';
  }
}
