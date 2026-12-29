(() => {
  'use strict';

  /* ========================================================================
     CONSTANTS & TETROMINO DEFINITIONS (SRS Standard)
     ======================================================================== */
  const COLS = 10;
  const ROWS = 20;
  const MAX_SPEED = 99;
  const LINES_PER_LEVEL = 5; // 5 lines per speed level; clear 5 lines at Speed 99 to beat the game!
  const MAX_LOCK_MOVES = 15;

  const PIECE_TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

  const SHAPES = {
    I: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    O: [
      [1, 1],
      [1, 1],
    ],
    T: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    S: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    Z: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    J: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    L: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
  };

  // Retro backlit color palette (used in "color" LCD mode)
  const COLOR_PALETTE = {
    I: '#43d9e6',
    O: '#f4d35e',
    T: '#c77dff',
    S: '#57cc99',
    Z: '#ff5d73',
    J: '#4ea8de',
    L: '#f79256',
  };

  // SRS wall kick offsets
  const KICKS_JLSTZ = {
    '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  };

  const KICKS_I = {
    '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  };

  const THEMES = ['obsidian', 'industrial', 'nordic'];
  const THEME_LABELS = {
    obsidian: '版本 B・競技黑金',
    industrial: '版本 A・霧銀鈦金',
    nordic: '版本 C・北歐陶瓷',
  };
  const THEME_META_COLORS = {
    obsidian: '#0c0f13',
    industrial: '#14171c',
    nordic: '#17221f',
  };
  const THEME_PALETTES = {
    obsidian: {
      I: '#29d3e8', O: '#f2c94c', T: '#b565f2', S: '#38d97c', Z: '#f24e62', J: '#3b82f6', L: '#f5862e',
    },
    industrial: {
      I: '#d8f3ff', O: '#ffd000', T: '#9aa4b2', S: '#00d97e', Z: '#ff3b1f', J: '#2563eb', L: '#ff7a00',
    },
    nordic: {
      I: '#8fc9b8', O: '#f0d9a8', T: '#c4a3c7', S: '#6fa87b', Z: '#de7c6d', J: '#7da5c9', L: '#e8a46c',
    },
  };

  /* ========================================================================
     RETRO WEB AUDIO SYNTHESIZER — 3 Childhood Sound Packs + OFF
     Mode 1 ('8bit'):   紅白機 / Game Boy 8-Bit 脈衝波 + 雜訊打擊
     Mode 2 ('brick'):  9999合一掌上型俄羅斯方塊 壓電蜂鳴器
     Mode 3 ('arcade'): 90年代大型機台 FM 合成 / TGM 街機感
     Mode 4 ('off'):    靜音 OFF
     ======================================================================== */
  const SOUND_MODES = ['8bit', 'brick', 'arcade', 'off'];
  const SOUND_META = {
    '8bit': { btn: 'SFX 1', hud: '♪ 1', toast: '音效 1：經典 8-Bit（紅白機 / GB）' },
    'brick': { btn: 'SFX 2', hud: '♪ 2', toast: '音效 2：懷舊蜂鳴（9999合一掌機）' },
    'arcade': { btn: 'SFX 3', hud: '♪ 3', toast: '音效 3：大型機台（街機 FM 合成）' },
    'off': { btn: 'MUTE', hud: '♪ OFF', toast: '音效：靜音 OFF' },
  };

  class RetroAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      const saved = localStorage.getItem('pt99_sound_mode');
      if (saved && SOUND_MODES.includes(saved)) {
        this.mode = saved;
      } else {
        this.mode = localStorage.getItem('pt99_sound') === '0' ? 'off' : '8bit';
      }
    }

    get enabled() {
      return this.mode !== 'off';
    }

    get meta() {
      return SOUND_META[this.mode] || SOUND_META['8bit'];
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          if (this.ctx.createDynamicsCompressor) {
            const comp = this.ctx.createDynamicsCompressor();
            comp.threshold.setValueAtTime(-12, this.ctx.currentTime);
            comp.knee.setValueAtTime(12, this.ctx.currentTime);
            comp.ratio.setValueAtTime(6, this.ctx.currentTime);
            comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
            comp.release.setValueAtTime(0.12, this.ctx.currentTime);
            comp.connect(this.ctx.destination);
            this.out = comp;
          } else {
            this.out = this.ctx.destination;
          }
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    cycle() {
      const idx = SOUND_MODES.indexOf(this.mode);
      this.mode = SOUND_MODES[(idx + 1) % SOUND_MODES.length];
      localStorage.setItem('pt99_sound_mode', this.mode);
      if (this.enabled) {
        this.unlock();
        this.preview();
      }
      return this.meta;
    }

    // Standard oscillator with optional frequency glide
    tone(freq, duration, type = 'square', gainVal = 0.07, delay = 0, endFreq = null) {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(gain);
      gain.connect(this.out || this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.015);
    }

    // Sharp piezo square burst with flat hold envelope (Brick Game 9999-in-1 feel)
    piezo(freq, duration, gainVal = 0.075, delay = 0) {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.min(3600, freq * 1.15), now);
      filter.Q.setValueAtTime(2.0, now);

      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.setValueAtTime(gainVal * 0.88, now + Math.max(0.005, duration * 0.78));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.out || this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    // Classic 90s Arcade FM synth voice (carrier + modulator)
    fm(carrierFreq, modRatio, modIndex, duration, gainVal = 0.085, delay = 0, endCarrier = null) {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const carrier = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const outGain = this.ctx.createGain();

      carrier.type = 'sine';
      mod.type = 'sine';
      carrier.frequency.setValueAtTime(carrierFreq, now);
      mod.frequency.setValueAtTime(carrierFreq * modRatio, now);
      if (endCarrier !== null) {
        carrier.frequency.exponentialRampToValueAtTime(Math.max(30, endCarrier), now + duration);
      }

      modGain.gain.setValueAtTime(modIndex, now);
      modGain.gain.exponentialRampToValueAtTime(1, now + duration);

      outGain.gain.setValueAtTime(0.0001, now);
      outGain.gain.linearRampToValueAtTime(gainVal, now + 0.005);
      outGain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(outGain);
      outGain.connect(this.out || this.ctx.destination);

      carrier.start(now);
      mod.start(now);
      carrier.stop(now + duration + 0.02);
      mod.stop(now + duration + 0.02);
    }

    // Short retro noise burst (NES/GB percussion & impact)
    noise(duration, cutoff = 1800, gainVal = 0.06, delay = 0) {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;

      if (!this.noiseBuf) {
        const len = Math.floor(this.ctx.sampleRate * 0.35);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }

      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(cutoff, now);
      filter.Q.setValueAtTime(1.1, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.out || this.ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.015);
    }

    preview() {
      if (this.mode === '8bit') {
        [523, 659, 784].forEach((f, i) => this.tone(f, 0.06, 'square', 0.065, i * 0.045));
      } else if (this.mode === 'brick') {
        [1760, 2349].forEach((f, i) => this.piezo(f, 0.055, 0.075, i * 0.055));
      } else if (this.mode === 'arcade') {
        this.fm(660, 2.0, 260, 0.12, 0.08, 0);
        this.fm(990, 2.0, 320, 0.16, 0.08, 0.065);
      }
    }

    move() {
      if (this.mode === '8bit') {
        this.tone(420, 0.025, 'square', 0.038, 0, 520);
      } else if (this.mode === 'brick') {
        this.piezo(1560, 0.022, 0.055);
      } else if (this.mode === 'arcade') {
        this.fm(520, 1.5, 110, 0.032, 0.045);
      }
    }

    rotate() {
      if (this.mode === '8bit') {
        this.tone(587, 0.035, 'square', 0.055, 0, 880);
      } else if (this.mode === 'brick') {
        this.piezo(1980, 0.024, 0.065, 0);
        this.piezo(2640, 0.032, 0.065, 0.024);
      } else if (this.mode === 'arcade') {
        this.fm(740, 2.0, 260, 0.055, 0.065, 0, 988);
      }
    }

    hold() {
      if (this.mode === '8bit') {
        this.tone(440, 0.04, 'triangle', 0.08, 0);
        this.tone(660, 0.055, 'square', 0.055, 0.035);
      } else if (this.mode === 'brick') {
        this.piezo(1320, 0.03, 0.065, 0);
        this.piezo(1760, 0.04, 0.065, 0.035);
      } else if (this.mode === 'arcade') {
        this.fm(494, 1.5, 180, 0.06, 0.07, 0);
        this.fm(740, 2.0, 220, 0.08, 0.07, 0.045);
      }
    }

    softDrop() {
      if (this.mode === '8bit') {
        this.tone(240, 0.022, 'triangle', 0.055);
      } else if (this.mode === 'brick') {
        this.piezo(1180, 0.018, 0.045);
      } else if (this.mode === 'arcade') {
        this.tone(280, 0.025, 'sine', 0.055, 0, 200);
      }
    }

    hardDrop() {
      if (this.mode === '8bit') {
        this.tone(220, 0.075, 'triangle', 0.12, 0, 68);
        this.noise(0.05, 950, 0.07);
      } else if (this.mode === 'brick') {
        this.piezo(920, 0.026, 0.08, 0);
        this.piezo(580, 0.045, 0.085, 0.024);
      } else if (this.mode === 'arcade') {
        this.fm(180, 1.0, 240, 0.09, 0.12, 0, 58);
        this.noise(0.045, 1400, 0.055);
      }
    }

    lock() {
      if (this.mode === '8bit') {
        this.tone(190, 0.04, 'square', 0.05, 0, 120);
        this.noise(0.03, 1200, 0.045);
      } else if (this.mode === 'brick') {
        this.piezo(780, 0.032, 0.065);
      } else if (this.mode === 'arcade') {
        this.fm(260, 1.4, 140, 0.048, 0.075, 0, 140);
      }
    }

    clear(count) {
      const power = Math.min(4, Math.max(1, count));
      if (this.mode === '8bit') {
        // Heavy 8-bit sub-bass impact + crisp snare/explosion noise
        this.tone(power >= 4 ? 320 : 250, power >= 4 ? 0.18 : 0.12, 'triangle', 0.28, 0, 48);
        this.noise(power >= 4 ? 0.2 : 0.11, power >= 4 ? 2200 : 1800, power >= 4 ? 0.18 : 0.13, 0);

        const seqs = {
          1: [523, 659, 784],
          2: [523, 659, 784, 1046],
          3: [523, 659, 784, 988, 1046],
          4: [523, 659, 784, 1046, 1318, 1568, 2093],
        };
        const seq = seqs[power];
        const step = power >= 4 ? 0.042 : 0.046;
        seq.forEach((f, i) => {
          const isLast = i === seq.length - 1;
          const dur = isLast ? (power >= 4 ? 0.28 : 0.18) : 0.095;
          const g = 0.15 + power * 0.015;
          // Lead square + octave-down power harmony
          this.tone(f, dur, 'square', g, i * step);
          this.tone(f * 0.5, dur * 0.9, 'sawtooth', g * 0.55, i * step);
        });
        if (power >= 4) {
          // Final triumphant 8-bit power chord
          this.tone(1046, 0.34, 'square', 0.16, 0.27);
          this.tone(1568, 0.34, 'square', 0.14, 0.27);
          this.noise(0.16, 3000, 0.12, 0.25);
        }
      } else if (this.mode === 'brick') {
        // Punchy low piezo thump + loud, ultra-crisp 9999-in-1 rapid chime cascade
        this.tone(420, 0.11, 'square', 0.22, 0, 110);
        this.noise(0.08, 2000, 0.11, 0);

        const seqs = {
          1: [1568, 2093, 2637],
          2: [1318, 1760, 2093, 2637],
          3: [1318, 1760, 2093, 2637, 3136],
          4: [1568, 2093, 2637, 3136, 2637, 3136, 3520],
        };
        const seq = seqs[power];
        const step = power >= 4 ? 0.044 : 0.048;
        seq.forEach((f, i) => {
          const isLast = i === seq.length - 1;
          const dur = isLast ? (power >= 4 ? 0.24 : 0.15) : 0.068;
          const g = 0.16 + power * 0.015;
          this.piezo(f, dur, g, i * step);
          // Sub-octave square body underneath the piezo chime for real punch
          this.tone(f * 0.25, dur * 0.9, 'square', g * 0.45, i * step);
        });
      } else if (this.mode === 'arcade') {
        // Massive Arcade cabinet sub-slam + metallic crash + stacked FM power chords
        this.fm(power >= 4 ? 210 : 175, 1.0, 320, power >= 4 ? 0.22 : 0.14, 0.3, 0, 42);
        this.noise(power >= 4 ? 0.22 : 0.11, 2600, power >= 4 ? 0.16 : 0.11, 0);

        const seqs = {
          1: [587, 880],
          2: [587, 740, 880],
          3: [587, 740, 880, 1175],
          4: [587, 740, 880, 1175, 1480, 1760],
        };
        const seq = seqs[power];
        const step = power >= 4 ? 0.045 : 0.05;
        seq.forEach((f, i) => {
          const isLast = i === seq.length - 1;
          const dur = isLast ? (power >= 4 ? 0.38 : 0.24) : 0.15;
          const g = 0.16 + power * 0.018;
          this.fm(f, 2.0, 480 + power * 60, dur, g, i * step);
          // Stacked fifth/octave FM brass harmony
          this.fm(f * 0.5, 1.5, 260, dur, g * 0.65, i * step);
        });
        if (power >= 4) {
          // Jackpot arcade chord sustain
          this.fm(1175, 2.0, 520, 0.42, 0.18, 0.24);
          this.fm(1760, 2.0, 580, 0.42, 0.16, 0.24);
        }
      }
    }

    levelUp() {
      if (this.mode === '8bit') {
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.075, 'square', 0.068, i * 0.048));
      } else if (this.mode === 'brick') {
        [1318, 1760, 2093, 2637].forEach((f, i) => this.piezo(f, 0.055, 0.075, i * 0.05));
      } else if (this.mode === 'arcade') {
        [440, 554, 659, 880].forEach((f, i) => this.fm(f, 2.0, 300, 0.13, 0.08, i * 0.055));
      }
    }

    gameOver() {
      if (this.mode === '8bit') {
        [392, 370, 349, 311, 261, 196].forEach((f, i) => this.tone(f, 0.11, 'square', 0.07, i * 0.085));
      } else if (this.mode === 'brick') {
        [1568, 1318, 1046, 880, 659].forEach((f, i) => this.piezo(f, 0.095, 0.08, i * 0.095));
      } else if (this.mode === 'arcade') {
        [440, 392, 330, 262, 196].forEach((f, i) => this.fm(f, 1.5, 280, 0.18, 0.085, i * 0.095, f * 0.92));
      }
    }

    victory() {
      if (this.mode === '8bit') {
        const notes = [523, 659, 784, 1046, 784, 1046, 1318];
        const times = [0, 0.08, 0.16, 0.24, 0.38, 0.48, 0.6];
        notes.forEach((f, i) => this.tone(f, i === notes.length - 1 ? 0.36 : 0.09, 'square', 0.085, times[i]));
      } else if (this.mode === 'brick') {
        const notes = [1046, 1318, 1568, 2093, 1568, 2093, 2637];
        const times = [0, 0.08, 0.16, 0.24, 0.38, 0.48, 0.6];
        notes.forEach((f, i) => this.piezo(f, i === notes.length - 1 ? 0.28 : 0.075, 0.085, times[i]));
      } else if (this.mode === 'arcade') {
        const notes = [523, 659, 784, 1046, 784, 1046, 1318];
        const times = [0, 0.09, 0.18, 0.27, 0.42, 0.52, 0.64];
        notes.forEach((f, i) => this.fm(f, 2.0, 420, i === notes.length - 1 ? 0.45 : 0.14, 0.09, times[i]));
      }
    }
  }

  /* ========================================================================
     DOM ELEMENTS
     ======================================================================== */
  const boardCanvas = document.getElementById('board-canvas');
  const boardCtx = boardCanvas.getContext('2d');
  const nextCanvas = document.getElementById('next-canvas');
  const nextCtx = nextCanvas.getContext('2d');
  const holdCanvas = document.getElementById('hold-canvas');
  const holdCtx = holdCanvas.getContext('2d');

  const overlay = document.getElementById('lcd-overlay');
  const overlayBadge = document.getElementById('overlay-badge');
  const overlayTitle = document.getElementById('overlay-title');
  const overlaySub = document.getElementById('overlay-sub');
  const speedPicker = document.getElementById('start-speed-picker');
  const overlayStats = document.getElementById('overlay-stats');
  const finalScoreEl = document.getElementById('final-score');
  const finalSpeedEl = document.getElementById('final-speed');
  const finalLinesEl = document.getElementById('final-lines');
  const lcdStartBtn = document.getElementById('lcd-start-btn');

  const hudScore = document.getElementById('hud-score');
  const hudHiScore = document.getElementById('hud-hiscore');
  const hudSpeed = document.getElementById('hud-speed');
  const hudLines = document.getElementById('hud-lines');
  const speedMeterFill = document.getElementById('speed-meter-fill');
  const hudSoundFlag = document.getElementById('hud-sound-flag');
  const hudPauseFlag = document.getElementById('hud-pause-flag');
  const powerLed = document.getElementById('power-led');

  const btnStart = document.getElementById('btn-start');
  const labelStart = document.getElementById('label-start');
  const btnSound = document.getElementById('btn-sound');
  const labelSound = document.getElementById('label-sound');
  const btnTheme = document.getElementById('btn-theme');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const labelFullscreen = document.getElementById('label-fullscreen');
  const btnReset = document.getElementById('btn-reset');
  const btnInstall = document.getElementById('btn-install');
  const toastEl = document.getElementById('console-toast');

  const audio = new RetroAudio();

  /* ========================================================================
     GAME STATE
     ======================================================================== */
  const state = {
    mode: 'title', // 'title' | 'playing' | 'paused' | 'clearing' | 'gameover' | 'victory'
    board: createEmptyBoard(),
    bag: [],
    current: null,
    nextQueue: [],
    hold: null,
    canHold: true,
    score: 0,
    hiScore: Number(localStorage.getItem('pt99_hiscore') || 0),
    startSpeed: 1,
    speed: 1,
    lines: 0,
    levelLines: 0, // lines cleared within current speed level (0..LINES_PER_LEVEL-1)
    dropAccum: 0,
    lockTimer: 0,
    lockMoves: 0,
    clearingRows: [],
    clearTimer: 0,
    lastFrame: 0,
    themeIdx: Math.max(0, THEMES.indexOf(localStorage.getItem('pt99_theme') || 'obsidian')),
  };

  function createEmptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function vibrate(ms = 8) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (_) {}
    }
  }

  let toastTimer = null;
  function showToast(msg, duration = 2600) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, duration);
  }

  /* ========================================================================
     SPEED & GRAVITY CURVE (Level 1 -> Level 99)
     ======================================================================== */
  function getDropIntervalMs(speed) {
    // Smooth exponential drop curve:
    // Lv.1  -> ~780ms
    // Lv.20 -> ~340ms
    // Lv.50 -> ~98ms
    // Lv.75 -> ~34ms
    // Lv.90 -> ~17ms
    // Lv.99 -> ~11ms (hyper-speed challenge!)
    const t = Math.max(0, Math.min(1, (speed - 1) / (MAX_SPEED - 1)));
    return Math.max(11, Math.round(780 * Math.pow(11 / 780, Math.pow(t, 0.92))));
  }

  function getLockDelayMs(speed) {
    // 520ms at Lv.1 down to 340ms at Lv.99 so high-speed sliding remains fair
    const t = Math.max(0, Math.min(1, (speed - 1) / (MAX_SPEED - 1)));
    return Math.round(520 - t * 180);
  }

  /* ========================================================================
     7-BAG & PIECE LOGIC
     ======================================================================== */
  function refillBag() {
    const bag = [...PIECE_TYPES];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    state.bag.push(...bag);
  }

  function nextTypeFromBag() {
    if (state.bag.length < 3) refillBag();
    return state.bag.shift();
  }

  function createPiece(type) {
    const matrix = SHAPES[type].map((row) => [...row]);
    const x = Math.floor((COLS - matrix[0].length) / 2);
    const y = type === 'I' ? -1 : 0;
    return { type, matrix, x, y, rot: 0 };
  }

  function rotateMatrix(matrix, dir) {
    const n = matrix.length;
    const res = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (dir === 1) {
          res[c][n - 1 - r] = matrix[r][c];
        } else {
          res[n - 1 - c][r] = matrix[r][c];
        }
      }
    }
    return res;
  }

  function collides(piece, dx = 0, dy = 0, testMatrix = piece.matrix) {
    for (let r = 0; r < testMatrix.length; r++) {
      for (let c = 0; c < testMatrix[r].length; c++) {
        if (!testMatrix[r][c]) continue;
        const nx = piece.x + c + dx;
        const ny = piece.y + r + dy;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && state.board[ny][nx]) return true;
      }
    }
    return false;
  }

  function isOnGround(piece = state.current) {
    return piece ? collides(piece, 0, 1) : false;
  }

  function getGhostY(piece = state.current) {
    let dy = 0;
    while (!collides(piece, 0, dy + 1)) dy++;
    return piece.y + dy;
  }

  /* ========================================================================
     GAMEPLAY ACTIONS
     ======================================================================== */
  function startNewGame(customStartSpeed = state.startSpeed) {
    audio.unlock();
    state.board = createEmptyBoard();
    state.bag = [];
    state.score = 0;
    state.startSpeed = customStartSpeed;
    state.speed = customStartSpeed;
    state.lines = 0;
    state.levelLines = 0;
    state.hold = null;
    state.canHold = true;
    state.clearingRows = [];
    state.clearTimer = 0;
    state.dropAccum = 0;
    state.lockTimer = 0;
    state.lockMoves = 0;
    state.nextQueue = [];
    while (state.nextQueue.length < 5) {
      state.nextQueue.push(nextTypeFromBag());
    }
    spawnPiece();
    state.mode = 'playing';
    overlay.hidden = true;
    updateHUD();
    updateLED();
    audio.levelUp();
  }

  function spawnPiece(forcedType = null) {
    const type = forcedType || state.nextQueue.shift() || nextTypeFromBag();
    while (state.nextQueue.length < 5) {
      state.nextQueue.push(nextTypeFromBag());
    }
    const piece = createPiece(type);
    state.current = piece;
    state.dropAccum = 0;
    state.lockTimer = 0;
    state.lockMoves = 0;

    if (collides(piece, 0, 0)) {
      triggerGameOver();
    }
  }

  function moveHorizontal(dir) {
    if (state.mode !== 'playing' || !state.current) return false;
    if (!collides(state.current, dir, 0)) {
      state.current.x += dir;
      if (isOnGround() && state.lockMoves < MAX_LOCK_MOVES) {
        state.lockTimer = 0;
        state.lockMoves++;
      }
      audio.move();
      return true;
    }
    return false;
  }

  function rotatePiece(dir) {
    if (state.mode !== 'playing' || !state.current) return false;
    const p = state.current;
    if (p.type === 'O') {
      audio.rotate();
      return true;
    }
    const nextRot = (p.rot + (dir === 1 ? 1 : 3)) % 4;
    const rotated = rotateMatrix(p.matrix, dir);
    const kickKey = `${p.rot}>${nextRot}`;
    const kicks = (p.type === 'I' ? KICKS_I[kickKey] : KICKS_JLSTZ[kickKey]) || [[0, 0]];

    for (const [kx, ky] of kicks) {
      if (!collides(p, kx, ky, rotated)) {
        p.x += kx;
        p.y += ky;
        p.matrix = rotated;
        p.rot = nextRot;
        if (isOnGround() && state.lockMoves < MAX_LOCK_MOVES) {
          state.lockTimer = 0;
          state.lockMoves++;
        }
        audio.rotate();
        vibrate(6);
        return true;
      }
    }
    return false;
  }

  function softDrop() {
    if (state.mode !== 'playing' || !state.current) return false;
    if (!collides(state.current, 0, 1)) {
      state.current.y += 1;
      state.score += 1;
      state.dropAccum = 0;
      audio.softDrop();
      updateHUD();
      return true;
    }
    return false;
  }

  function hardDrop() {
    if (state.mode !== 'playing' || !state.current) return;
    const gy = getGhostY();
    const dist = gy - state.current.y;
    state.current.y = gy;
    state.score += dist * 2;
    audio.hardDrop();
    vibrate(14);
    lockCurrentPiece();
  }

  function holdPiece() {
    if (state.mode !== 'playing' || !state.current || !state.canHold) return;
    const curType = state.current.type;
    state.canHold = false;
    audio.hold();
    vibrate(8);

    if (state.hold) {
      const swapType = state.hold;
      state.hold = curType;
      spawnPiece(swapType);
    } else {
      state.hold = curType;
      spawnPiece();
    }
    updateHUD();
  }

  function lockCurrentPiece() {
    const p = state.current;
    if (!p) return;

    let toppedOut = false;
    for (let r = 0; r < p.matrix.length; r++) {
      for (let c = 0; c < p.matrix[r].length; c++) {
        if (!p.matrix[r][c]) continue;
        const bx = p.x + c;
        const by = p.y + r;
        if (by < 0) {
          toppedOut = true;
        } else {
          state.board[by][bx] = p.type;
        }
      }
    }

    if (toppedOut) {
      triggerGameOver();
      return;
    }

    // Check full lines
    const fullRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r].every((cell) => cell !== null)) {
        fullRows.push(r);
      }
    }

    state.canHold = true;

    if (fullRows.length > 0) {
      state.clearingRows = fullRows;
      state.clearTimer = 175;
      state.mode = 'clearing';
      state.current = null;
      audio.clear(fullRows.length);
      vibrate(fullRows.length >= 4 ? 30 : 14);
    } else {
      audio.lock();
      spawnPiece();
      updateHUD();
    }
  }

  function finishLineClear() {
    const count = state.clearingRows.length;
    const rowSet = new Set(state.clearingRows);
    const remaining = state.board.filter((_, idx) => !rowSet.has(idx));
    while (remaining.length < ROWS) {
      remaining.unshift(Array(COLS).fill(null));
    }
    state.board = remaining;
    state.clearingRows = [];

    // Scoring (Classic scaled by Speed)
    const linePts = [0, 100, 300, 500, 800][count] || 800;
    state.score += linePts * Math.max(1, Math.ceil(state.speed / 5));
    state.lines += count;
    state.levelLines += count;

    if (state.score > state.hiScore) {
      state.hiScore = state.score;
      localStorage.setItem('pt99_hiscore', String(state.hiScore));
    }

    // Speed progression: every LINES_PER_LEVEL lines -> +1 speed
    let leveledUp = false;
    while (state.levelLines >= LINES_PER_LEVEL) {
      state.levelLines -= LINES_PER_LEVEL;
      if (state.speed >= MAX_SPEED) {
        // BEAT SPEED 99 -> VICTORY!
        triggerVictory();
        return;
      }
      state.speed += 1;
      leveledUp = true;
    }

    if (leveledUp) {
      audio.levelUp();
      if (state.speed === MAX_SPEED) {
        showToast('⚡ 最終關卡 SPEED 99！再消 5 行即可破關！', 3200);
      }
    }

    state.mode = 'playing';
    spawnPiece();
    updateHUD();
  }

  function triggerGameOver() {
    state.mode = 'gameover';
    if (state.score > state.hiScore) {
      state.hiScore = state.score;
      localStorage.setItem('pt99_hiscore', String(state.hiScore));
    }
    audio.gameOver();
    vibrate([40, 40, 80]);
    showOverlay({
      badge: 'GAME OVER',
      title: '挑戰結束',
      sub: `止步於速度 ${pad2(state.speed)} / 99`,
      showPicker: true,
      showStats: true,
      btnText: '▶ 再挑戰一次',
    });
    updateHUD();
    updateLED();
  }

  function triggerVictory() {
    state.mode = 'victory';
    state.score += 99999;
    if (state.score > state.hiScore) {
      state.hiScore = state.score;
      localStorage.setItem('pt99_hiscore', String(state.hiScore));
    }
    audio.victory();
    vibrate([30, 40, 30, 40, 90]);
    showOverlay({
      badge: '★ SPEED 99 CLEAR ★',
      title: '破關達成！',
      sub: '你成功撐過了極限速度 99！',
      showPicker: true,
      showStats: true,
      btnText: '▶ 再次挑戰',
    });
    updateHUD();
    updateLED();
  }

  function togglePause() {
    if (state.mode === 'title' || state.mode === 'gameover' || state.mode === 'victory') {
      startNewGame(state.startSpeed);
      return;
    }
    if (state.mode === 'playing') {
      state.mode = 'paused';
      showOverlay({
        badge: 'PAUSED',
        title: '遊戲暫停',
        sub: `目前速度 ${pad2(state.speed)} / 99`,
        showPicker: false,
        showStats: false,
        btnText: '▶ 繼續遊戲',
      });
      updateHUD();
      updateLED();
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      overlay.hidden = true;
      state.lastFrame = performance.now();
      updateHUD();
      updateLED();
    }
  }

  function showOverlay({ badge, title, sub, showPicker, showStats, btnText }) {
    overlayBadge.textContent = badge;
    overlayTitle.textContent = title;
    overlaySub.textContent = sub;
    speedPicker.hidden = !showPicker;
    overlayStats.hidden = !showStats;
    if (showStats) {
      finalScoreEl.textContent = state.score.toLocaleString();
      finalSpeedEl.textContent = pad2(state.speed);
      finalLinesEl.textContent = String(state.lines);
    }
    lcdStartBtn.textContent = btnText;
    overlay.hidden = false;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function updateHUD() {
    hudScore.textContent = String(state.score).padStart(6, '0');
    hudHiScore.textContent = String(state.hiScore).padStart(6, '0');
    hudSpeed.textContent = pad2(state.speed);
    hudLines.textContent = String(state.lines).padStart(3, '0');
    const pct = Math.max(2, Math.min(100, (state.speed / MAX_SPEED) * 100));
    speedMeterFill.style.width = `${pct}%`;

    const sMeta = audio.meta;
    hudSoundFlag.textContent = sMeta.hud;
    hudPauseFlag.textContent =
      state.mode === 'paused' ? 'PAUSE' :
      state.mode === 'victory' ? 'CLEAR!' :
      state.mode === 'gameover' ? 'OVER' : 'PLAY';

    labelStart.textContent = state.mode === 'playing' ? 'PAUSE' : 'START';
    if (labelSound) labelSound.textContent = sMeta.btn;
    btnSound.classList.toggle('is-active', !audio.enabled);

    drawNextQueue(nextCtx, nextCanvas, state.nextQueue);
    drawMiniPiece(holdCtx, holdCanvas, state.hold, !state.canHold);
  }

  function updateLED() {
    if (!powerLed) return;
    powerLed.classList.remove('on', 'paused', 'victory');
    if (state.mode === 'playing' || state.mode === 'clearing') {
      powerLed.classList.add('on');
    } else if (state.mode === 'paused') {
      powerLed.classList.add('paused');
    } else if (state.mode === 'victory') {
      powerLed.classList.add('victory');
    }
  }

  function applyTheme(theme) {
    document.body.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && THEME_META_COLORS[theme]) {
      metaTheme.setAttribute('content', THEME_META_COLORS[theme]);
    }
  }

  /* ========================================================================
     CRISP OLED RENDERER (Beveled Obsidian Gold & Minimal Geometric Tiles)
     ======================================================================== */
  function getThemeColors() {
    const styles = getComputedStyle(document.body);
    return {
      theme: THEMES[state.themeIdx],
      grid: styles.getPropertyValue('--screen-grid').trim(),
      ink: styles.getPropertyValue('--screen-ink').trim(),
      ghost: styles.getPropertyValue('--screen-ghost').trim(),
      bg: styles.getPropertyValue('--screen-bg-inner').trim(),
    };
  }

  function drawLcdCell(ctx, x, y, size, type, opts = {}) {
    const colors = getThemeColors();
    const palette = THEME_PALETTES[colors.theme] || THEME_PALETTES.obsidian;
    const gap = Math.max(1, Math.floor(size * 0.06));
    const bx = x + gap;
    const by = y + gap;
    const bs = Math.max(2, size - gap * 2);

    if (opts.empty) {
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
      return;
    }

    const fg = palette[type] || colors.ink;

    if (opts.ghost) {
      ctx.strokeStyle = colors.theme === 'obsidian' ? colors.ghost : fg;
      ctx.globalAlpha = colors.theme === 'obsidian' ? 0.9 : 0.42;
      ctx.lineWidth = Math.max(1.5, Math.floor(size * 0.08));
      ctx.strokeRect(bx + 1, by + 1, bs - 2, bs - 2);
      ctx.globalAlpha = 1;
      return;
    }

    ctx.globalAlpha = opts.dim ? 0.4 : 1;

    if (opts.flash) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx, by, bs, bs);
      ctx.globalAlpha = 1;
      return;
    }

    if (colors.theme === 'obsidian') {
      // Crisp 3D machined bevels for Version B (Obsidian Gold — untouched)
      ctx.fillStyle = fg;
      ctx.fillRect(bx, by, bs, bs);
      const bev = Math.max(2, Math.floor(bs * 0.17));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.fillRect(bx, by, bs, bev);
      ctx.fillRect(bx, by, bev, bs);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(bx, by + bs - bev, bs, bev);
      ctx.fillRect(bx + bs - bev, by, bev, bs);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bs - 1, bs - 1);
    } else if (colors.theme === 'industrial') {
      // Version A (Industrial Titanium): Sharp Braun/TE modular keycap with precision center pip
      ctx.fillStyle = fg;
      ctx.fillRect(bx, by, bs, bs);
      // Inner recessed frame + precision center dot
      const frame = Math.max(2, Math.floor(bs * 0.16));
      ctx.strokeStyle = 'rgba(15, 18, 22, 0.38)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + frame + 0.5, by + frame + 0.5, bs - frame * 2 - 1, bs - frame * 2 - 1);
      const pip = Math.max(2, Math.floor(bs * 0.2));
      ctx.fillStyle = 'rgba(15, 18, 22, 0.28)';
      ctx.fillRect(bx + Math.floor((bs - pip) / 2), by + Math.floor((bs - pip) / 2), pip, pip);
      // Crisp outer technical edge
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.strokeRect(bx + 0.5, by + 0.5, bs - 1, bs - 1);
    } else {
      // Version C (Nordic Ceramic): Soft rounded matte ceramic pebble tiles
      const rad = Math.max(3, Math.floor(bs * 0.3));
      const padC = Math.max(1, Math.floor(size * 0.08));
      const rx = x + padC;
      const ry = y + padC;
      const rs = Math.max(3, size - padC * 2);

      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(rx, ry, rs, rs, rad);
      } else {
        ctx.moveTo(rx + rad, ry);
        ctx.arcTo(rx + rs, ry, rx + rs, ry + rs, rad);
        ctx.arcTo(rx + rs, ry + rs, rx, ry + rs, rad);
        ctx.arcTo(rx, ry + rs, rx, ry, rad);
        ctx.arcTo(rx, ry, rx + rs, ry, rad);
        ctx.closePath();
      }
      ctx.fillStyle = fg;
      ctx.fill();

      // Soft warm matte inner rim highlight
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.38)';
      ctx.lineWidth = Math.max(1.2, bs * 0.08);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }

  function resizeBoardCanvas() {
    const rect = boardCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (boardCanvas.width !== w || boardCanvas.height !== h) {
      boardCanvas.width = w;
      boardCanvas.height = h;
    }
  }

  function drawBoard() {
    resizeBoardCanvas();
    const w = boardCanvas.width;
    const h = boardCanvas.height;
    const cell = Math.min(w / COLS, h / ROWS);
    const ox = (w - cell * COLS) / 2;
    const oy = (h - cell * ROWS) / 2;

    boardCtx.clearRect(0, 0, w, h);

    // Faint LCD matrix cells
    const flashOn = state.mode === 'clearing' && Math.floor(state.clearTimer / 45) % 2 === 0;
    const clearSet = new Set(state.clearingRows);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const val = state.board[r][c];
        const x = ox + c * cell;
        const y = oy + r * cell;
        if (val) {
          drawLcdCell(boardCtx, x, y, cell, val, { flash: flashOn && clearSet.has(r) });
        } else {
          drawLcdCell(boardCtx, x, y, cell, null, { empty: true });
        }
      }
    }

    // Active Piece + Ghost
    if (state.current && (state.mode === 'playing' || state.mode === 'paused')) {
      const p = state.current;
      const gy = getGhostY(p);

      // Ghost outline
      for (let r = 0; r < p.matrix.length; r++) {
        for (let c = 0; c < p.matrix[r].length; c++) {
          if (!p.matrix[r][c]) continue;
          const by = gy + r;
          const bx = p.x + c;
          if (by >= 0 && by < ROWS) {
            drawLcdCell(boardCtx, ox + bx * cell, oy + by * cell, cell, p.type, { ghost: true });
          }
        }
      }

      // Active solid piece
      for (let r = 0; r < p.matrix.length; r++) {
        for (let c = 0; c < p.matrix[r].length; c++) {
          if (!p.matrix[r][c]) continue;
          const by = p.y + r;
          const bx = p.x + c;
          if (by >= 0 && by < ROWS) {
            drawLcdCell(boardCtx, ox + bx * cell, oy + by * cell, cell, p.type);
          }
        }
      }
    }
  }

  function drawPieceInBox(ctx, type, boxX, boxY, boxW, boxH, maxCell, dim = false) {
    if (!type) return;
    const m = SHAPES[type];
    let minR = 9, maxR = -1, minC = 9, maxC = -1;
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (m[r][c]) {
          minR = Math.min(minR, r);
          maxR = Math.max(maxR, r);
          minC = Math.min(minC, c);
          maxC = Math.max(maxC, c);
        }
      }
    }
    const rows = maxR - minR + 1;
    const cols = maxC - minC + 1;
    const cell = Math.floor(Math.min(maxCell, boxW / Math.max(cols, 2), boxH / Math.max(rows, 2)));
    const ox = Math.floor(boxX + (boxW - cols * cell) / 2);
    const oy = Math.floor(boxY + (boxH - rows * cell) / 2);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!m[r][c]) continue;
        drawLcdCell(ctx, ox + (c - minC) * cell, oy + (r - minR) * cell, cell, type, { dim });
      }
    }
  }

  function drawMiniPiece(ctx, canvas, type, dim = false) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!type) return;
    drawPieceInBox(ctx, type, 4, 4, w - 8, h - 8, Math.floor((w - 8) / 4), dim);
  }

  function drawNextQueue(ctx, canvas, queue) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!queue || queue.length === 0) return;

    const padX = Math.round(w * 0.05);
    const topH = Math.round(h * 0.195);
    // TGM4 style: 1st NEXT piece larger at top, subtle divider, 2nd-5th smaller stacked below
    drawPieceInBox(ctx, queue[0], padX, Math.round(h * 0.015), w - padX * 2, topH, Math.round(w * 0.225));

    // Subtle divider between 1st and 2nd-5th pieces
    const divY = Math.round(h * 0.228) + 0.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1, Math.round(w / 80));
    ctx.beginPath();
    ctx.moveTo(Math.round(w * 0.1), divY);
    ctx.lineTo(w - Math.round(w * 0.1), divY);
    ctx.stroke();

    const startY = Math.round(h * 0.254);
    const slotH = (h - startY - Math.round(h * 0.015)) / 4;
    const subPadX = Math.round(w * 0.075);
    const subCell = Math.round(w * 0.165);
    for (let i = 1; i < Math.min(5, queue.length); i++) {
      drawPieceInBox(ctx, queue[i], subPadX, startY + (i - 1) * slotH, w - subPadX * 2, slotH - Math.round(h * 0.015), subCell);
    }
  }

  /* ========================================================================
     MAIN LOOP (Delta-Time Gravity & Lock Delay)
     ======================================================================== */
  function tick(now) {
    const dt = Math.min(80, now - (state.lastFrame || now));
    state.lastFrame = now;

    pollGamepad(now);

    if (state.mode === 'clearing') {
      state.clearTimer -= dt;
      if (state.clearTimer <= 0) {
        finishLineClear();
      }
    } else if (state.mode === 'playing' && state.current) {
      const interval = getDropIntervalMs(state.speed);
      state.dropAccum += dt;

      // Support multi-row gravity steps at very high speeds (Lv.85-99)
      let safety = 0;
      while (state.dropAccum >= interval && safety < ROWS) {
        state.dropAccum -= interval;
        safety++;
        if (!collides(state.current, 0, 1)) {
          state.current.y += 1;
          state.lockTimer = 0;
        } else {
          state.dropAccum = 0;
          break;
        }
      }

      if (isOnGround()) {
        state.lockTimer += dt;
        if (state.lockTimer >= getLockDelayMs(state.speed)) {
          lockCurrentPiece();
        }
      } else {
        state.lockTimer = 0;
      }
    }

    drawBoard();
    requestAnimationFrame(tick);
  }

  /* ========================================================================
     MULTI-TOUCH PHYSICAL BUTTONS (DAS / ARR) & KEYBOARD CONTROLS
     ======================================================================== */
  const repeatTimers = new Map();

  function stopRepeat(id) {
    const entry = repeatTimers.get(id);
    if (entry) {
      clearTimeout(entry.das);
      clearInterval(entry.arr);
      repeatTimers.delete(id);
    }
  }

  function triggerAction(action) {
    audio.unlock();
    switch (action) {
      case 'left': moveHorizontal(-1); break;
      case 'right': moveHorizontal(1); break;
      case 'softDrop': softDrop(); break;
      case 'hardDrop': hardDrop(); break;
      case 'rotateCW': rotatePiece(1); break;
      case 'rotateCCW': rotatePiece(-1); break;
      case 'hold': holdPiece(); break;
    }
  }

  function bindPhysicalButton(el, { repeatable = false, das = 145, arr = 42 } = {}) {
    if (!el) return;
    const action = el.dataset.action;

    const onDown = (e) => {
      e.preventDefault();
      if (el.setPointerCapture && e.pointerId !== undefined) {
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
      }
      el.classList.add('pressed');
      vibrate(6);
      triggerAction(action);

      if (repeatable) {
        stopRepeat(el.id);
        const dasId = setTimeout(() => {
          const arrId = setInterval(() => triggerAction(action), arr);
          repeatTimers.set(el.id, { das: dasId, arr: arrId });
        }, das);
        repeatTimers.set(el.id, { das: dasId, arr: null });
      }
    };

    const onUp = (e) => {
      e.preventDefault();
      el.classList.remove('pressed');
      stopRepeat(el.id);
    };

    el.addEventListener('pointerdown', onDown, { passive: false });
    el.addEventListener('pointerup', onUp, { passive: false });
    el.addEventListener('pointercancel', onUp, { passive: false });
    el.addEventListener('lostpointercapture', onUp);
  }

  bindPhysicalButton(document.getElementById('btn-left'), { repeatable: true, das: 140, arr: 40 });
  bindPhysicalButton(document.getElementById('btn-right'), { repeatable: true, das: 140, arr: 40 });
  bindPhysicalButton(document.getElementById('btn-down'), { repeatable: true, das: 70, arr: 34 });
  bindPhysicalButton(document.getElementById('btn-up'), { repeatable: false });
  bindPhysicalButton(document.getElementById('btn-a'), { repeatable: false });
  bindPhysicalButton(document.getElementById('btn-b'), { repeatable: false });
  bindPhysicalButton(document.getElementById('btn-hold'), { repeatable: false });

  // Utility & Overlay Controls
  lcdStartBtn.addEventListener('click', () => {
    if (state.mode === 'paused') {
      togglePause();
    } else {
      startNewGame(state.startSpeed);
    }
  });

  btnStart.addEventListener('click', () => {
    vibrate(8);
    togglePause();
  });

  btnSound.addEventListener('click', () => {
    vibrate(6);
    const meta = audio.cycle();
    updateHUD();
    showToast(meta.toast);
  });

  btnTheme.addEventListener('click', () => {
    vibrate(6);
    state.themeIdx = (state.themeIdx + 1) % THEMES.length;
    const theme = THEMES[state.themeIdx];
    applyTheme(theme);
    localStorage.setItem('pt99_theme', theme);
    updateHUD();
    showToast(`風格切換：${THEME_LABELS[theme]}`);
  });

  btnReset.addEventListener('click', () => {
    vibrate(10);
    if (state.mode === 'playing' || state.mode === 'paused') {
      startNewGame(state.startSpeed);
      showToast(`已從速度 ${pad2(state.startSpeed)} 重新開始`);
    } else {
      startNewGame(state.startSpeed);
    }
  });

  // Start Speed Picker
  document.querySelectorAll('.speed-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      vibrate(5);
      state.startSpeed = Number(btn.dataset.speed) || 1;
      document.querySelectorAll('.speed-opt').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  // PC Keyboard Support is handled by the customizable keyboard remapping module below.

  // Auto-pause if app switches to background
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'playing') {
      togglePause();
    }
  });

  /* ========================================================================
     FULLSCREEN TOGGLE (Android Chrome, Desktop & iOS Safari Fallback)
     ======================================================================== */
  function isStandalonePWA() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function isFullscreenActive() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.body.classList.contains('pseudo-fullscreen')
    );
  }

  function syncFullscreenUI() {
    const active = isFullscreenActive();
    btnFullscreen.classList.toggle('is-active', active);
    labelFullscreen.textContent = active ? 'EXIT' : 'FULL';
  }

  async function toggleFullscreen() {
    vibrate(8);
    const docEl = document.documentElement;
    const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;

    if (document.fullscreenElement || document.webkitFullscreenElement) {
      try {
        await exit.call(document);
      } catch (_) {}
      document.body.classList.remove('pseudo-fullscreen');
      syncFullscreenUI();
      return;
    }

    if (req) {
      try {
        await req.call(docEl, { navigationUI: 'hide' });
        syncFullscreenUI();
        return;
      } catch (_) {
        // Fall through to iOS / fallback handling
      }
    }

    // iOS Safari fallback
    if (isStandalonePWA()) {
      showToast('目前已處於主畫面全螢幕 APP 模式');
    } else {
      document.body.classList.toggle('pseudo-fullscreen');
      syncFullscreenUI();
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (isIOS) {
        showToast('iOS 請點「分享」→「加入主畫面」即可全螢幕遊玩', 3800);
      } else {
        showToast(document.body.classList.contains('pseudo-fullscreen') ? '已切換沉浸滿版模式' : '已退出滿版模式');
      }
    }
  }

  btnFullscreen.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenUI);
  document.addEventListener('webkitfullscreenchange', syncFullscreenUI);

  /* ========================================================================
     PWA INSTALLATION PROMPT & SERVICE WORKER REGISTRATION
     ======================================================================== */
  let deferredInstallPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (!isStandalonePWA()) {
      btnInstall.hidden = false;
    }
  });

  btnInstall.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    vibrate(10);
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    btnInstall.hidden = true;
    if (outcome === 'accepted') {
      showToast('已加入桌面 APP！');
    }
  });

  window.addEventListener('appinstalled', () => {
    btnInstall.hidden = true;
    deferredInstallPrompt = null;
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        if (reg && reg.update) reg.update().catch(() => {});
      }).catch(() => {});
    });
  }

  /* ========================================================================
     EXTERNAL GAMEPAD SUPPORT (Bluetooth & Wired, Xbox Default + Remapping)
     ======================================================================== */
  const GP_STORAGE_KEY = 'pt99_gamepad_map_v1';
  const GP_STICK_KEY = 'pt99_gamepad_stick_v1';
  const AXIS_DEADZONE = 0.5;
  const BTN_THRESHOLD = 0.45;

  const XBOX_BUTTON_NAMES = {
    0: 'A',
    1: 'B',
    2: 'X',
    3: 'Y',
    4: 'LB',
    5: 'RB',
    6: 'LT',
    7: 'RT',
    8: 'View ⧉',
    9: 'Menu ☰',
    10: 'L3',
    11: 'R3',
    12: 'D-Pad ▲',
    13: 'D-Pad ▼',
    14: 'D-Pad ◀',
    15: 'D-Pad ▶',
    16: 'Xbox',
  };

  const GP_ACTIONS = [
    { key: 'left', label: '向左移動', btnId: 'btn-left', repeatable: true, das: 140, arr: 40 },
    { key: 'right', label: '向右移動', btnId: 'btn-right', repeatable: true, das: 140, arr: 40 },
    { key: 'softDrop', label: '加速下落', btnId: 'btn-down', repeatable: true, das: 70, arr: 34 },
    { key: 'hardDrop', label: '瞬間落下', btnId: 'btn-up', repeatable: false },
    { key: 'rotateCW', label: '順時針旋轉', btnId: 'btn-a', repeatable: false },
    { key: 'rotateCCW', label: '逆時針旋轉', btnId: 'btn-b', repeatable: false },
    { key: 'hold', label: '暫存方塊 (HOLD)', btnId: 'btn-hold', repeatable: false },
    { key: 'pause', label: '開始 / 暫停', btnId: 'btn-start', repeatable: false },
  ];

  const DEFAULT_XBOX_MAP = {
    left: { type: 'button', index: 14 },
    right: { type: 'button', index: 15 },
    softDrop: { type: 'button', index: 13 },
    hardDrop: { type: 'button', index: 12 },
    rotateCW: { type: 'button', index: 0 },
    rotateCCW: { type: 'button', index: 1 },
    hold: { type: 'button', index: 4 },
    pause: { type: 'button', index: 9 },
  };

  function cloneDefaultMap() {
    const out = {};
    for (const k of Object.keys(DEFAULT_XBOX_MAP)) {
      out[k] = { ...DEFAULT_XBOX_MAP[k] };
    }
    return out;
  }

  function loadGamepadMap() {
    try {
      const raw = localStorage.getItem(GP_STORAGE_KEY);
      if (!raw) return cloneDefaultMap();
      const parsed = JSON.parse(raw);
      const merged = cloneDefaultMap();
      for (const action of GP_ACTIONS) {
        const b = parsed[action.key];
        if (b && (b.type === 'button' || b.type === 'axis') && typeof b.index === 'number') {
          merged[action.key] = b;
        }
      }
      return merged;
    } catch (_) {
      return cloneDefaultMap();
    }
  }

  function saveGamepadMap() {
    try {
      localStorage.setItem(GP_STORAGE_KEY, JSON.stringify(gpState.map));
    } catch (_) {}
  }

  function formatBinding(binding) {
    if (!binding) return '未設定';
    if (binding.type === 'button') {
      return XBOX_BUTTON_NAMES[binding.index] || `按鈕 ${binding.index}`;
    }
    if (binding.type === 'axis') {
      const axisNames = {
        '0:-1': 'LS ◀',
        '0:1': 'LS ▶',
        '1:-1': 'LS ▲',
        '1:1': 'LS ▼',
        '2:-1': 'RS ◀',
        '2:1': 'RS ▶',
        '3:-1': 'RS ▲',
        '3:1': 'RS ▼',
        '6:-1': 'HAT ◀',
        '6:1': 'HAT ▶',
        '7:-1': 'HAT ▲',
        '7:1': 'HAT ▼',
      };
      return axisNames[`${binding.index}:${binding.dir}`] || `軸 ${binding.index} ${binding.dir > 0 ? '+' : '-'}`;
    }
    return '未設定';
  }

  function bindingEquals(a, b) {
    if (!a || !b) return false;
    return a.type === b.type && a.index === b.index && (a.type !== 'axis' || a.dir === b.dir);
  }

  const btnGamepad = document.getElementById('btn-gamepad');
  const padDot = document.getElementById('pad-dot');
  const gpModal = document.getElementById('gamepad-modal');
  const gpCloseX = document.getElementById('gp-close-x');
  const gpDone = document.getElementById('gp-done');
  const gpResetDefault = document.getElementById('gp-reset-default');
  const gpStatusDot = document.getElementById('gp-status-dot');
  const gpStatusText = document.getElementById('gp-status-text');
  const gpLiveInput = document.getElementById('gp-live-input');
  const gpBindList = document.getElementById('gp-bind-list');
  const gpStickToggle = document.getElementById('gp-stick-toggle');

  const gpState = {
    map: loadGamepadMap(),
    stickEnabled: localStorage.getItem(GP_STICK_KEY) !== '0',
    connectedKey: '',
    apiBlocked: false,
    modalOpen: false,
    listeningAction: null,
    listenBaseline: null,
    actionHeld: {},
  };

  if (gpStickToggle) gpStickToggle.checked = gpState.stickEnabled;

  function getActiveGamepads() {
    const fn = navigator.getGamepads || navigator.webkitGetGamepads;
    if (!fn) return [];
    try {
      const list = fn.call(navigator) || [];
      const active = [];
      for (let i = 0; i < list.length; i++) {
        if (list[i] && list[i].connected) active.push(list[i]);
      }
      gpState.apiBlocked = false;
      return active;
    } catch (_) {
      gpState.apiBlocked = true;
      return [];
    }
  }

  function isBindingPressed(pad, binding) {
    if (!pad || !binding) return false;
    if (binding.type === 'button') {
      const btn = pad.buttons && pad.buttons[binding.index];
      if (!btn) return false;
      return Boolean(btn.pressed || btn.value >= BTN_THRESHOLD);
    }
    if (binding.type === 'axis') {
      const val = pad.axes && pad.axes[binding.index];
      if (typeof val !== 'number') return false;
      return binding.dir > 0 ? val >= AXIS_DEADZONE : val <= -AXIS_DEADZONE;
    }
    return false;
  }

  function isActionPressed(pads, actionKey) {
    const binding = gpState.map[actionKey];
    for (const pad of pads) {
      if (isBindingPressed(pad, binding)) return true;

      // Android Bluetooth controllers often report D-Pad on HAT axes[6]/axes[7]
      if (pad.axes && pad.axes.length >= 8) {
        if (actionKey === 'left' && binding.type === 'button' && binding.index === 14 && pad.axes[6] <= -AXIS_DEADZONE) return true;
        if (actionKey === 'right' && binding.type === 'button' && binding.index === 15 && pad.axes[6] >= AXIS_DEADZONE) return true;
        if (actionKey === 'hardDrop' && binding.type === 'button' && binding.index === 12 && pad.axes[7] <= -AXIS_DEADZONE) return true;
        if (actionKey === 'softDrop' && binding.type === 'button' && binding.index === 13 && pad.axes[7] >= AXIS_DEADZONE) return true;
      }

      // Optional Left Analog Stick support
      if (gpState.stickEnabled && pad.axes && pad.axes.length >= 2) {
        if (actionKey === 'left' && pad.axes[0] <= -AXIS_DEADZONE) return true;
        if (actionKey === 'right' && pad.axes[0] >= AXIS_DEADZONE) return true;
        if (actionKey === 'softDrop' && pad.axes[1] >= AXIS_DEADZONE + 0.08) return true;
      }
    }
    return false;
  }

  function captureSnapshot(pads) {
    const set = new Set();
    for (const pad of pads) {
      if (pad.buttons) {
        pad.buttons.forEach((b, idx) => {
          if (b && (b.pressed || b.value >= BTN_THRESHOLD)) set.add(`b:${idx}`);
        });
      }
      if (pad.axes) {
        pad.axes.forEach((v, idx) => {
          if (v >= AXIS_DEADZONE + 0.15) set.add(`a:${idx}:1`);
          if (v <= -(AXIS_DEADZONE + 0.15)) set.add(`a:${idx}:-1`);
        });
      }
    }
    return set;
  }

  function detectNewInput(pads, baseline) {
    for (const pad of pads) {
      if (pad.buttons) {
        for (let idx = 0; idx < pad.buttons.length; idx++) {
          const b = pad.buttons[idx];
          if (b && (b.pressed || b.value >= BTN_THRESHOLD)) {
            if (!baseline || !baseline.has(`b:${idx}`)) {
              return { type: 'button', index: idx };
            }
          }
        }
      }
      if (pad.axes) {
        for (let idx = 0; idx < pad.axes.length; idx++) {
          const v = pad.axes[idx];
          if (v >= AXIS_DEADZONE + 0.2) {
            if (!baseline || !baseline.has(`a:${idx}:1`)) {
              return { type: 'axis', index: idx, dir: 1 };
            }
          } else if (v <= -(AXIS_DEADZONE + 0.2)) {
            if (!baseline || !baseline.has(`a:${idx}:-1`)) {
              return { type: 'axis', index: idx, dir: -1 };
            }
          }
        }
      }
    }
    return null;
  }

  function describeCurrentPressed(pads) {
    const parts = [];
    for (const pad of pads) {
      if (pad.buttons) {
        for (let idx = 0; idx < pad.buttons.length; idx++) {
          const b = pad.buttons[idx];
          if (b && (b.pressed || b.value >= BTN_THRESHOLD)) {
            parts.push(`${formatBinding({ type: 'button', index: idx })} (#${idx})`);
          }
        }
      }
      if (pad.axes) {
        for (let idx = 0; idx < pad.axes.length; idx++) {
          const v = pad.axes[idx];
          if (v >= AXIS_DEADZONE + 0.15) parts.push(formatBinding({ type: 'axis', index: idx, dir: 1 }));
          else if (v <= -(AXIS_DEADZONE + 0.15)) parts.push(formatBinding({ type: 'axis', index: idx, dir: -1 }));
        }
      }
    }
    return parts.join(' + ');
  }

  function updateGamepadStatusUI(pads) {
    const connected = pads.length > 0;
    const key = gpState.apiBlocked ? 'blocked' : (connected ? `${pads.length}:${pads[0].id || 'Gamepad'}` : 'none');
    if (key !== gpState.connectedKey) {
      gpState.connectedKey = key;
      if (padDot) padDot.classList.toggle('connected', connected);
      if (gpStatusDot) gpStatusDot.classList.toggle('connected', connected);
      if (gpStatusText) {
        if (gpState.apiBlocked) {
          gpStatusText.textContent = '瀏覽器封鎖了手把 API（請確認使用 HTTPS 網址開啟）';
        } else if (connected) {
          gpStatusText.textContent = `已連線：${pads[0].id || '外接手把'}`;
        } else {
          gpStatusText.textContent = '未偵測到手把（請連線藍芽或有線手把並按任意鍵喚醒）';
        }
      }
    }
  }

  function renderGamepadBindings() {
    if (!gpBindList) return;
    gpBindList.innerHTML = '';
    for (const action of GP_ACTIONS) {
      const row = document.createElement('div');
      row.className = 'gp-row';
      row.setAttribute('role', 'listitem');

      const nameEl = document.createElement('span');
      nameEl.className = 'gp-action-name';
      nameEl.textContent = action.label;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gp-bind-btn';
      btn.dataset.gpAction = action.key;
      const isListening = gpState.listeningAction === action.key;
      if (isListening) {
        btn.classList.add('listening');
        btn.textContent = '請按手把按鍵…';
      } else {
        btn.textContent = formatBinding(gpState.map[action.key]);
      }

      btn.addEventListener('click', () => {
        if (gpState.listeningAction === action.key) {
          gpState.listeningAction = null;
          gpState.listenBaseline = null;
        } else {
          gpState.listeningAction = action.key;
          gpState.listenBaseline = captureSnapshot(getActiveGamepads());
        }
        renderGamepadBindings();
      });

      row.appendChild(nameEl);
      row.appendChild(btn);
      gpBindList.appendChild(row);
    }
  }

  function assignBinding(actionKey, newBinding) {
    const prevBinding = gpState.map[actionKey];
    for (const other of GP_ACTIONS) {
      if (other.key !== actionKey && bindingEquals(gpState.map[other.key], newBinding)) {
        gpState.map[other.key] = prevBinding;
      }
    }
    gpState.map[actionKey] = newBinding;
    saveGamepadMap();
    gpState.listeningAction = null;
    gpState.listenBaseline = null;
    renderGamepadBindings();
    audio.rotate();
    showToast(`已設定為 ${formatBinding(newBinding)}`);
  }

  function openGamepadModal() {
    if (state.mode === 'playing') {
      togglePause();
    }
    gpState.modalOpen = true;
    gpState.listeningAction = null;
    gpState.listenBaseline = null;
    gpState.connectedKey = '';
    updateGamepadStatusUI(getActiveGamepads());
    if (gpLiveInput) gpLiveInput.textContent = '按鍵測試：請按手把任意鍵測試連線…';
    renderGamepadBindings();
    if (gpModal) gpModal.hidden = false;
  }

  function closeGamepadModal() {
    gpState.modalOpen = false;
    gpState.listeningAction = null;
    gpState.listenBaseline = null;
    if (gpModal) gpModal.hidden = true;
  }

  function triggerGamepadAction(actionKey) {
    if (actionKey === 'pause') {
      togglePause();
      return;
    }
    if (actionKey === 'rotateCW' && (state.mode === 'title' || state.mode === 'gameover' || state.mode === 'victory')) {
      startNewGame(state.startSpeed);
      return;
    }
    triggerAction(actionKey);
  }

  function pollGamepad(now) {
    const pads = getActiveGamepads();
    updateGamepadStatusUI(pads);

    if (pads.length === 0) return;

    // Remapping capture & live diagnostics while modal is open
    if (gpState.modalOpen) {
      const activeDesc = describeCurrentPressed(pads);
      if (gpLiveInput && activeDesc) {
        gpLiveInput.textContent = `偵測到輸入：${activeDesc}`;
      }
      if (gpState.listeningAction) {
        const captured = detectNewInput(pads, gpState.listenBaseline);
        if (captured) {
          assignBinding(gpState.listeningAction, captured);
        } else {
          gpState.listenBaseline = captureSnapshot(pads);
        }
      }
      return;
    }

    // Normal gameplay polling with DAS / ARR
    for (const action of GP_ACTIONS) {
      const pressed = isActionPressed(pads, action.key);
      const prev = gpState.actionHeld[action.key] || { pressed: false, since: 0, lastRepeat: 0 };
      const domBtn = document.getElementById(action.btnId);

      if (pressed && !prev.pressed) {
        if (domBtn) domBtn.classList.add('pressed');
        triggerGamepadAction(action.key);
        gpState.actionHeld[action.key] = { pressed: true, since: now, lastRepeat: now };
      } else if (pressed && prev.pressed) {
        if (action.repeatable && state.mode === 'playing') {
          if (now - prev.since >= action.das && now - prev.lastRepeat >= action.arr) {
            triggerGamepadAction(action.key);
            prev.lastRepeat = now;
          }
        }
      } else if (!pressed && prev.pressed) {
        if (domBtn) domBtn.classList.remove('pressed');
        gpState.actionHeld[action.key] = { pressed: false, since: 0, lastRepeat: 0 };
      }
    }
  }

  /* ========================================================================
     PC KEYBOARD REMAPPING + SMOOTH DAS/ARR + TABBED INPUT MODAL
     ======================================================================== */
  const KB_STORAGE_KEY = 'pt99_kb_map_v1';

  const KB_ACTIONS = [
    { key: 'left', label: '向左移動', btnId: 'btn-left', repeatable: true, das: 140, arr: 40 },
    { key: 'right', label: '向右移動', btnId: 'btn-right', repeatable: true, das: 140, arr: 40 },
    { key: 'softDrop', label: '加速下落', btnId: 'btn-down', repeatable: true, das: 70, arr: 34 },
    { key: 'hardDrop', label: '瞬間落下', btnId: 'btn-up', repeatable: false },
    { key: 'rotateCW', label: '順時針旋轉', btnId: 'btn-a', repeatable: false },
    { key: 'rotateCCW', label: '逆時針旋轉', btnId: 'btn-b', repeatable: false },
    { key: 'hold', label: '暫存方塊 (HOLD)', btnId: 'btn-hold', repeatable: false },
    { key: 'pause', label: '開始 / 暫停', btnId: 'btn-start', repeatable: false },
    { key: 'fullscreen', label: '切換全螢幕', btnId: 'btn-fullscreen', repeatable: false },
  ];

  const DEFAULT_KB_MAP = {
    left: 'ArrowLeft',
    right: 'ArrowRight',
    softDrop: 'ArrowDown',
    hardDrop: 'Space',
    rotateCW: 'ArrowUp',
    rotateCCW: 'KeyZ',
    hold: 'KeyC',
    pause: 'KeyP',
    fullscreen: 'KeyF',
  };

  function loadKeyboardMap() {
    try {
      const raw = localStorage.getItem(KB_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_KB_MAP };
      const parsed = JSON.parse(raw);
      const merged = { ...DEFAULT_KB_MAP };
      for (const action of KB_ACTIONS) {
        if (typeof parsed[action.key] === 'string' && parsed[action.key].length > 0) {
          merged[action.key] = parsed[action.key];
        }
      }
      return merged;
    } catch (_) {
      return { ...DEFAULT_KB_MAP };
    }
  }

  function saveKeyboardMap() {
    try {
      localStorage.setItem(KB_STORAGE_KEY, JSON.stringify(kbState.map));
    } catch (_) {}
  }

  function formatKeyCode(code) {
    if (!code) return '未設定';
    const special = {
      ArrowLeft: '←',
      ArrowRight: '→',
      ArrowUp: '↑',
      ArrowDown: '↓',
      Space: 'Space',
      Enter: 'Enter',
      NumpadEnter: 'Num Enter',
      ShiftLeft: 'L-Shift',
      ShiftRight: 'R-Shift',
      ControlLeft: 'L-Ctrl',
      ControlRight: 'R-Ctrl',
      AltLeft: 'L-Alt',
      AltRight: 'R-Alt',
      Tab: 'Tab',
      Backspace: 'Backspace',
      Backquote: '`',
      Minus: '-',
      Equal: '=',
      BracketLeft: '[',
      BracketRight: ']',
      Backslash: '\\',
      Semicolon: ';',
      Quote: "'",
      Comma: ',',
      Period: '.',
      Slash: '/',
    };
    if (special[code]) return special[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
    return code;
  }

  const tabKeyboard = document.getElementById('tab-keyboard');
  const tabGamepad = document.getElementById('tab-gamepad');
  const kbPanel = document.getElementById('kb-panel');
  const gpPanel = document.getElementById('gp-panel');
  const kbBindList = document.getElementById('kb-bind-list');
  const kbResetDefault = document.getElementById('kb-reset-default');
  const kbDone = document.getElementById('kb-done');

  const kbState = {
    map: loadKeyboardMap(),
    listeningAction: null,
    activeTab: 'keyboard',
    held: new Map(), // actionKey -> { das, arr }
  };

  function clearKbRepeats() {
    for (const [key, timers] of kbState.held.entries()) {
      clearTimeout(timers.das);
      clearInterval(timers.arr);
      const act = KB_ACTIONS.find((a) => a.key === key);
      if (act) {
        const domBtn = document.getElementById(act.btnId);
        if (domBtn) domBtn.classList.remove('pressed');
      }
    }
    kbState.held.clear();
  }

  function renderKeyboardBindings() {
    if (!kbBindList) return;
    kbBindList.innerHTML = '';
    for (const action of KB_ACTIONS) {
      const row = document.createElement('div');
      row.className = 'gp-row';
      row.setAttribute('role', 'listitem');

      const nameEl = document.createElement('span');
      nameEl.className = 'gp-action-name';
      nameEl.textContent = action.label;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gp-bind-btn';
      btn.dataset.kbAction = action.key;
      const isListening = kbState.listeningAction === action.key;
      if (isListening) {
        btn.classList.add('listening');
        btn.textContent = '請按鍵盤按鍵…';
      } else {
        btn.textContent = formatKeyCode(kbState.map[action.key]);
      }

      btn.addEventListener('click', () => {
        if (kbState.listeningAction === action.key) {
          kbState.listeningAction = null;
        } else {
          kbState.listeningAction = action.key;
        }
        renderKeyboardBindings();
      });

      row.appendChild(nameEl);
      row.appendChild(btn);
      kbBindList.appendChild(row);
    }
  }

  function assignKeyboardBinding(actionKey, newCode) {
    const prevCode = kbState.map[actionKey];
    for (const other of KB_ACTIONS) {
      if (other.key !== actionKey && kbState.map[other.key] === newCode) {
        kbState.map[other.key] = prevCode;
      }
    }
    kbState.map[actionKey] = newCode;
    saveKeyboardMap();
    kbState.listeningAction = null;
    renderKeyboardBindings();
    audio.rotate();
    showToast(`鍵盤已設定為 ${formatKeyCode(newCode)}`);
  }

  function setInputModalTab(tab) {
    kbState.activeTab = tab;
    kbState.listeningAction = null;
    gpState.listeningAction = null;
    gpState.listenBaseline = null;

    const isKb = tab === 'keyboard';
    if (tabKeyboard) {
      tabKeyboard.classList.toggle('active', isKb);
      tabKeyboard.setAttribute('aria-selected', String(isKb));
    }
    if (tabGamepad) {
      tabGamepad.classList.toggle('active', !isKb);
      tabGamepad.setAttribute('aria-selected', String(!isKb));
    }
    if (kbPanel) kbPanel.hidden = !isKb;
    if (gpPanel) gpPanel.hidden = isKb;

    if (isKb) {
      renderKeyboardBindings();
    } else {
      updateGamepadStatusUI(getActiveGamepads());
      renderGamepadBindings();
    }
  }

  function openInputModal() {
    clearKbRepeats();
    openGamepadModal();
    const hasPad = getActiveGamepads().length > 0;
    const isFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    const defaultTab = (!hasPad && isFinePointer) ? 'keyboard' : 'gamepad';
    setInputModalTab(defaultTab);
  }

  function closeInputModal() {
    kbState.listeningAction = null;
    closeGamepadModal();
  }

  function executeKeyboardAction(actionKey) {
    audio.unlock();
    if (actionKey === 'pause') {
      togglePause();
    } else if (actionKey === 'fullscreen') {
      toggleFullscreen();
    } else {
      triggerAction(actionKey);
    }
  }

  function findActionForKeyCode(code) {
    for (const action of KB_ACTIONS) {
      if (kbState.map[action.key] === code) return action;
    }
    return null;
  }

  window.addEventListener('keydown', (e) => {
    // Modal open: handle Escape or key-binding capture
    if (gpState.modalOpen) {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (kbState.listeningAction) {
          kbState.listeningAction = null;
          renderKeyboardBindings();
        } else if (gpState.listeningAction) {
          gpState.listeningAction = null;
          renderGamepadBindings();
        } else {
          closeInputModal();
        }
        return;
      }
      if (kbState.activeTab === 'keyboard' && kbState.listeningAction) {
        e.preventDefault();
        assignKeyboardBinding(kbState.listeningAction, e.code);
        return;
      }
      return;
    }

    // Convenience: Enter starts/pauses from title or pause if not bound elsewhere
    let action = findActionForKeyCode(e.code);
    if (!action && e.code === 'Enter') {
      action = KB_ACTIONS.find((a) => a.key === 'pause');
    }
    if (!action) return;

    e.preventDefault();
    if (e.repeat) return; // Use our own crisp DAS/ARR instead of OS repeat

    const domBtn = document.getElementById(action.btnId);
    if (domBtn) domBtn.classList.add('pressed');

    executeKeyboardAction(action.key);

    if (action.repeatable) {
      const prev = kbState.held.get(action.key);
      if (prev) {
        clearTimeout(prev.das);
        clearInterval(prev.arr);
      }
      const dasId = setTimeout(() => {
        const arrId = setInterval(() => {
          if (state.mode === 'playing') executeKeyboardAction(action.key);
        }, action.arr);
        kbState.held.set(action.key, { das: dasId, arr: arrId });
      }, action.das);
      kbState.held.set(action.key, { das: dasId, arr: null });
    } else {
      kbState.held.set(action.key, { das: null, arr: null });
    }
  });

  window.addEventListener('keyup', (e) => {
    let action = findActionForKeyCode(e.code);
    if (!action && e.code === 'Enter') {
      action = KB_ACTIONS.find((a) => a.key === 'pause');
    }
    if (!action) return;

    const prev = kbState.held.get(action.key);
    if (prev) {
      clearTimeout(prev.das);
      clearInterval(prev.arr);
      kbState.held.delete(action.key);
    }
    const domBtn = document.getElementById(action.btnId);
    if (domBtn) domBtn.classList.remove('pressed');
  });

  window.addEventListener('blur', clearKbRepeats);

  if (btnGamepad) {
    btnGamepad.addEventListener('click', () => {
      vibrate(6);
      openInputModal();
    });
  }

  if (tabKeyboard) tabKeyboard.addEventListener('click', () => setInputModalTab('keyboard'));
  if (tabGamepad) tabGamepad.addEventListener('click', () => setInputModalTab('gamepad'));
  if (gpCloseX) gpCloseX.addEventListener('click', closeInputModal);
  if (gpDone) gpDone.addEventListener('click', closeInputModal);
  if (kbDone) kbDone.addEventListener('click', closeInputModal);

  if (gpModal) {
    gpModal.addEventListener('click', (e) => {
      if (e.target === gpModal) closeInputModal();
    });
  }

  if (kbResetDefault) {
    kbResetDefault.addEventListener('click', () => {
      vibrate(8);
      kbState.map = { ...DEFAULT_KB_MAP };
      saveKeyboardMap();
      kbState.listeningAction = null;
      renderKeyboardBindings();
      showToast('已恢復鍵盤預設按鍵配置');
    });
  }

  if (gpResetDefault) {
    gpResetDefault.addEventListener('click', () => {
      vibrate(8);
      gpState.map = cloneDefaultMap();
      gpState.stickEnabled = true;
      if (gpStickToggle) gpStickToggle.checked = true;
      localStorage.setItem(GP_STICK_KEY, '1');
      saveGamepadMap();
      gpState.listeningAction = null;
      renderGamepadBindings();
      showToast('已恢復 Xbox 預設按鍵配置');
    });
  }

  if (gpStickToggle) {
    gpStickToggle.addEventListener('change', () => {
      gpState.stickEnabled = gpStickToggle.checked;
      localStorage.setItem(GP_STICK_KEY, gpState.stickEnabled ? '1' : '0');
    });
  }

  window.addEventListener('gamepadconnected', (e) => {
    updateGamepadStatusUI(getActiveGamepads());
    showToast(`手把已連線：${(e.gamepad.id || '外接手把').slice(0, 28)}`, 3000);
  });

  window.addEventListener('gamepaddisconnected', () => {
    updateGamepadStatusUI(getActiveGamepads());
    showToast('外接手把已中斷連線');
  });

  /* ========================================================================
     INITIALIZATION
     ======================================================================== */
  applyTheme(THEMES[state.themeIdx]);
  updateHUD();
  updateLED();
  syncFullscreenUI();
  updateGamepadStatusUI(getActiveGamepads());
  requestAnimationFrame(tick);
})();
