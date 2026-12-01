/* Pocket Zen Sort v2 — Pocket Sort-like 15-slot table, Deal, Rent, frost, per-table music. */
(function () {
  'use strict';

  const Logic = window.PZSLogic;
  const THEMES = window.PZSThemes.THEMES;
  const CAP = Logic.CAP;
  const SLOTS = Logic.SLOT_COUNT;
  const COLS = Logic.GRID_COLS;
  const ROWS = Logic.GRID_ROWS;
  const MAX_COINS = 160;
  const MAX_RANK = Logic.MAX_RANK;
  const COIN_H = 0.105;
  const COIN_R = 0.36;
  const BASE_Y = 0.13;
  const VALUES = ['1', '5', '25', '100', '500', '2.5K'];
  const COUNT_COLORS = ['#ff5f7e', '#ff8a3d', '#ffd23f', '#b8e63a', '#43d17a', '#3ddad4', '#3db7ff', '#6b8cff', '#b06bff', '#ffcf3a'];
  const PHRASES = ['Тихая гармония', 'Монеты нашли дом', 'Дыхание ровное', 'Свет на латуни', 'Шёлк и покой', 'Ровный ритм', 'Тёплый вечер', 'Ясная мысль'];

  const $ = s => document.querySelector(s);
  const $$ = s => Array.prototype.slice.call(document.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const nowSec = () => performance.now() / 1000;
  const fmtTime = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  const hexToInt = hex => parseInt(hex.replace('#', ''), 16);
  const rgba = (hex, a) => {
    const n = hexToInt(hex);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };
  const shuffleArray = a => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  const valueLabel = r => VALUES[Math.max(0, Math.min(VALUES.length - 1, r))];
  function vibrantColor(hex) {
    const c = new THREE.Color(hex);
    const hsl = {};
    c.getHSL(hsl);
    c.setHSL(hsl.h, Math.min(.95, hsl.s * 1.05 + .04), Math.max(.30, Math.min(.44, hsl.l * .78)));
    return c;
  }

  const el = {
    stage: $('#stage'), canvas: $('#scene'), hud: $('#hud'), bottomDock: $('#bottom-dock'),
    hudTable: $('#hud-table'), hudLevel: $('#hud-level'), hudScore: $('#hud-score'),
    hudCoins: $('#hud-coins'), hudProgress: $('#hud-progress'),
    tagMystery: $('#tag-mystery'), tagFrozen: $('#tag-frozen'), tagRent: $('#tag-rent'),
    dealBtn: $('#btn-deal'), dealHint: $('#deal-hint'),
    boosterUndo: $('#booster-undo'), boosterShuffle: $('#booster-shuffle'), boosterHammer: $('#booster-hammer'),
    chargesUndo: $('#charges-undo'), chargesShuffle: $('#charges-shuffle'), chargesHammer: $('#charges-hammer'),
    energyUndo: $('#energy-undo'), energyShuffle: $('#energy-shuffle'), energyHammer: $('#energy-hammer'),
    menuTableName: $('#menu-table-name'), menuLevelName: $('#menu-level-name'), menuCoins: $('#menu-coins'),
    btnContinue: $('#btn-continue'), tableGrid: $('#table-grid'), levelGrid: $('#level-grid'),
    levelsTableNumber: $('#levels-table-number'), levelsTableName: $('#levels-table-name'),
    levelsSummary: $('#levels-summary'), btnPlayNext: $('#btn-play-next'),
    completeEyebrow: $('#complete-eyebrow'), completeTitle: $('#complete-title'), completeSub: $('#complete-sub'),
    completeMerges: $('#complete-merges'), completeMoves: $('#complete-moves'), completeCoins: $('#complete-coins'),
    toast: $('#toast'), soundWave: $('#sound-wave'),
    setSound: $('#set-sound'), setMusic: $('#set-music'), setVibration: $('#set-vibration'),
    setSleep: $('#set-sleep'), setZoom: $('#set-zoom'), zoomValue: $('#zoom-value'),
    zoomOut: $('#zoom-out'), zoomIn: $('#zoom-in'),
    qualitySeg: $('#quality-seg'), btnReset: $('#btn-reset'),
    failShuffle: $('#btn-fail-shuffle')
  };

  const G = {
    screen: 'menu', level: null, state: null, history: [], theme: THEMES[0], table: 0,
    sessionActive: false, isDemo: false, finished: false, busy: false, hammerMode: false,
    selected: -1, hoverSlot: -1, lift: 0,
    slotPositions: [], slotVisuals: [], instanceSet: null,
    moveAnim: null, flightMap: new Map(), mergeState: null, shuffleFx: null,
    pendingComplete: null, unlockFx: {}, invalidFx: null, bursts: [], rings: [], coinFlies: [],
    moves: 0, startedAt: 0, boosters: null, levelTable: 0,
    cameraTarget: new THREE.Vector3(0, 9, 9), camReady: false,
    qualityRatio: 1, autoRatio: 1, fps: 60, fpsFrames: 0, fpsTime: 0,
    pointer: null, emblemCache: new Map(), tableTextureCache: new Map(),
    ambient: null, lastFrame: 0, actionId: 0, no3d: false, deadlockShown: false,
    sleepMode: false, lastHudScore: 0, zoom: 1, pointers: new Map(), pinching: false, pinch: null
  };

  let progress = null;
  let renderer = null, scene = null, camera = null;
  let envTexture = null, hemi = null, keyLight = null, rimLight = null, accentLight = null;
  let tableGroup = null, propsGroup = null, coinGroup = null, slotsGroup = null, particlesGroup = null, effectsGroup = null;
  let coinGeo = null, emblemGeo = null;
  let dummy = null, qFlat = null, qYaw = null, qTmp = null, vTmp = null;
  let softTex = null, flameTex = null, shadowTex = null, frostTex = null, rentTex = null;

  const Bridge = (typeof window !== 'undefined' && window.AndroidBridge) ? window.AndroidBridge : null;

  /* ---------- save ---------- */
  function loadProgress() {
    let raw = null;
    try {
      if (Bridge && typeof Bridge.loadPrefs === 'function') {
        const s = Bridge.loadPrefs();
        if (s) raw = JSON.parse(s);
      }
    } catch (e) { raw = null; }
    if (!raw) {
      try {
        const s = localStorage.getItem(Logic.SAVE_KEY);
        if (s) raw = JSON.parse(s);
      } catch (e) { raw = null; }
    }
    return Logic.normalizeProgress(raw);
  }
  function persistNow() {
    try { localStorage.setItem(Logic.SAVE_KEY, JSON.stringify(progress)); } catch (e) { }
    try { if (Bridge && typeof Bridge.savePrefs === 'function') Bridge.savePrefs(JSON.stringify(progress)); } catch (e) { }
  }
  let persistTimer = null;
  function persistLater() {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(function () { persistTimer = null; persistNow(); }, 140);
  }
  function haptic(ms) {
    if (!progress.settings.vibration) return;
    try { if (Bridge && typeof Bridge.vibrate === 'function') { Bridge.vibrate(ms | 0); return; } } catch (e) { }
    try { if (navigator.vibrate) navigator.vibrate(ms | 0); } catch (e) { }
  }

  /* ---------- audio: ASMR SFX + per-table generative music ---------- */
  class ZenAudio {
    constructor() {
      this.ctx = null; this.master = null; this.sfx = null; this.music = null;
      this.reverb = null; this.wet = null; this.noise = null;
      this.enabled = true; this.musicEnabled = true; this.active = true;
      this.pad = null; this.musicTimer = null; this.musicTable = -1; this.wantedTable = 0;
      this.bellIndex = 0; this.sleepMode = false; this.musicStep = 0;
    }
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) { } }
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        const ctx = this.ctx;
        this.master = ctx.createGain();
        this.master.gain.value = 1;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18; comp.knee.value = 20; comp.ratio.value = 2.5;
        this.master.connect(comp); comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);
        this.music = ctx.createGain(); this.music.gain.value = 1; this.music.connect(this.master);
        this.reverb = ctx.createConvolver();
        this.reverb.buffer = this.makeImpulse(1.8, 2.6);
        this.wet = ctx.createGain(); this.wet.gain.value = 0.22;
        this.reverb.connect(this.wet); this.wet.connect(this.sfx);
        this.noise = this.makeNoise(1.0);
        this.applyVolume(true);
        this.setTheme(this.wantedTable);
        try { ctx.resume(); } catch (e) { }
      } catch (e) { this.ctx = null; }
    }
    makeImpulse(seconds, decay) {
      const ctx = this.ctx, rate = ctx.sampleRate, len = Math.max(1, Math.floor(rate * seconds));
      const buf = ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * 0.5;
        }
      }
      return buf;
    }
    makeNoise(seconds) {
      const ctx = this.ctx, len = Math.floor(ctx.sampleRate * seconds);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    }
    applyVolume(immediate) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const sfxTarget = (this.enabled && this.active) ? 0.7 : 0;
      const musicTarget = (this.musicEnabled && this.active) ? 0.9 : 0;
      this.sfx.gain.cancelScheduledValues(t);
      this.sfx.gain.setTargetAtTime(sfxTarget, t, immediate ? 0.01 : 0.08);
      this.music.gain.cancelScheduledValues(t);
      this.music.gain.setTargetAtTime(musicTarget, t, immediate ? 0.01 : 0.10);
      if (this.pad && this.pad.gain) {
        this.pad.gain.gain.setTargetAtTime(this.musicEnabled ? (this.sleepMode ? 0.014 : 0.020) : 0, t, 0.2);
      }
    }
    setEnabled(on) { this.enabled = !!on; if (on) this.ensure(); this.applyVolume(false); }
    setMusicEnabled(on) { this.musicEnabled = !!on; if (on) this.ensure(); this.applyVolume(false); }
    setActive(on) { this.active = !!on; this.applyVolume(false); }
    setSleepMode(on) {
      this.sleepMode = !!on;
      if (this.ctx) this.startMusic(this.wantedTable);
    }
    setTheme(table) {
      this.wantedTable = table;
      if (!this.ctx) return;
      if (this.musicTable === table && this.pad) return;
      this.startMusic(table);
    }
    stopMusic() {
      if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
      if (this.pad) {
        try {
          this.pad.oscs.forEach(function (o) { try { o.stop(); } catch (e) { } });
          if (this.pad.lfo) { try { this.pad.lfo.stop(); } catch (e) { } }
        } catch (e) { }
        this.pad = null;
      }
      this.musicTable = -1;
    }
    startMusic(table) {
      if (!this.ctx || !this.music) return;
      this.stopMusic();
      const ctx = this.ctx;
      const sleep = this.sleepMode;
      const scales = [
        [0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 3, 7, 8],
        [0, 2, 4, 6, 7, 9], [0, 2, 5, 7, 9], [0, 1, 5, 7, 8]
      ];
      const roots = [45, 47, 48, 50, 52, 53, 55, 57, 59, 60, 62, 64];
      const scale = scales[table % scales.length];
      const rootMidi = roots[(table * 7 + 3) % roots.length] - (sleep ? 5 : 0);
      const freq = m => 440 * Math.pow(2, (m - 69) / 12);
      const root = freq(rootMidi);
      const tempo = sleep ? (38 + (table % 5)) : (54 + (table * 7) % 13);
      const beat = 60 / tempo;
      const gain = ctx.createGain();
      gain.gain.value = sleep ? 0.014 : 0.020;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = sleep ? 300 + (table % 4) * 35 : 480 + (table % 5) * 70; filter.Q.value = 0.8;
      gain.connect(filter); filter.connect(this.music);
      const oscs = [];
      const notes = sleep ? [0, 7, 12] : [0, 7, 12, 19];
      notes.forEach(function (semi, i) {
        const o = ctx.createOscillator();
        o.type = i === 1 ? 'triangle' : 'sine';
        o.frequency.value = freq(rootMidi + semi) * (i === notes.length - 1 ? 1.003 : 1);
        o.detune.value = (i - 1.5) * (sleep ? 2 : 4);
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.9 : (i === 1 ? 0.40 : 0.22);
        o.connect(g); g.connect(gain);
        o.start();
        oscs.push(o);
      });
      const lfo = ctx.createOscillator();
      lfo.frequency.value = sleep ? 0.025 + (table % 5) * 0.003 : 0.04 + (table % 7) * 0.005;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = sleep ? 70 : 120;
      lfo.connect(lfoGain); lfoGain.connect(filter.frequency);
      lfo.start();
      const drone = ctx.createOscillator();
      drone.type = 'sine'; drone.frequency.value = root / 2;
      const dg = ctx.createGain(); dg.gain.value = sleep ? 0.22 : 0.16;
      drone.connect(dg); dg.connect(gain); drone.start();
      oscs.push(drone);
      this.pad = { gain: gain, filter: filter, oscs: oscs, lfo: lfo };
      this.musicTable = table;
      this.musicStep = 0;
      const self = this;
      const motif = [];
      const mrng = Logic.mulberry32(Logic.hashSeed(table * 71 + 9));
      for (let i = 0; i < 16; i++) motif.push(Math.floor(mrng() * scale.length));
      const stepMs = beat * 500; // eighth notes
      this.musicTimer = setInterval(function () {
        if (!self.ctx || !self.musicEnabled || !self.active) return;
        const step = self.musicStep++;
        const pos = step % 8, bar = Math.floor(step / 8);
        const deg = scale[motif[(bar * 2 + pos) % motif.length]];
        if (pos === 0) {
          self.musicTone(freq(rootMidi - 12 + scale[motif[bar % motif.length]]), beat * 2.6, 'sine', sleep ? 0.016 : 0.024, 0);
        }
        if (sleep) {
          if (pos === 2 || pos === 6) {
            self.musicTone(freq(rootMidi + 12 + scale[motif[(bar * 3 + pos) % motif.length]]), 3.4, 'sine', 0.010, 0);
          }
          if (pos === 0 && bar % 4 === 3) {
            self.musicTone(freq(rootMidi + 24 + scale[motif[bar % motif.length]]), 4.0, 'sine', 0.008, 0.12);
          }
        } else {
          if (pos === 0) self.musicKick(0.030);
          if (pos === 4) self.musicKick(0.015);
          if (pos % 2 === 1) self.musicShaker(0.0055);
          if (pos % 2 === 0) {
            self.musicTone(freq(rootMidi + 12 + deg + (pos >= 4 ? 12 : 0)), 1.05, 'triangle', 0.009 + (pos === 0 ? 0.004 : 0), 0);
          }
        }
      }, stepMs);
    }
    musicKick(vol) {
      if (!this.ctx || !this.music) return;
      const ctx = this.ctx, t0 = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(78, t0);
      o.frequency.exponentialRampToValueAtTime(36, t0 + 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
      o.connect(g); g.connect(this.music);
      o.start(t0); o.stop(t0 + 0.27);
    }
    musicShaker(vol) {
      if (!this.ctx || !this.music || !this.noise) return;
      const ctx = this.ctx, t0 = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this.noise;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
      src.connect(hp); hp.connect(g); g.connect(this.music);
      if (this.reverb) { const send = ctx.createGain(); send.gain.value = 0.15; g.connect(send); send.connect(this.reverb); }
      src.start(t0); src.stop(t0 + 0.09);
    }
    musicTone(freq, dur, type, vol, delay) {
      if (!this.ctx || !this.music) return;
      const ctx = this.ctx, t0 = ctx.currentTime + (delay || 0);
      const o = ctx.createOscillator();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.music);
      if (this.reverb) { const send = ctx.createGain(); send.gain.value = 0.4; g.connect(send); send.connect(this.reverb); }
      o.start(t0); o.stop(t0 + dur + 0.05);
    }
    tone(freq, dur, type, vol, delay, withReverb) {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx, t0 = ctx.currentTime + (delay || 0);
      const o = ctx.createOscillator();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.sfx);
      if (withReverb !== false && this.reverb) {
        const send = ctx.createGain(); send.gain.value = 0.3; g.connect(send); send.connect(this.reverb);
      }
      o.start(t0); o.stop(t0 + dur + 0.03);
    }
    knock(base, vol, dur) {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx, t0 = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this.noise;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = base + Math.random() * 260; bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bp); bp.connect(g); g.connect(this.sfx);
      src.start(t0); src.stop(t0 + dur + 0.02);
      this.tone(170 + Math.random() * 90, dur * 0.8, 'sine', vol * 0.45, 0, false);
    }
    ui() { this.knock(1200, 0.04, 0.045); }
    select() { this.knock(820, 0.09, 0.08); this.tone(330 + Math.random() * 40, 0.10, 'sine', 0.022, 0, false); }
    place() { this.knock(600, 0.065, 0.07); }
    invalid() { this.tone(140, 0.16, 'sine', 0.035, 0); this.knock(360, 0.03, 0.10); }
    merge(combo) {
      if (!this.ctx || !this.enabled) return;
      const scale = [293.66, 329.63, 392.00, 440.00, 523.25, 587.33];
      const base = (combo || 0) % 3;
      for (let i = 0; i < 5; i++) {
        this.tone(scale[(base + i) % scale.length] * (i >= 3 ? 2 : 1), 1.0, 'triangle', 0.05 - i * 0.004, i * 0.055, true);
      }
      this.tone(146.83, 1.4, 'sine', 0.04, 0, true);
      this.knock(500, 0.05, 0.18);
    }
    deal() { this.knock(1000, 0.05, 0.08); this.tone(261.63, 0.28, 'triangle', 0.025, 0.04, true); this.tone(392.0, 0.32, 'sine', 0.02, 0.12, true); }
    unlock() { this.tone(659.25, 0.7, 'sine', 0.045, 0, true); this.tone(987.77, 0.9, 'sine', 0.03, 0.08, true); }
    booster() { this.knock(920, 0.06, 0.16); this.tone(392, 0.4, 'sine', 0.025, 0.02, true); }
    win() {
      [293.66, 329.63, 392.00, 440.00, 523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 1.2, 'triangle', 0.045, i * 0.085, true));
      this.tone(146.83, 1.9, 'sine', 0.045, 0, true);
    }
  }
  const audio = new ZenAudio();

  /* ---------- three setup ---------- */
  function initThree() {
    try {
      renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setClearColor(0x000000, 0);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = false;
    } catch (e) {
      G.no3d = true; showToast('WebGL недоступен'); return;
    }
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
    camera.position.set(0, 14, 8);
    envTexture = makeEnvironment();
    scene.environment = envTexture;
    scene.fog = new THREE.FogExp2(hexToInt(THEMES[0].bgBottom), 0.008);
    hemi = new THREE.HemisphereLight(0xffffff, hexToInt(THEMES[0].bgBottom), 0.65); scene.add(hemi);
    keyLight = new THREE.DirectionalLight(0xfff2de, 1.25); keyLight.position.set(4.5, 9, 6.5); scene.add(keyLight);
    rimLight = new THREE.DirectionalLight(0xd9e6ff, 0.5); rimLight.position.set(-5, 5, -6); scene.add(rimLight);
    accentLight = new THREE.PointLight(hexToInt(THEMES[0].accent), 0.7, 16, 1.8); accentLight.position.set(-3.2, 3.4, 2.2); scene.add(accentLight);
    tableGroup = new THREE.Group(); scene.add(tableGroup);
    propsGroup = new THREE.Group(); scene.add(propsGroup);
    coinGroup = new THREE.Group(); scene.add(coinGroup);
    slotsGroup = new THREE.Group(); scene.add(slotsGroup);
    particlesGroup = new THREE.Group(); scene.add(particlesGroup);
    effectsGroup = new THREE.Group(); scene.add(effectsGroup);
    softTex = makeSoftTexture(64);
    flameTex = makeFlameTexture(64);
    shadowTex = makeShadowTexture(128);
    frostTex = makeFrostTexture(96);
    rentTex = makeRentTexture(192);
    coinGeo = makeCoinGeometry();
    emblemGeo = new THREE.CircleGeometry(0.255, 32);
    dummy = new THREE.Object3D();
    qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    qYaw = new THREE.Quaternion();
    qTmp = new THREE.Quaternion();
    vTmp = new THREE.Vector3();
    resizeStage();
    if (window.ResizeObserver) new ResizeObserver(function () { resizeStage(); }).observe(el.stage);
    window.addEventListener('resize', function () { syncSpacing(); resizeStage(); });
  }

  function resizeStage() {
    if (!renderer) return;
    const w = el.stage.clientWidth || window.innerWidth;
    const h = el.stage.clientHeight || window.innerHeight;
    if (w < 2 || h < 2) return;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fitCamera(true);
  }
  function pixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    let r;
    if (progress && progress.settings.quality === 'eco') r = Math.min(dpr, 1.25);
    else if (progress && progress.settings.quality === 'high') r = Math.min(dpr, 3);
    else r = Math.min(dpr, 2.25) * G.autoRatio;
    return Math.max(1, Math.min(3, r));
  }
  function makeEnvironment() {
    const faces = [];
    for (let i = 0; i < 6; i++) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 64);
      if (i === 2) { g.addColorStop(0, '#fff8e8'); g.addColorStop(1, '#b9a98e'); }
      else { g.addColorStop(0, '#6b604f'); g.addColorStop(1, '#2a231b'); }
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      x.fillStyle = 'rgba(255,250,235,.85)';
      x.beginPath(); x.arc(18 + (i % 3) * 10, 14 + (i % 2) * 12, 9, 0, Math.PI * 2); x.fill();
      faces.push(c);
    }
    const tex = new THREE.CubeTexture(faces); tex.needsUpdate = true; tex.encoding = THREE.sRGBEncoding; return tex;
  }
  function makeCoinGeometry() {
    const r = COIN_R;
    const pts = [
      new THREE.Vector2(0, 0), new THREE.Vector2(r * 0.80, 0),
      new THREE.Vector2(r * 0.95, 0.007), new THREE.Vector2(r, 0.028),
      new THREE.Vector2(r, 0.086), new THREE.Vector2(r * 0.96, 0.103),
      new THREE.Vector2(r * 0.74, 0.11), new THREE.Vector2(0, 0.11)
    ];
    const geo = new THREE.LatheGeometry(pts, 72);
    // Reeded / milled coin edge: radial micro-ridges around the rim.
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const rad = Math.hypot(x, z);
      if (rad > r * 0.93 && y > 0.018 && y < 0.096) {
        const ang = Math.atan2(z, x);
        const ridge = 1 + 0.018 * Math.sin(ang * 34);
        pos.setX(i, x * ridge);
        pos.setZ(i, z * ridge);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }
  function makeSoftTexture(size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.75)');
    g.addColorStop(0.65, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  function makeFlameTexture(size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(size / 2, size * .62, 0, size / 2, size * .62, size / 2);
    g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(.25, 'rgba(255,220,150,.9)');
    g.addColorStop(.6, 'rgba(255,140,55,.35)'); g.addColorStop(1, 'rgba(255,90,30,0)');
    x.fillStyle = g; x.beginPath(); x.ellipse(size / 2, size * .62, size * .23, size * .36, 0, 0, Math.PI * 2); x.fill();
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  function makeShadowTexture(size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.5, 'rgba(0,0,0,.23)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  }
  function makeFrostTexture(size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'); x.translate(size / 2, size / 2);
    x.strokeStyle = 'rgba(225,250,255,.95)'; x.lineWidth = 4; x.shadowColor = '#8bd8ff'; x.shadowBlur = 10;
    for (let i = 0; i < 6; i++) {
      x.save(); x.rotate(i * Math.PI / 3);
      x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -size * .36); x.stroke();
      x.beginPath(); x.moveTo(0, -size * .25); x.lineTo(-size * .10, -size * .33); x.moveTo(0, -size * .25); x.lineTo(size * .10, -size * .33); x.stroke();
      x.restore();
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  function makeRentTexture(size) {
    const c = document.createElement('canvas'); c.width = size; c.height = size / 2;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(30,16,7,.80)'; x.beginPath();
    if (x.roundRect) x.roundRect(4, 4, size - 8, size / 2 - 8, 18); else x.rect(4, 4, size - 8, size / 2 - 8);
    x.fill();
    x.strokeStyle = 'rgba(255,196,100,.9)'; x.lineWidth = 4; x.stroke();
    x.fillStyle = '#ffd28a'; x.font = 'bold 54px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('RENT', size / 2, size / 4 + 2);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }

  function makeTableTexture(theme, tableIndex) {
    if (G.tableTextureCache.has(tableIndex)) return G.tableTextureCache.get(tableIndex);
    const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    const rng = Logic.mulberry32(Logic.hashSeed(tableIndex * 37 + 11));
    const g = x.createRadialGradient(S * .45, S * .40, S * .04, S * .5, S * .5, S * .72);
    g.addColorStop(0, theme.table2); g.addColorStop(.58, theme.table); g.addColorStop(1, theme.bgBottom);
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    if (theme.grain === 'wood') {
      x.save(); x.translate(S / 2, S / 2);
      for (let i = 0; i < 40; i++) {
        const r = 70 + i * 13 + rng() * 10;
        x.strokeStyle = 'rgba(255,235,200,' + (0.018 + rng() * 0.03) + ')'; x.lineWidth = 1 + rng() * 3;
        x.beginPath();
        for (let a = 0; a <= 64; a++) {
          const ang = a / 64 * Math.PI * 2;
          const rr = r + Math.sin(ang * 5 + i) * 4 + Math.sin(ang * 13 + i * 2) * 2;
          const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr * .98;
          if (!a) x.moveTo(px, py); else x.lineTo(px, py);
        }
        x.stroke();
      }
      x.restore();
    } else if (theme.grain === 'stone') {
      for (let i = 0; i < 12; i++) {
        x.strokeStyle = 'rgba(255,255,250,' + (0.04 + rng() * 0.07) + ')'; x.lineWidth = .8 + rng() * 2;
        let px = rng() * S, py = rng() * S; x.beginPath(); x.moveTo(px, py);
        for (let k = 0; k < 5; k++) {
          px += (rng() - .5) * S * .4; py += (rng() - .5) * S * .4;
          x.quadraticCurveTo(px + rng() * 80, py + rng() * 80, px, py);
        }
        x.stroke();
      }
    } else if (theme.grain === 'linen') {
      for (let i = 0; i < 800; i++) { x.fillStyle = 'rgba(255,255,255,' + (rng() * 0.035) + ')'; x.fillRect(rng() * S, rng() * S, 1 + rng() * 3, 1 + rng() * 2); }
      x.strokeStyle = 'rgba(0,0,0,.05)';
      for (let i = 0; i < S; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke(); }
    } else {
      for (let i = 0; i < 1000; i++) { x.fillStyle = 'rgba(255,255,255,' + (rng() * .03) + ')'; x.beginPath(); x.arc(rng() * S, rng() * S, .4 + rng() * 1.6, 0, Math.PI * 2); x.fill(); }
    }
    const vg = x.createRadialGradient(S / 2, S / 2, S * .22, S / 2, S / 2, S * .64);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(.7, 'rgba(0,0,0,.10)'); vg.addColorStop(1, 'rgba(0,0,0,.46)');
    x.fillStyle = vg; x.fillRect(0, 0, S, S);
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    G.tableTextureCache.set(tableIndex, tex); return tex;
  }

  function makeEmblemTexture(tableIndex, rank, count, hidden) {
    const key = tableIndex + '|' + rank + '|' + count + '|' + (hidden ? 'h' : 'n');
    if (G.emblemCache.has(key)) return G.emblemCache.get(key);
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'); x.translate(S / 2, S / 2);
    const ringColor = hidden ? '#bfe8ff' : COUNT_COLORS[Math.max(0, Math.min(9, count - 1))];
    const bg = x.createRadialGradient(0, 0, 0, 0, 0, S * .44);
    bg.addColorStop(0, 'rgba(12,8,4,.34)'); bg.addColorStop(.68, 'rgba(12,8,4,.20)'); bg.addColorStop(1, 'rgba(12,8,4,0)');
    x.fillStyle = bg; x.beginPath(); x.arc(0, 0, S * .44, 0, Math.PI * 2); x.fill();
    x.strokeStyle = ringColor; x.globalAlpha = .90; x.lineWidth = 7;
    x.beginPath(); x.arc(0, 0, S * .405, 0, Math.PI * 2); x.stroke();
    x.globalAlpha = .35; x.lineWidth = 2;
    x.beginPath(); x.arc(0, 0, S * .345, 0, Math.PI * 2); x.stroke();
    x.globalAlpha = 1;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      x.fillStyle = ringColor; x.globalAlpha = .55;
      x.beginPath(); x.arc(Math.cos(a) * S * .372, Math.sin(a) * S * .372, 2.4, 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = hidden ? '#eaf7ff' : '#fff8e8';
    x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = 14; x.shadowOffsetY = 4;
    const val = hidden ? '?' : String(count);
    x.font = 'bold ' + (val.length > 1 ? 92 : 108) + 'px Georgia, serif';
    x.fillText(val, 0, -7);
    x.shadowBlur = 0; x.shadowOffsetY = 0;
    if (!hidden) {
      x.font = '700 17px Georgia, serif'; x.fillStyle = 'rgba(255,248,230,.64)';
      x.fillText('В СТОПКЕ · ' + valueLabel(rank), 0, S * .295);
    }
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    G.emblemCache.set(key, tex); return tex;
  }

  function setThemeVars(theme) {
    const root = document.documentElement;
    root.style.setProperty('--bg-top', theme.bgTop);
    root.style.setProperty('--bg-bottom', theme.bgBottom);
    root.style.setProperty('--accent', theme.accent);
    root.style.setProperty('--accent-soft', rgba(theme.accent, 0.17));
    root.style.setProperty('--table', theme.table);
    root.style.setProperty('--table2', theme.table2);
    root.style.setProperty('--well', theme.well);
    root.style.setProperty('--tray', theme.table2);
    root.style.setProperty('--tray-rim', theme.rim);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.bgTop);
  }
  function clearGroup(group) { if (!group) return; while (group.children.length) group.remove(group.children[0]); }

  function applyTheme(theme) {
    G.theme = theme;
    setThemeVars(theme);
    if (!scene) return;
    if (accentLight) { accentLight.color.set(theme.accent); accentLight.intensity = .75; }
    if (hemi) hemi.groundColor.set(theme.bgBottom);
    if (keyLight) { keyLight.color.set(theme.accent); keyLight.intensity = 1.0; }
    if (scene.fog) scene.fog.color.set(theme.bgBottom);
    clearGroup(tableGroup); clearGroup(propsGroup); clearGroup(particlesGroup); clearGroup(coinGroup);
    while (effectsGroup && effectsGroup.children.length) effectsGroup.remove(effectsGroup.children[0]);
    G.bursts.length = 0; G.rings.length = 0; G.coinFlies.length = 0;
    buildTable(theme); buildProps(theme); buildParticles(theme); buildCoins(theme);
  }

  function buildTable(theme) {
    const tex = makeTableTexture(theme, G.table);
    const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: .66, metalness: .10, envMapIntensity: .3 });
    const sideMat = new THREE.MeshStandardMaterial({ color: theme.table, roughness: .8, metalness: .05 });
    const table = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.5, .36, 96, 1), [sideMat, topMat, sideMat]);
    table.position.y = -.42; table.scale.z = .80; tableGroup.add(table);

    // Tray / board plate
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, .26, 7.0),
      new THREE.MeshStandardMaterial({ color: hexToInt(theme.table2), roughness: .58, metalness: .12 })
    );
    tray.position.y = -.10; tableGroup.add(tray);
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(6.25, .14, 6.6),
      new THREE.MeshStandardMaterial({ color: hexToInt(theme.table), roughness: .72, metalness: .05 })
    );
    plate.position.y = .0; tableGroup.add(plate);
    const rimMat = new THREE.MeshStandardMaterial({ color: hexToInt(theme.rim), roughness: .38, metalness: .55, emissive: hexToInt(theme.accent), emissiveIntensity: .05 });
    for (let i = 0; i < 4; i++) {
      const horiz = i < 2;
      const geo = horiz ? new THREE.BoxGeometry(6.7, .18, .16) : new THREE.BoxGeometry(.16, .18, 6.9);
      const rim = new THREE.Mesh(geo, rimMat);
      rim.position.set(horiz ? 0 : (i === 2 ? -3.3 : 3.3), .12, horiz ? (i === 0 ? -3.45 : 3.45) : 0);
      tableGroup.add(rim);
    }
    for (let i = 0; i < 4; i++) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), rimMat);
      stud.position.set(i % 2 ? 3.12 : -3.12, .18, i < 2 ? -3.22 : 3.22);
      tableGroup.add(stud);
    }
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: .5, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = -.6; tableGroup.add(sh);
  }

  function buildProps(theme) {
    const cx = -3.9, cz = -2.4;
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(.14, .17, .38, 18), new THREE.MeshStandardMaterial({ color: '#e9dcc2', roughness: .7 }));
    wax.position.set(cx, .16, cz); propsGroup.add(wax);
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd9a0 }));
    flame.position.set(cx, .48, cz); flame.scale.set(.14, .24, 1); propsGroup.add(flame); G.flame = flame;
    const cl = new THREE.PointLight(0xffb66a, .5, 4.5, 2); cl.position.set(cx, .55, cz); propsGroup.add(cl); G.candleLight = cl;
    const pebX = 3.85, pebZ = -2.35;
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(.48, .52, .06, 22), new THREE.MeshStandardMaterial({ color: hexToInt(theme.well), roughness: .8 }));
    tray.position.set(pebX, .04, pebZ); propsGroup.add(tray);
    for (let i = 0; i < 3; i++) {
      const peb = new THREE.Mesh(new THREE.SphereGeometry(.14 - i * .018, 16, 10), new THREE.MeshStandardMaterial({ color: hexToInt(theme.coins[(i * 2 + 1) % 8]), roughness: .62, metalness: .1 }));
      peb.scale.set(1.3, .6, 1); peb.position.set(pebX + (i - 1) * .19, .10 + i * .02, pebZ + (i % 2 ? .05 : -.04)); propsGroup.add(peb);
    }
  }

  function buildParticles(theme) {
    const N = 140, pos = new Float32Array(N * 3), data = [];
    for (let i = 0; i < N; i++) {
      const d = { x: (Math.random() - .5) * 10.5, y: .3 + Math.random() * 4.2, z: (Math.random() - .5) * 6.5, phase: Math.random() * Math.PI * 2, speed: .3 + Math.random() * .7 };
      data.push(d); pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const additive = ['fireflies', 'stars', 'aurora', 'bubbles'].indexOf(theme.particle) >= 0;
    const mat = new THREE.PointsMaterial({ map: softTex, color: hexToInt(theme.accent), size: .075, transparent: true, opacity: .55, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; particlesGroup.add(pts);
    G.ambient = { points: pts, data: data, type: theme.particle, positions: pos };
  }

  function buildCoins(theme) {
    if (!coinGroup) return;
    clearGroup(coinGroup);
    const bodies = [], emblems = [];
    const hiddenMat = new THREE.MeshPhysicalMaterial({ color: 0xa99f91, metalness: .7, roughness: .3, envMap: envTexture, envMapIntensity: .65, transparent: false, opacity: 1 });
    for (let c = 0; c < 8; c++) {
      const col = vibrantColor(theme.coins[c]);
      const mat = new THREE.MeshPhysicalMaterial({
        color: col, metalness: .62, roughness: .32, envMap: envTexture, envMapIntensity: .72,
        clearcoat: .16, clearcoatRoughness: .30, emissive: col, emissiveIntensity: .018,
        transparent: false, opacity: 1, depthWrite: true
      });
      const body = new THREE.InstancedMesh(coinGeo, mat, MAX_COINS);
      body.instanceMatrix.setUsage(THREE.DynamicDrawUsage); body.frustumCulled = false; body.count = 0; body.visible = false;
      coinGroup.add(body); bodies.push(body);
    }
    const hiddenBody = new THREE.InstancedMesh(coinGeo, hiddenMat, MAX_COINS);
    hiddenBody.instanceMatrix.setUsage(THREE.DynamicDrawUsage); hiddenBody.frustumCulled = false; hiddenBody.count = 0; hiddenBody.visible = false;
    coinGroup.add(hiddenBody); bodies.push(hiddenBody);

    // 6 ranks × 10 possible stack counts; the big face number is the stack size.
    for (let r = 0; r < 6; r++) {
      for (let count = 1; count <= 10; count++) {
        const tex = makeEmblemTexture(G.table, r, count, false);
        const em = new THREE.InstancedMesh(emblemGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, alphaTest: .01, side: THREE.DoubleSide, toneMapped: false }), MAX_COINS);
        em.instanceMatrix.setUsage(THREE.DynamicDrawUsage); em.frustumCulled = false; em.count = 0; em.visible = false;
        coinGroup.add(em); emblems.push(em);
      }
    }
    const hTex = makeEmblemTexture(G.table, 0, 1, true);
    const hEm = new THREE.InstancedMesh(emblemGeo, new THREE.MeshBasicMaterial({ map: hTex, transparent: true, depthWrite: false, alphaTest: .01, side: THREE.DoubleSide, toneMapped: false }), MAX_COINS);
    hEm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); hEm.frustumCulled = false; hEm.count = 0; hEm.visible = false;
    coinGroup.add(hEm); emblems.push(hEm);
    G.instanceSet = { bodies: bodies, emblems: emblems };
  }

  /* ---------- 15-slot layout ---------- */
  function computeSlotPositions() {
    const out = [];
    const sx = 1.16, sz = 2.80;
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        out.push({ x: (col - (COLS - 1) / 2) * sx, z: (row - (ROWS - 1) / 2) * sz, row: row, col: col });
      }
    }
    return out;
  }

  function buildSlots() {
    if (!slotsGroup) return;
    clearGroup(slotsGroup);
    G.slotVisuals = [];
    const theme = G.theme;
    for (let i = 0; i < SLOTS; i++) {
      const p = G.slotPositions[i];
      const group = new THREE.Group(); group.position.set(p.x, 0, p.z);

      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.15), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: .38, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2; shadow.position.y = .075; group.add(shadow);

      const well = new THREE.Mesh(new THREE.CylinderGeometry(.55, .53, .08, 36), new THREE.MeshStandardMaterial({ color: hexToInt(theme.well), roughness: .88, metalness: .06 }));
      well.position.y = .055; group.add(well);

      const floor = new THREE.Mesh(new THREE.CircleGeometry(.49, 36), new THREE.MeshStandardMaterial({ color: hexToInt(theme.bgBottom), roughness: .95 }));
      floor.rotation.x = -Math.PI / 2; floor.position.y = .097; group.add(floor);

      const ringMat = new THREE.MeshStandardMaterial({ color: hexToInt(theme.rim), metalness: .62, roughness: .3, emissive: hexToInt(theme.accent), emissiveIntensity: .08 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.55, .018, 7, 44), ringMat);
      ring.rotation.x = Math.PI / 2; ring.position.y = .101; group.add(ring);

      const glow = new THREE.Mesh(new THREE.RingGeometry(.58, .73, 40), new THREE.MeshBasicMaterial({ color: hexToInt(theme.accent), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      glow.rotation.x = -Math.PI / 2; glow.position.y = .108; group.add(glow);

      const empty = new THREE.Mesh(new THREE.RingGeometry(.11, .19, 32), new THREE.MeshBasicMaterial({ color: hexToInt(theme.accent), transparent: true, opacity: .24, depthWrite: false, blending: THREE.AdditiveBlending }));
      empty.rotation.x = -Math.PI / 2; empty.position.y = .109; group.add(empty);

      const lock = new THREE.Group();
      const lockMat = new THREE.MeshStandardMaterial({ color: 0xd7b46a, metalness: .78, roughness: .26, emissive: 0x7a5a20, emissiveIntensity: .25 });
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(.12, .032, 8, 22, Math.PI), lockMat); shackle.position.y = .57;
      const bodyLock = new THREE.Mesh(new THREE.BoxGeometry(.26, .20, .085), lockMat); bodyLock.position.y = .44;
      lock.add(shackle); lock.add(bodyLock);
      const rentSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: rentTex, transparent: true, depthWrite: false, opacity: .95 }));
      rentSprite.position.set(0, .74, 0); rentSprite.scale.set(.64, .32, 1); lock.add(rentSprite);
      group.add(lock);

      const frost = new THREE.Sprite(new THREE.SpriteMaterial({ map: frostTex, transparent: true, depthWrite: false, opacity: 0, color: 0xbfeaff, blending: THREE.AdditiveBlending }));
      frost.position.set(0, .6, 0); frost.scale.set(.28, .28, 1); group.add(frost);

      // Opaque top crown, its metal hue is driven by stack count (1..10).
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(.372, .019, 7, 40),
        new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .72, roughness: .24, emissive: 0xffffff, emissiveIntensity: .28 })
      );
      crown.rotation.x = Math.PI / 2; crown.visible = false; group.add(crown);

      slotsGroup.add(group);
      G.slotVisuals.push({ group: group, shadow: shadow, well: well, floor: floor, ring: ring, glow: glow, empty: empty, lock: lock, frost: frost, crown: crown, baseRim: theme.rim, baseAccent: theme.accent });
    }
  }

  function refreshSlotVisuals() {
    if (!G.state) return;
    for (let i = 0; i < G.slotVisuals.length; i++) {
      const v = G.slotVisuals[i], slot = G.state.slots[i];
      if (!v || !slot) continue;
      const fx = !!G.unlockFx[i];
      v.lock.visible = slot.locked || fx;
      v.empty.visible = !slot.locked && slot.coins.length === 0;
      let frozen = false;
      if (!slot.locked) for (const coin of slot.coins) if (coin.frozen > 0) { frozen = true; break; }
      v.frost.visible = frozen;
      v.crown.visible = !slot.locked && slot.coins.length > 0;
    }
  }

  function fitCamera(immediate) {
    if (!camera) return;
    const width = 6.9, depth = 7.4;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const tanV = Math.tan(vFov / 2), tanH = tanV * Math.max(.3, camera.aspect);
    const distW = width / (2 * tanH), distD = depth / (2 * tanV);
    const dist = Math.max(8, distW * 1.04, distD * .9) / clamp(G.zoom, .78, 1.32);
    G.cameraTarget.set(0, dist * .86, dist * .50);
    if (immediate || !G.camReady) { camera.position.copy(G.cameraTarget); G.camReady = true; }
  }

  function coinStackPos(slotIndex, stackIndex, lift) {
    const p = G.slotPositions[slotIndex] || { x: 0, z: 0 };
    return new THREE.Vector3(p.x, BASE_Y + stackIndex * COIN_H + (lift || 0), p.z);
  }

  function updateCoinInstances(time) {
    if (!G.instanceSet || !G.state) return;
    const bodyCounts = new Array(9).fill(0);
    const embCounts = new Array(61).fill(0);
    const selected = G.selected, selSlot = selected >= 0 ? G.state.slots[selected] : null;
    let selStart = 0;
    if (selSlot) { const run = Logic.topRun(selSlot.coins); selStart = selSlot.coins.length - (run.count || 0); }
    const merge = G.mergeState;
    for (let s = 0; s < G.state.slots.length; s++) {
      const slot = G.state.slots[s];
      if (slot.locked) continue;
      for (let j = 0; j < slot.coins.length; j++) {
        const coin = slot.coins[j];
        let x = G.slotPositions[s].x, z = G.slotPositions[s].z, y = BASE_Y + j * COIN_H;
        let sx = 1, sy = 1, sz = 1, yaw = (coin.id * .6180339887) % (Math.PI * 2);
        if (s === selected && j >= selStart) y += G.lift * .22;
        const f = G.flightMap.get(coin.id);
        if (f) {
          const p = clamp((time - f.start) / f.dur, 0, 1);
          if (p <= 0) { x = f.from.x; y = f.from.y; z = f.from.z; }
          else if (p >= 1) { x = f.to.x; y = f.to.y; z = f.to.z; }
          else {
            const e = easeOut(p);
            x = lerp(f.from.x, f.to.x, e); z = lerp(f.from.z, f.to.z, e);
            y = lerp(f.from.y, f.to.y, e) + Math.sin(Math.PI * p) * f.arc;
            const sq = Math.sin(Math.PI * p); sx = 1 + .10 * sq; sz = 1 + .10 * sq; sy = 1 - .10 * sq;
            yaw += p * Math.PI * 1.2;
          }
        }
        if (merge && merge.slot === s) {
          const q = clamp(merge.t / .34, 0, 1), sc = 1 - q * .62;
          sx *= sc; sy *= sc; sz *= sc; y += q * .3; yaw += q * Math.PI * 2.2;
        }
        if (G.shuffleFx) {
          const q = clamp(G.shuffleFx.t / .62, 0, 1), sc = Math.abs(Math.cos(Math.PI * q));
          sx *= sc; sy *= sc; sz *= sc; y += Math.sin(Math.PI * q) * .45; yaw += q * Math.PI * 2.4;
        }
        const hidden = !!coin.hidden;
        const bb = hidden ? 8 : coin.c;
        const bi = bodyCounts[bb]++;
        if (bi < MAX_COINS) {
          dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz);
          qYaw.setFromAxisAngle(vTmp.set(0, 1, 0), yaw); dummy.quaternion.copy(qYaw); dummy.updateMatrix();
          G.instanceSet.bodies[bb].setMatrixAt(bi, dummy.matrix);
        }
        const eb = hidden ? 60 : (coin.r * 10 + Math.min(10, slot.coins.length) - 1);
        const ei = embCounts[eb]++;
        if (ei < MAX_COINS) {
          dummy.position.set(x, y + .112 * sy, z); dummy.scale.set(.96 * sx, .96 * sz, .96 * sy);
          // Keep the face number upright from the camera instead of rotating with the coin.
          dummy.quaternion.copy(qFlat); dummy.updateMatrix();
          G.instanceSet.emblems[eb].setMatrixAt(ei, dummy.matrix);
        }
      }
    }
    for (let b = 0; b < 9; b++) {
      const m = G.instanceSet.bodies[b]; m.count = bodyCounts[b]; m.visible = bodyCounts[b] > 0; m.instanceMatrix.needsUpdate = true;
    }
    for (let e = 0; e < 61; e++) {
      const m = G.instanceSet.emblems[e]; m.count = embCounts[e]; m.visible = embCounts[e] > 0; m.instanceMatrix.needsUpdate = true;
    }
  }

  /* ---------- ambient / effects / slot animation ---------- */
  function updateAmbient(t, dt) {
    if (!G.ambient) return;
    if (G.sleepMode) dt *= 0.55;
    const a = G.ambient, pos = a.positions, type = a.type;
    for (let i = 0; i < a.data.length; i++) {
      const d = a.data[i];
      if (type === 'petals' || type === 'leaves') {
        d.y -= dt * (type === 'leaves' ? .16 : .22);
        d.x += Math.sin(t * .65 + d.phase) * dt * .2;
        if (d.y < .2) { d.y = 4.6; d.x = (Math.random() - .5) * 10.5; }
      } else if (type === 'snow') {
        d.y -= dt * .26; d.x += Math.sin(t * .4 + d.phase) * dt * .16;
        if (d.y < .15) { d.y = 4.7; d.x = (Math.random() - .5) * 10.5; }
      } else if (type === 'bubbles' || type === 'steam') {
        d.y += dt * .16; d.x += Math.sin(t * .5 + d.phase) * dt * .1;
        if (d.y > 5.0) { d.y = .2; d.x = (Math.random() - .5) * 10.5; }
      } else if (type === 'fireflies') {
        d.x += Math.sin(t * .33 + d.phase) * dt * .25;
        d.y += Math.cos(t * .27 + d.phase * 1.7) * dt * .2;
      } else if (type === 'stars') {
        d.x += Math.sin(t * .12 + d.phase) * dt * .03;
        d.y += Math.cos(t * .10 + d.phase) * dt * .02;
      } else if (type === 'aurora') {
        d.x += Math.sin(t * .22 + d.phase) * dt * .28;
        d.y += Math.cos(t * .18 + d.phase) * dt * .09;
      } else {
        d.y += Math.sin(t * .3 + d.phase) * dt * .05;
        d.x += Math.sin(t * .17 + d.phase) * dt * .035;
      }
      d.x = clamp(d.x, -5.4, 5.4); d.z = clamp(d.z, -3.6, 3.6); d.y = clamp(d.y, .12, 5.1);
      pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z;
    }
    a.points.geometry.attributes.position.needsUpdate = true;
    if (type === 'stars' || type === 'fireflies') a.points.material.opacity = .42 + Math.sin(t * 1.4) * .12;
  }

  function spawnBurst(x, y, z, colors, count, spread, life) {
    const n = count || 40, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = x + (Math.random() - .5) * .2;
      pos[i * 3 + 1] = y + (Math.random() - .5) * .2;
      pos[i * 3 + 2] = z + (Math.random() - .5) * .2;
      const a = Math.random() * Math.PI * 2, sp = (.4 + Math.random() * 1.5) * (spread || 1);
      vel.push(new THREE.Vector3(Math.cos(a) * sp, .8 + Math.random() * 1.8, Math.sin(a) * sp));
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: softTex, color: hexToInt(colors[Math.floor(Math.random() * colors.length)]), size: .08, transparent: true, opacity: .95, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; effectsGroup.add(pts);
    G.bursts.push({ points: pts, vel: vel, age: 0, life: life || 1.0, grav: 2.0 });
  }
  function spawnRingWave(x, z, color) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(.2, .28, 40), new THREE.MeshBasicMaterial({ color: hexToInt(color || '#ffd28a'), transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, .12, z); effectsGroup.add(mesh);
    G.rings.push({ mesh: mesh, age: 0, life: .58 });
  }
  function spawnCoinFly(slotIndex, rank, color, delay) {
    const p = G.slotPositions[slotIndex];
    const tex = makeEmblemTexture(G.table, Math.min(MAX_RANK, rank), 3, false);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: .95 }));
    sp.position.set(p.x, BASE_Y + .7, p.z);
    sp.scale.set(.38, .38, 1);
    effectsGroup.add(sp);
    G.coinFlies.push({ sprite: sp, age: 0, delay: delay || 0, life: .95, startX: p.x, startZ: p.z });
  }

  function updateEffects(dt) {
    for (let i = G.coinFlies.length - 1; i >= 0; i--) {
      const f = G.coinFlies[i]; f.age += dt;
      const t = clamp((f.age - f.delay) / f.life, 0, 1);
      f.sprite.position.x = lerp(f.startX, 0, t * .6);
      f.sprite.position.z = lerp(f.startZ, 0, t * .6);
      f.sprite.position.y = BASE_Y + .7 + t * 2.3;
      const sc = .38 * (1 - t * .35);
      f.sprite.scale.set(sc, sc, 1);
      f.sprite.material.opacity = .95 * (1 - t * t);
      if (t >= 1) {
        effectsGroup.remove(f.sprite); f.sprite.material.dispose(); G.coinFlies.splice(i, 1);
      }
    }
    for (let i = G.bursts.length - 1; i >= 0; i--) {
      const b = G.bursts[i]; b.age += dt;
      const p = b.points.geometry.attributes.position;
      for (let k = 0; k < b.vel.length; k++) {
        const v = b.vel[k]; p.array[k * 3] += v.x * dt; p.array[k * 3 + 1] += v.y * dt; p.array[k * 3 + 2] += v.z * dt; v.y -= b.grav * dt;
      }
      p.needsUpdate = true; b.points.material.opacity = Math.max(0, 1 - b.age / b.life);
      if (b.age >= b.life) { effectsGroup.remove(b.points); b.points.geometry.dispose(); b.points.material.dispose(); G.bursts.splice(i, 1); }
    }
    for (let i = G.rings.length - 1; i >= 0; i--) {
      const r = G.rings[i]; r.age += dt; const q = r.age / r.life;
      r.mesh.scale.setScalar(1 + q * 7.5); r.mesh.material.opacity = Math.max(0, .7 * (1 - q));
      if (r.age >= r.life) { effectsGroup.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose(); G.rings.splice(i, 1); }
    }
  }

  function updateSlotAnimations(t, dt) {
    if (!G.state) return;
    for (let i = 0; i < G.slotVisuals.length; i++) {
      const v = G.slotVisuals[i], slot = G.state.slots[i];
      if (!v || !slot) continue;
      let col = hexToInt(v.baseRim), glow = 0;
      if (slot.locked) col = 0x6f6254;
      else if (G.hammerMode && G.hoverSlot === i) { col = 0xff9a8a; glow = .28; }
      else if (G.selected === i) { col = hexToInt(v.baseAccent); glow = .23 + Math.sin(t * 5.2) * .05; }
      else if (G.selected >= 0 && G.hoverSlot === i) {
        const valid = Logic.canMove(G.state, G.selected, i).ok;
        col = valid ? 0x9fe6b3 : 0xff9a8a; glow = valid ? .22 : .16;
      }
      if (G.invalidFx && G.invalidFx.slot === i) { col = 0xff9a8a; glow = .28 * Math.max(0, 1 - G.invalidFx.age / .38); }
      if (!slot.locked && slot.coins.some(function (c) { return c.frozen > 0; }) && G.selected !== i && G.hammerMode !== true) {
        col = 0x9ad8ff; glow = Math.max(glow, .13);
      }
      const count = slot.coins.length;
      if (!slot.locked && count > 0) {
        v.crown.visible = true;
        const cc = new THREE.Color(COUNT_COLORS[Math.min(9, count - 1)]);
        const h = count * COIN_H;
        v.crown.material.color.lerp(cc, Math.min(1, dt * 10));
        v.crown.material.emissive.lerp(cc, Math.min(1, dt * 10));
        v.crown.position.y = BASE_Y + h - .006;
        const pulse = .5 + .5 * Math.sin(t * (G.sleepMode ? 1.4 : 2.6) + i);
        v.crown.scale.setScalar(count === 10 ? 1.03 + pulse * .025 : 1);
        if (G.selected !== i && G.hoverSlot !== i && !slot.coins.some(function (c) { return c.frozen > 0; })) {
          col = hexToInt(COUNT_COLORS[Math.min(9, count - 1)]);
          glow = Math.max(glow, .055);
        }
      } else {
        v.crown.visible = false;
      }
      v.ring.material.color.lerp(new THREE.Color(col), Math.min(1, dt * 12));
      v.ring.material.emissiveIntensity = slot.locked ? .02 : .08 + glow * .5;
      v.glow.material.opacity += (glow - v.glow.material.opacity) * Math.min(1, dt * 14);
      v.glow.rotation.z += dt * .4;
      v.glow.scale.setScalar(1 + Math.sin(t * 3 + i) * .03);
      if (v.empty.visible) { v.empty.material.opacity = .18 + .10 * (.5 + .5 * Math.sin(t * 2.1 + i)); v.empty.rotation.z += dt * .5; }
      if (v.lock.visible) { v.lock.rotation.y = Math.sin(t * 1.1 + i) * .1; v.lock.position.y = Math.sin(t * 1.5 + i) * .012; }
      if (v.frost.visible) { v.frost.position.y = BASE_Y + slot.coins.length * COIN_H + .26; v.frost.material.opacity = .55 + .15 * Math.sin(t * 2.2 + i); }
      if (G.unlockFx[i]) {
        const fx = G.unlockFx[i]; fx.age += dt; const q = clamp(fx.age / .6, 0, 1);
        v.lock.visible = true; v.lock.scale.setScalar(1 - q); v.lock.position.y = q * .4;
        if (q >= 1) { v.lock.visible = false; v.lock.scale.setScalar(1); v.lock.position.y = 0; delete G.unlockFx[i]; }
      }
    }
    if (G.invalidFx) { G.invalidFx.age += dt; if (G.invalidFx.age > .4) G.invalidFx = null; }
  }

  /* ---------- game flow ---------- */
  function newBoosters() {
    return {
      undo: { charges: 2, energy: 0 },
      shuffle: { charges: 2, energy: 0 },
      hammer: { charges: 2, energy: 0 }
    };
  }

  function startLevel(table, levelNumber) {
    if (!Logic.tableUnlocked(progress, table)) { showToast('Этот стол ещё закрыт'); return; }
    if (levelNumber < 1 || levelNumber > 50) return;
    closeAllOverlays();
    G.table = table;
    G.level = Logic.generateLevel(table, levelNumber);
    G.state = Logic.createState(G.level);
    G.theme = THEMES[table];
    G.boosters = newBoosters();
    G.history = [];
    G.selected = -1; G.hoverSlot = -1; G.lift = 0; G.hammerMode = false;
    G.pointers.clear(); G.pinching = false; G.pinch = null;
    G.moveAnim = null; G.flightMap.clear(); G.mergeState = null; G.shuffleFx = null;
    G.pendingComplete = null; G.finished = false; G.busy = false;
    G.actionId++;
    G.sessionActive = true; G.isDemo = false; G.moves = 0; G.startedAt = performance.now();
    G.unlockFx = {}; G.invalidFx = null; G.deadlockShown = false; G.lastHudScore = 0;
    progress.currentTable = table;
    progress.lastPlayed = { table: table, level: levelNumber };
    persistLater();
    G.slotPositions = computeSlotPositions();
    applyTheme(G.theme);
    buildSlots();
    fitCamera(true);
    refreshSlotVisuals();
    updateHud();
    updateBoostersUI();
    showScreen('game');
    audio.setTheme(table);
    audio.select();
    if (levelNumber === 1 && table === 0) {
      setTimeout(function () { showToast('Соберите 10 одинаковых монет в одном слоте'); }, 900);
    }
  }

  function startDemo() {
    G.isDemo = true; G.sessionActive = false; G.finished = false; G.busy = false;
    G.hammerMode = false; G.selected = -1; G.mergeState = null; G.moveAnim = null; G.shuffleFx = null;
    G.flightMap.clear(); G.actionId++;
    const table = Math.max(0, Math.min(progress.currentTable, Logic.highestUnlockedTable(progress)));
    G.table = table;
    G.level = Logic.generateLevel(table, 17);
    G.state = Logic.createState(G.level);
    G.theme = THEMES[table];
    G.slotPositions = computeSlotPositions();
    applyTheme(G.theme);
    buildSlots();
    fitCamera(true);
    refreshSlotVisuals();
    updateHud();
    audio.setTheme(table);
  }

  function showScreen(name) {
    if (name === 'game' && !G.level) {
      const t = nextTarget();
      startLevel(t.table, t.level);
      return;
    }
    G.screen = name;
    document.body.classList.remove('mode-menu', 'mode-game', 'mode-tables', 'mode-levels', 'mode-settings');
    document.body.classList.add('mode-' + name);
    $$('.screen').forEach(function (s) { s.classList.remove('active'); });
    if (name === 'menu') {
      $('#screen-menu').classList.add('active');
      if (!G.level && !G.state) startDemo();
      updateMenu();
    } else if (name === 'tables') {
      $('#screen-tables').classList.add('active'); renderTables();
    } else if (name === 'levels') {
      $('#screen-levels').classList.add('active'); renderLevels(G.levelTable || G.table);
    } else if (name === 'settings') {
      $('#screen-settings').classList.add('active'); renderSettings();
    } else if (name === 'game') {
      if (G.state) { updateHud(); updateBoostersUI(); }
    }
    syncSpacing();
    requestAnimationFrame(function () { syncSpacing(); resizeStage(); });
    setTimeout(function () { syncSpacing(); resizeStage(); }, 60);
    setTimeout(function () { syncSpacing(); resizeStage(); }, 380);
  }

  function remainingEmpties() { return G.state ? Logic.emptySlots(G.state).length : 0; }

  function updateHud() {
    if (!G.level || !G.state) return;
    el.hudTable.textContent = G.theme.name;
    el.hudLevel.textContent = String(G.level.level);
    if (G.state.score > G.lastHudScore) {
      el.hudProgress.classList.remove('pulse');
      el.hudScore.classList.remove('pop');
      void el.hudProgress.offsetWidth;
      el.hudProgress.classList.add('pulse');
      el.hudScore.classList.add('pop');
    }
    G.lastHudScore = G.state.score;
    el.hudScore.textContent = G.state.score + ' / ' + G.level.goal;
    el.hudProgress.style.width = Math.min(100, 100 * G.state.score / Math.max(1, G.level.goal)) + '%';
    el.hudCoins.textContent = String((progress.totalCoins || 0) + G.state.score);
    const empties = remainingEmpties();
    const anyLocked = G.state.slots.some(function (s) { return s.locked; });
    el.tagMystery.classList.toggle('hidden', !(G.level.hiddenCount > 0));
    el.tagFrozen.classList.toggle('hidden', !(G.level.frozenCount > 0));
    el.tagRent.classList.toggle('hidden', !anyLocked);
    const dealTag = $('#tag-deal');
    if (dealTag) dealTag.textContent = 'Раздача · ' + empties;
    el.dealHint.textContent = empties > 1 ? 'свободно: ' + empties : 'нужен буфер';
    el.dealBtn.disabled = G.busy || G.screen !== 'game' || empties <= 1;
    updateBoostersUI();
  }

  function updateBoostersUI() {
    if (!G.boosters) return;
    const defs = [
      ['undo', el.chargesUndo, el.energyUndo, el.boosterUndo],
      ['shuffle', el.chargesShuffle, el.energyShuffle, el.boosterShuffle],
      ['hammer', el.chargesHammer, el.energyHammer, el.boosterHammer]
    ];
    for (const d of defs) {
      const b = G.boosters[d[0]];
      d[1].textContent = String(b.charges);
      const pips = d[2].children;
      for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('on', i < b.energy);
      let disabled = G.busy || b.charges <= 0 || G.screen !== 'game';
      if (d[0] === 'undo') disabled = disabled || G.history.length === 0;
      d[3].disabled = disabled;
      d[3].classList.toggle('mode-on', d[0] === 'hammer' && G.hammerMode);
    }
    el.dealBtn.disabled = G.busy || G.screen !== 'game' || remainingEmpties() <= 1;
  }

  function snapshot() { return Logic.cloneState(G.state); }
  function pushHistory(snap) {
    G.history.push(snap || snapshot());
    if (G.history.length > 35) G.history.shift();
  }

  function selectSlot(i) {
    if (G.screen !== 'game' || G.busy || !G.state) return;
    if (G.hammerMode) { useHammerOn(i); return; }
    if (i < 0 || i >= G.state.slots.length) return;
    const slot = G.state.slots[i];
    if (slot.locked) { showToast('RENT: откроется за ' + (slot.unlockAt - G.state.score) + ' очков'); return; }
    if (slot.coins.length) {
      const top = slot.coins[slot.coins.length - 1];
      if (top.frozen > 0) { showToast('Монета скована льдом — сначала сделайте слияние'); audio.invalid(); haptic(6); return; }
    }
    if (!slot.coins.length) {
      if (G.selected >= 0) { attemptMove(G.selected, i); return; }
      audio.invalid(); return;
    }
    if (G.selected === i) { G.selected = -1; updateBoostersUI(); return; }
    if (G.selected >= 0) { attemptMove(G.selected, i); return; }
    G.selected = i;
    audio.select(); haptic(10);
    updateBoostersUI();
  }

  function invalidFeedback(slot) { G.invalidFx = { slot: slot, age: 0 }; }

  function moveError(reason) {
    if (reason === 'overflow') return 'В стопке уже 10 монет';
    if (reason === 'mismatch') return 'Нужны монеты того же цвета и номинала';
    if (reason === 'locked') return 'Слот ещё закрыт';
    if (reason === 'frozen') return 'Монета скована льдом';
    return 'Так перенести нельзя';
  }

  function attemptMove(from, to) {
    if (G.screen !== 'game' || G.busy || !G.state) return false;
    if (from === to) { G.selected = -1; updateBoostersUI(); return false; }
    const check = Logic.canMove(G.state, from, to);
    if (!check.ok) {
      audio.invalid(); haptic(6); invalidFeedback(to >= 0 ? to : from);
      showToast(moveError(check.reason));
      return false;
    }
    const snap = snapshot();
    const a = G.state.slots[from], b = G.state.slots[to];
    const run = check.run;
    const sourceLen = a.coins.length, targetLen = b.coins.length;
    const moving = a.coins.splice(sourceLen - run.count, run.count);
    const now = nowSec();
    const flights = [];
    for (let k = 0; k < moving.length; k++) {
      const sourceIdx = sourceLen - run.count + k;
      const targetIdx = targetLen + k;
      const start = coinStackPos(from, sourceIdx, G.selected === from ? G.lift * .14 : 0);
      const end = coinStackPos(to, targetIdx, 0);
      const f = {
        coin: moving[k], from: start, to: end,
        start: now + .02 + .02 * (run.count - 1 - k),
        dur: .25 + run.count * .012,
        arc: .5 + Math.min(.3, start.distanceTo(end) * .05)
      };
      flights.push(f);
      G.flightMap.set(moving[k].id, f);
      b.coins.push(moving[k]);
    }
    pushHistory(snap);
    G.state.moves++;
    G.moves++;
    G.selected = -1; G.hoverSlot = -1; G.lift = 0;
    G.busy = true;
    G.moveAnim = { to: to, flights: flights, done: false };
    G.mergeState = null;
    updateBoostersUI();
    audio.select();
    return true;
  }

  function updateFlights(time) {
    if (!G.moveAnim) return;
    let all = true;
    for (const f of G.moveAnim.flights) if (time < f.start + f.dur) all = false;
    if (all && !G.moveAnim.done) {
      G.moveAnim.done = true;
      const to = G.moveAnim.to;
      G.moveAnim = null; G.flightMap.clear();
      finishMove(to);
    }
  }

  function finishMove(to) {
    const slot = G.state.slots[to];
    Logic.revealTops(G.state);
    refreshSlotVisuals();
    updateHud();
    if (slot.coins.length === CAP && Logic.isUniform(slot.coins)) {
      startMerge(to);
      return;
    }
    G.busy = false;
    audio.place(); haptic(8);
    updateBoostersUI();
    checkDeadlock();
  }

  function startMerge(slotIndex) {
    const slot = G.state.slots[slotIndex];
    const rank = slot.coins[0].r, color = slot.coins[0].c;
    G.mergeState = { slot: slotIndex, t: 0, cleared: false, rank: rank, color: color, points: Logic.pointsForRank(rank) };
    const p = G.slotPositions[slotIndex];
    spawnBurst(p.x, .45, p.z, [G.theme.accent, G.theme.coins[color], '#fff6dc'], 56, 1.9, 1.1);
    spawnRingWave(p.x, p.z, G.theme.accent);
    audio.merge(G.state.merges);
    haptic(25);
    G.busy = true;
    updateBoostersUI();
  }

  function updateMerge(dt) {
    const m = G.mergeState;
    if (!m) return;
    m.t += dt;
    if (!m.cleared && m.t >= .33) {
      const slot = G.state.slots[m.slot];
      slot.coins.length = 0;
      G.state.score += m.points;
      G.state.merges++;
      for (const s of G.state.slots) for (const coin of s.coins) if (coin.frozen > 0) coin.frozen--;
      const unlocked = Logic.unlockReady(G.state, G.level);
      unlocked.forEach(function (s) { G.unlockFx[s] = { age: 0 }; if (G.slotVisuals[s]) G.slotVisuals[s].lock.visible = true; });
      if (unlocked.length) { audio.unlock(); haptic(18); showToast('RENT-слот открыт'); }
      Logic.revealTops(G.state);
      refreshSlotVisuals();
      updateHud();
      m.cleared = true;
      const p = G.slotPositions[m.slot];
      spawnBurst(p.x, .7, p.z, [G.theme.accent, '#fff4dc'], 24, .9, .8);
      for (let k = 0; k < 3; k++) spawnCoinFly(m.slot, m.rank + 1, m.color, k * .06);
      if (G.state.score >= G.level.goal) scheduleComplete();
    }
    if (m.t >= .62) {
      G.mergeState = null;
      G.busy = false;
      updateBoostersUI();
      if (G.state.score >= G.level.goal) scheduleComplete(); else checkDeadlock();
    }
  }

  function updateShuffle(dt) {
    const fx = G.shuffleFx;
    if (!fx) return;
    fx.t += dt;
    if (fx.t >= .30 && !fx.swapped) {
      Logic.shuffleStacks(G.state, Math.random);
      fx.swapped = true;
      refreshSlotVisuals(); updateHud();
    }
    if (fx.t >= .62) { G.shuffleFx = null; G.busy = false; updateBoostersUI(); audio.place(); checkDeadlock(); }
  }

  function rewardBoosters() {
    if (!G.boosters) return;
    for (const k of ['undo', 'shuffle', 'hammer']) {
      const b = G.boosters[k];
      if (b.charges >= 3) { b.energy = 0; continue; }
      b.energy++;
      if (b.energy >= 3) { b.energy = 0; b.charges = Math.min(3, b.charges + 1); }
    }
    updateBoostersUI();
  }

  function useDeal() {
    if (!G.state || G.busy || G.screen !== 'game') return;
    const snap = snapshot();
    const res = Logic.deal(G.level, G.state);
    if (!res.ok) {
      showToast(res.reason === 'need-empty' ? 'Нужен свободный буфер для раздачи' : 'Раздача недоступна');
      audio.invalid();
      return;
    }
    pushHistory(snap);
    for (const s of res.filled) {
      const p = G.slotPositions[s];
      spawnBurst(p.x, .5, p.z, [G.theme.accent, G.theme.coins[3], '#ffe8a8'], 18, .8, .7);
    }
    audio.deal(); haptic(12);
    refreshSlotVisuals(); updateHud();
    showToast('Раздано ' + res.added + ' монет');
  }

  function useHammerOn(slotIndex) {
    if (!G.hammerMode || !G.state || G.busy) return;
    if (!G.boosters || G.boosters.hammer.charges <= 0) { G.hammerMode = false; updateBoostersUI(); return; }
    const slot = G.state.slots[slotIndex];
    if (!slot || slot.locked || !slot.coins.length) { showToast('Выберите стопку с монетами'); return; }
    const snap = snapshot();
    const res = Logic.removeTopRun(G.state, slotIndex);
    if (!res.ok) return;
    pushHistory(snap);
    G.boosters.hammer.charges--;
    G.hammerMode = false;
    G.busy = true;
    const p = G.slotPositions[slotIndex];
    spawnBurst(p.x, .6, p.z, [G.theme.accent, '#fff0c0'], 34, 1.2, .9);
    audio.booster(); haptic(14);
    refreshSlotVisuals(); updateHud();
    setTimeout(function () { G.busy = false; updateBoostersUI(); checkDeadlock(); }, 300);
  }

  function checkDeadlock() {
    if (!G.state || G.finished || G.screen !== 'game' || G.mergeState || G.moveAnim) return;
    if (Logic.isDeadlock(G.state)) openFail();
  }

  function openFail() {
    const charges = G.boosters ? G.boosters.shuffle.charges : 0;
    el.failShuffle.disabled = charges <= 0;
    openOverlay('overlay-fail');
    audio.invalid(); haptic(15);
  }

  function scheduleComplete() {
    if (G.finished || G.pendingComplete) return;
    G.pendingComplete = setTimeout(function () {
      G.pendingComplete = null;
      if (!G.finished) onLevelComplete();
    }, 620);
  }

  function onLevelComplete() {
    if (G.finished || !G.level) return;
    G.finished = true;
    G.busy = true;
    G.sessionActive = false;
    G.selected = -1;
    const totalTime = performance.now() - G.startedAt;
    Logic.completeLevel(progress, G.table, G.level.level, G.state.score);
    progress.totalMerges = (progress.totalMerges || 0) + G.state.merges;
    progress.totalCoins = (progress.totalCoins || 0) + G.state.score;
    progress.lastPlayed = { table: G.table, level: G.level.level };
    if (G.level.level === 50 && G.table + 1 < 30) progress.currentTable = G.table + 1;
    persistNow();
    updateMenu();
    const zen = G.level.level === 50;
    el.completeEyebrow.textContent = zen ? 'Дзен-уровень' : 'Уровень пройден';
    el.completeTitle.textContent = zen ? 'Стол пройден' : PHRASES[(G.level.level + G.table) % PHRASES.length];
    if (zen && G.table + 1 < 30) el.completeSub.textContent = 'Открыт новый стол: ' + THEMES[G.table + 1].name;
    else if (zen) el.completeSub.textContent = 'Все 30 столов пройдены. Спасибо, что были здесь.';
    else el.completeSub.textContent = 'Шкала заполнена. Можно выдохнуть.';
    el.completeMerges.textContent = String(G.state.merges);
    el.completeMoves.textContent = String(G.state.moves);
    el.completeCoins.textContent = String(G.state.score);
    openOverlay('overlay-complete');
    audio.win(); haptic(35);
    const p = G.slotPositions[Math.floor(G.slotPositions.length / 2)];
    spawnBurst(p.x, 1.2, p.z, [G.theme.accent, '#fff3d0', G.theme.coins[2], G.theme.coins[3]], 80, 2.5, 1.8);
    spawnRingWave(p.x, p.z, G.theme.accent);
    updateBoostersUI();
  }

  function useBooster(name) {
    if (!G.boosters || G.busy || G.screen !== 'game') return;
    const b = G.boosters[name];
    if (!b || b.charges <= 0) { showToast('Бустер перезаряжается слияниями'); return; }
    if (name === 'undo') {
      if (!G.history.length) { showToast('Пока нечего отменять'); return; }
      b.charges--;
      const snap = G.history.pop();
      G.state = snap;
      G.selected = -1; G.hoverSlot = -1; G.lift = 0; G.hammerMode = false;
      G.mergeState = null; G.moveAnim = null; G.shuffleFx = null; G.flightMap.clear();
      G.finished = false; G.busy = false;
      if (G.pendingComplete) { clearTimeout(G.pendingComplete); G.pendingComplete = null; }
      G.actionId++;
      G.slotPositions = computeSlotPositions();
      buildSlots(); fitCamera(false); refreshSlotVisuals(); updateHud();
      audio.booster(); haptic(10);
      showToast('Ход отменён');
      return;
    }
    if (name === 'shuffle') {
      b.charges--;
      G.busy = true; G.selected = -1; G.hoverSlot = -1; G.hammerMode = false;
      G.actionId++;
      G.shuffleFx = { t: 0, swapped: false };
      updateBoostersUI();
      audio.booster(); haptic(10);
      const p = G.slotPositions[Math.floor(G.slotPositions.length / 2)];
      spawnRingWave(p.x, p.z, G.theme.accent);
      spawnBurst(p.x, .7, p.z, [G.theme.accent, '#fff3d0'], 30, 1.2, .8);
      showToast('Стопки мягко перетасованы');
      return;
    }
    if (name === 'hammer') {
      if (G.hammerMode) { G.hammerMode = false; showToast('Молот убран'); updateBoostersUI(); return; }
      G.hammerMode = true;
      G.selected = -1;
      showToast('Молот: выберите стопку');
      audio.booster(); haptic(8);
      updateBoostersUI();
      return;
    }
  }

  /* ---------- UI rendering ---------- */
  function nextTarget() {
    let table = Math.max(0, Math.min(29, progress.currentTable));
    let done = progress.tables[table].done;
    if (done >= 50 && table < 29 && Logic.tableUnlocked(progress, table + 1)) { table++; done = 0; }
    return { table: table, level: Math.min(50, done + 1) };
  }

  function updateMenu() {
    const target = nextTarget();
    const table = G.sessionActive && G.level ? G.table : target.table;
    const level = G.sessionActive && G.level ? G.level.level : target.level;
    el.menuTableName.textContent = THEMES[table].name;
    el.menuLevelName.textContent = 'Стол ' + (table + 1) + ' · Уровень ' + level;
    el.menuCoins.textContent = String(progress.totalCoins || 0);
    el.btnContinue.textContent = G.sessionActive && G.level ? 'Продолжить · Уровень ' + level : 'Продолжить';
  }

  function renderTables() {
    if (!el.tableGrid) return;
    let html = '';
    for (let i = 0; i < 30; i++) {
      const unlocked = Logic.tableUnlocked(progress, i), done = progress.tables[i].done, current = i === progress.currentTable;
      html += '<button class="table-card' + (unlocked ? '' : ' locked') + (current ? ' current' : '') + '" data-table="' + i + '"' + (unlocked ? '' : ' aria-disabled="true"') + '>' +
        '<div class="tc-top"><span class="tc-index">СТОЛ ' + String(i + 1).padStart(2, '0') + '</span><span class="tc-lock">' + (unlocked ? (done >= 50 ? '✓' : '') : '▣') + '</span></div>' +
        '<div class="tc-name">' + THEMES[i].name + '</div>' +
        '<div class="tc-bar"><i style="width:' + (done / 50 * 100) + '%"></i></div>' +
        '<div class="tc-progress">' + done + ' / 50</div><span class="tc-dot"></span></button>';
    }
    el.tableGrid.innerHTML = html;
    $$('#table-grid .table-card').forEach(function (card) {
      card.addEventListener('click', function () {
        const t = parseInt(card.getAttribute('data-table'), 10);
        if (!Logic.tableUnlocked(progress, t)) { showToast('Сначала пройдите 50 уровней предыдущего стола'); audio.invalid(); return; }
        progress.currentTable = t; persistLater(); openLevels(t);
      });
    });
  }

  function openLevels(table) {
    if (!Logic.tableUnlocked(progress, table)) { showToast('Стол ещё закрыт'); return; }
    G.levelTable = table; progress.currentTable = table; persistLater();
    renderLevels(table); showScreen('levels');
  }

  function renderLevels(table) {
    table = table || 0;
    const done = progress.tables[table].done;
    el.levelsTableNumber.textContent = 'Стол ' + (table + 1) + ' / 30';
    el.levelsTableName.textContent = THEMES[table].short;
    el.levelsSummary.innerHTML = '<span>Пройдено <b>' + done + '</b> из 50</span><span>' + (done >= 50 ? 'Стол завершён' : 'Следующий: уровень ' + Math.min(50, done + 1)) + '</span>';
    let html = '';
    for (let l = 1; l <= 50; l++) {
      const isDone = l <= done, isCurrent = l === Math.min(50, done + 1), locked = l > done + 1;
      html += '<button class="level-btn' + (isDone ? ' done' : '') + (isCurrent ? ' current' : '') + (locked ? ' locked' : '') + (l === 50 ? ' zen' : '') + '" data-level="' + l + '"' + (locked ? ' aria-disabled="true"' : '') + '>' + l + '</button>';
    }
    el.levelGrid.innerHTML = html;
    el.btnPlayNext.textContent = 'Играть уровень ' + Math.min(50, done + 1);
    $$('#level-grid .level-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const l = parseInt(btn.getAttribute('data-level'), 10);
        if (l > progress.tables[table].done + 1) { showToast('Сначала пройдите предыдущий уровень'); audio.invalid(); return; }
        progress.currentTable = table; startLevel(table, l);
      });
    });
  }

  function applySleepMode(on) {
    G.sleepMode = !!on;
    document.body.classList.toggle('sleep-mode', G.sleepMode);
    audio.setSleepMode(G.sleepMode);
  }

  function setZoom(percent, persist) {
    const z = Math.max(80, Math.min(130, Math.round(percent / 5) * 5));
    progress.settings.zoom = z;
    G.zoom = z / 100;
    if (el.setZoom) el.setZoom.value = String(z);
    if (el.zoomValue) el.zoomValue.textContent = z + '%';
    fitCamera(false);
    if (persist) persistNow();
  }
  function applyZoomUI() {
    const z = Math.max(80, Math.min(130, (progress.settings.zoom | 0) || 100));
    progress.settings.zoom = z;
    G.zoom = z / 100;
    if (el.setZoom) el.setZoom.value = String(z);
    if (el.zoomValue) el.zoomValue.textContent = z + '%';
  }

  function renderSettings() {
    el.setSound.checked = !!progress.settings.sound;
    el.setMusic.checked = !!progress.settings.music;
    el.setVibration.checked = !!progress.settings.vibration;
    el.setSleep.checked = !!progress.settings.sleepMode;
    applyZoomUI();
    $$('#quality-seg button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-q') === progress.settings.quality); });
    updateSoundIcon();
  }
  function updateSoundIcon() {
    if (el.soundWave) el.soundWave.style.display = progress.settings.sound ? '' : 'none';
    el.btnReset.textContent = 'Сбросить прогресс';
    el.btnReset.classList.remove('armed');
  }

  function openOverlay(id) {
    $$('.overlay.active').forEach(function (o) { o.classList.remove('active'); });
    const o = $('#' + id); if (o) o.classList.add('active');
  }
  function closeOverlay(id) { const o = $('#' + id); if (o) o.classList.remove('active'); }
  function closeAllOverlays() { $$('.overlay.active').forEach(function (o) { o.classList.remove('active'); }); }
  function activeOverlay() { const l = $$('.overlay.active'); return l.length ? l[l.length - 1] : null; }

  let toastTimer = null;
  function showToast(text, ms) {
    el.toast.textContent = text; el.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); toastTimer = null; }, ms || 2200);
  }

  function syncSpacing() {
    if (!el.hud || !el.bottomDock) return;
    const hr = el.hud.getBoundingClientRect().height;
    const br = el.bottomDock.getBoundingClientRect().height;
    if (hr > 20) document.documentElement.style.setProperty('--hud-h', Math.ceil(hr + 14) + 'px');
    if (br > 20) document.documentElement.style.setProperty('--dock-h', Math.ceil(br + 12) + 'px');
  }
  function applySafeArea() {
    if (!Bridge || typeof Bridge.getSafeTop !== 'function') return;
    try {
      const dpr = window.devicePixelRatio || 1;
      const top = Math.max(0, Bridge.getSafeTop() / dpr), bottom = Math.max(0, Bridge.getSafeBottom() / dpr);
      document.documentElement.style.setProperty('--sat', top + 'px');
      document.documentElement.style.setProperty('--sab', bottom + 'px');
      syncSpacing(); resizeStage();
    } catch (e) { }
  }

  /* ---------- input ---------- */
  function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }
  function projectWorld(x, y, z, rect) {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return { x: rect.left + (v.x * .5 + .5) * rect.width, y: rect.top + (-v.y * .5 + .5) * rect.height };
  }
  function raycastSlot(clientX, clientY) {
    if (!renderer || !camera || !G.state) return -1;
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return -1;
    let best = -1, bestDist = Infinity;
    for (let i = 0; i < G.state.slots.length; i++) {
      const p = G.slotPositions[i], slot = G.state.slots[i];
      const count = slot.locked ? 0 : slot.coins.length;
      const topY = BASE_Y + Math.max(0, count - 1) * COIN_H + (count ? .11 : .10) + (G.selected === i ? G.lift * .22 : 0);
      const a = projectWorld(p.x, BASE_Y + .015, p.z, rect), b = projectWorld(p.x, topY, p.z, rect);
      const d = distToSegment(clientX, clientY, a.x, a.y, b.x, b.y);
      if (d < bestDist) { bestDist = d; best = i; }
    }
    return bestDist <= clamp(rect.width * .062, 18, 30) ? best : -1;
  }

  function pointerDistance() {
    const pts = Array.from(G.pointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  function onPointerDown(e) {
    audio.ensure();
    if (G.screen !== 'game' || G.busy || activeOverlay()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    G.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { el.canvas.setPointerCapture(e.pointerId); } catch (err) { }
    if (G.pointers.size >= 2) {
      G.pinching = true;
      G.pinch = { dist: pointerDistance(), zoom: (progress.settings.zoom | 0) || 100 };
      G.pointer = null;
      G.selected = -1;
      G.hoverSlot = -1;
      updateBoostersUI();
      e.preventDefault();
      return;
    }
    const hit = raycastSlot(e.clientX, e.clientY);
    G.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, slot: hit, moved: false, justSelected: false };
    if (hit >= 0) {
      G.hoverSlot = hit;
      if (!G.hammerMode && G.selected < 0) {
        const slot = G.state.slots[hit];
        if (!slot.locked && slot.coins.length) {
          const top = slot.coins[slot.coins.length - 1];
          if (top.frozen === 0) {
            G.selected = hit; G.pointer.justSelected = true;
            audio.select(); haptic(10); updateBoostersUI();
          }
        }
      }
    }
    e.preventDefault();
  }
  function onPointerMove(e) {
    if (G.pointers.has(e.pointerId)) G.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (G.pinching && G.pointers.size >= 2) {
      const d = pointerDistance();
      if (G.pinch && G.pinch.dist > 0) {
        setZoom(G.pinch.zoom * d / G.pinch.dist, false);
      }
      e.preventDefault();
      return;
    }
    if (!G.pointer || G.pointer.id !== e.pointerId) return;
    if (Math.abs(e.clientX - G.pointer.sx) > 8 || Math.abs(e.clientY - G.pointer.sy) > 8) G.pointer.moved = true;
    G.hoverSlot = raycastSlot(e.clientX, e.clientY);
    e.preventDefault();
  }
  function onPointerUp(e) {
    G.pointers.delete(e.pointerId);
    if (G.pinching) {
      if (G.pointers.size < 2) {
        G.pinching = false; G.pinch = null;
        persistNow();
      }
      G.hoverSlot = -1;
      try { el.canvas.releasePointerCapture(e.pointerId); } catch (err) { }
      e.preventDefault();
      return;
    }
    if (!G.pointer || G.pointer.id !== e.pointerId) return;
    const p = G.pointer; G.pointer = null;
    const hit = raycastSlot(e.clientX, e.clientY);
    if (G.hammerMode) {
      if (hit >= 0) useHammerOn(hit); else { G.hammerMode = false; showToast('Молот убран'); updateBoostersUI(); }
    } else if (G.selected >= 0) {
      if (hit >= 0 && hit !== G.selected) attemptMove(G.selected, hit);
      else if (hit === G.selected && !p.justSelected) { G.selected = -1; updateBoostersUI(); }
      else if (hit < 0 && p.moved) { G.selected = -1; updateBoostersUI(); }
    } else if (hit >= 0) {
      const slot = G.state.slots[hit];
      if (!slot.locked && slot.coins.length) {
        const top = slot.coins[slot.coins.length - 1];
        if (top.frozen === 0) { G.selected = hit; audio.select(); haptic(10); updateBoostersUI(); }
        else showToast('Монета скована льдом — сначала сделайте слияние');
      }
    }
    G.hoverSlot = -1;
    try { el.canvas.releasePointerCapture(e.pointerId); } catch (err) { }
    e.preventDefault();
  }
  function onPointerCancel(e) {
    if (e) G.pointers.delete(e.pointerId);
    if (G.pointers.size < 2) { G.pinching = false; G.pinch = null; }
    G.pointer = null; G.hoverSlot = -1;
  }

  /* ---------- frame ---------- */
  function updateCamera(dt, t) {
    if (!camera) return;
    camera.position.lerp(G.cameraTarget, 1 - Math.exp(-dt * 4.5));
    if (G.screen === 'menu' && G.isDemo && !G.sleepMode) camera.position.x += Math.sin(t * .12) * .10;
    camera.lookAt(0, .48, 0);
  }
  function updateAutoQuality(dt) {
    if (!progress || progress.settings.quality !== 'auto' || !renderer) return;
    G.fpsFrames++; G.fpsTime += dt;
    if (G.fpsTime > 2.0) {
      G.fps = G.fpsFrames / G.fpsTime;
      if (G.fps < 47 && G.autoRatio > .72) { G.autoRatio = Math.max(.72, G.autoRatio - .14); resizeStage(); }
      else if (G.fps > 57 && G.autoRatio < 1) { G.autoRatio = Math.min(1, G.autoRatio + .06); resizeStage(); }
      G.fpsFrames = 0; G.fpsTime = 0;
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const t = now / 1000;
    const dt = Math.min(.05, Math.max(0, (now - G.lastFrame) / 1000));
    G.lastFrame = now;
    if (!renderer) return;
    G.lift += ((G.selected >= 0 ? 1 : 0) - G.lift) * Math.min(1, dt * 14);
    updateFlights(now / 1000); updateMerge(dt); updateShuffle(dt); updateEffects(dt);
    updateAmbient(t, dt); updateSlotAnimations(t, dt); updateCoinInstances(now / 1000);
    if (G.flame) {
      const fl = .92 + Math.sin(t * 15.1) * .05 + Math.sin(t * 23.7) * .03;
      G.flame.scale.set(.14 * fl, .24 * fl, 1);
      if (G.candleLight) G.candleLight.intensity = .46 + Math.sin(t * 11.7) * .06;
    }
    if (G.camReady) updateCamera(dt, t);
    updateAutoQuality(dt);
    renderer.render(scene, camera);
  }

  /* ---------- events / boot ---------- */
  function wireUI() {
    document.addEventListener('pointerdown', function () { audio.ensure(); }, { passive: true });
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button')) audio.ui(); });
    el.canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    el.canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    el.canvas.addEventListener('pointerup', onPointerUp, { passive: false });
    el.canvas.addEventListener('pointercancel', onPointerCancel);
    el.canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    $('#btn-pause').addEventListener('click', function () { openOverlay('overlay-pause'); });
    $('#btn-sound').addEventListener('click', function () {
      progress.settings.sound = !progress.settings.sound;
      audio.setEnabled(progress.settings.sound);
      persistNow(); updateSoundIcon();
      showToast(progress.settings.sound ? 'Звуки включены' : 'Звуки выключены');
    });
    el.dealBtn.addEventListener('click', useDeal);
    el.boosterUndo.addEventListener('click', function () { useBooster('undo'); });
    el.boosterShuffle.addEventListener('click', function () { useBooster('shuffle'); });
    el.boosterHammer.addEventListener('click', function () { useBooster('hammer'); });
    $('#btn-rules').addEventListener('click', function () { openOverlay('overlay-help'); });

    el.btnContinue.addEventListener('click', function () {
      if (G.sessionActive && G.level && !G.finished) showScreen('game');
      else { const t = nextTarget(); startLevel(t.table, t.level); }
    });
    $('#btn-tables').addEventListener('click', function () { showScreen('tables'); });
    $('#btn-settings').addEventListener('click', function () { showScreen('settings'); });
    $('#btn-help').addEventListener('click', function () { openOverlay('overlay-help'); });
    $('#btn-tables-back').addEventListener('click', function () { showScreen('menu'); });
    $('#btn-levels-back').addEventListener('click', function () { showScreen('tables'); });
    $('#btn-settings-back').addEventListener('click', function () { showScreen('menu'); });
    el.btnPlayNext.addEventListener('click', function () {
      const table = G.levelTable || G.table;
      startLevel(table, Math.min(50, progress.tables[table].done + 1));
    });

    $('#btn-resume').addEventListener('click', closeAllOverlays);
    $('#btn-restart').addEventListener('click', function () {
      closeAllOverlays(); if (G.level) startLevel(G.table, G.level.level);
    });
    $('#btn-pause-levels').addEventListener('click', function () { closeAllOverlays(); openLevels(G.table); });
    $('#btn-pause-menu').addEventListener('click', function () { closeAllOverlays(); showScreen('menu'); });

    $('#btn-next').addEventListener('click', function () {
      closeAllOverlays();
      if (!G.level) { showScreen('menu'); return; }
      const n = Logic.nextLevel(progress, G.table, G.level.level);
      if (G.level.level === 50 && G.table + 1 < 30) progress.currentTable = G.table + 1;
      persistNow(); startLevel(n.table, n.level);
    });
    $('#btn-replay').addEventListener('click', function () { closeAllOverlays(); if (G.level) startLevel(G.table, G.level.level); });
    $('#btn-complete-tables').addEventListener('click', function () { closeAllOverlays(); showScreen('tables'); });

    $('#btn-fail-shuffle').addEventListener('click', function () {
      if (!G.boosters || G.boosters.shuffle.charges <= 0) { showToast('Тасовка не заряжена'); return; }
      closeOverlay('overlay-fail');
      G.busy = false;
      useBooster('shuffle');
    });
    $('#btn-fail-restart').addEventListener('click', function () { closeAllOverlays(); if (G.level) startLevel(G.table, G.level.level); });
    $('#btn-fail-menu').addEventListener('click', function () { closeAllOverlays(); showScreen('menu'); });
    $('#overlay-fail .close-btn').addEventListener('click', function () { closeOverlay('overlay-fail'); showScreen('menu'); });

    $$('[data-close]').forEach(function (b) { b.addEventListener('click', function () { closeOverlay(b.getAttribute('data-close')); }); });
    $$('.overlay').forEach(function (o) {
      o.addEventListener('click', function (e) { if (e.target === o && o.id !== 'overlay-complete' && o.id !== 'overlay-fail') o.classList.remove('active'); });
    });

    el.setSound.addEventListener('change', function () {
      progress.settings.sound = el.setSound.checked; audio.setEnabled(progress.settings.sound); persistNow(); updateSoundIcon();
    });
    el.setMusic.addEventListener('change', function () {
      progress.settings.music = el.setMusic.checked; audio.setMusicEnabled(progress.settings.music); persistNow();
    });
    el.setVibration.addEventListener('change', function () {
      progress.settings.vibration = el.setVibration.checked; persistNow(); if (progress.settings.vibration) haptic(12);
    });
    el.setSleep.addEventListener('change', function () {
      progress.settings.sleepMode = el.setSleep.checked;
      applySleepMode(progress.settings.sleepMode);
      persistNow();
      showToast(progress.settings.sleepMode ? 'Режим перед сном включён' : 'Режим перед сном выключен');
    });
    if (el.setZoom) {
      el.setZoom.addEventListener('input', function () { setZoom(parseInt(el.setZoom.value, 10), false); });
      el.setZoom.addEventListener('change', function () { setZoom(parseInt(el.setZoom.value, 10), true); });
    }
    if (el.zoomOut) el.zoomOut.addEventListener('click', function () { setZoom((progress.settings.zoom | 0) - 5, true); });
    if (el.zoomIn) el.zoomIn.addEventListener('click', function () { setZoom((progress.settings.zoom | 0) + 5, true); });
    el.canvas.addEventListener('wheel', function (e) {
      if (G.screen !== 'game' || activeOverlay()) return;
      e.preventDefault();
      setZoom((progress.settings.zoom | 0) + (e.deltaY < 0 ? 5 : -5), true);
    }, { passive: false });
    $$('#quality-seg button').forEach(function (b) {
      b.addEventListener('click', function () { progress.settings.quality = b.getAttribute('data-q'); persistNow(); renderSettings(); resizeStage(); });
    });

    let resetTimer = null;
    el.btnReset.addEventListener('click', function () {
      if (!el.btnReset.classList.contains('armed')) {
        el.btnReset.classList.add('armed'); el.btnReset.textContent = 'Нажмите ещё раз, чтобы сбросить';
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(function () { el.btnReset.classList.remove('armed'); el.btnReset.textContent = 'Сбросить прогресс'; }, 3500);
        return;
      }
      if (resetTimer) clearTimeout(resetTimer);
      progress = Logic.defaultProgress(); G.actionId++;
      try { localStorage.removeItem(Logic.SAVE_KEY); } catch (e) { }
      persistNow();
      G.sessionActive = false; G.level = null; G.state = null; G.finished = false; G.busy = false;
      G.mergeState = null; G.moveAnim = null; G.shuffleFx = null; G.flightMap.clear(); G.selected = -1; G.history = [];
      applySleepMode(false);
      closeAllOverlays(); showScreen('menu'); startDemo(); updateSoundIcon(); renderSettings(); showToast('Прогресс сброшен');
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { const o = activeOverlay(); if (o) o.classList.remove('active'); }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { persistNow(); audio.setActive(false); } else audio.setActive(true);
    });
    window.addEventListener('pagehide', persistNow);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(function () { syncSpacing(); });
      ro.observe(el.hud); ro.observe(el.bottomDock);
    }
  }

  function boot() {
    progress = loadProgress();
    audio.enabled = !!progress.settings.sound;
    audio.musicEnabled = progress.settings.music !== false;
    audio.sleepMode = !!progress.settings.sleepMode;
    G.sleepMode = !!progress.settings.sleepMode;
    G.zoom = Math.max(80, Math.min(130, (progress.settings.zoom | 0) || 100)) / 100;
    document.body.classList.toggle('sleep-mode', G.sleepMode);
    initThree();
    wireUI();
    applySafeArea();
    updateSoundIcon();
    showScreen('menu');
    setTimeout(applySafeArea, 800);
    G.lastFrame = performance.now();
    requestAnimationFrame(frame);
    window.__PZS_READY__ = true;
  }

  /* ---------- test hooks ---------- */
  window.__PZS_TEST__ = {
    startLevel: function (table, level) { startLevel(table, level); return true; },
    unlockTables: function (n) {
      for (let i = 0; i < Math.min(29, n); i++) { progress.tables[i].done = 50; progress.tables[i].best = 999; }
      progress.currentTable = Math.min(29, n); persistNow(); return true;
    },
    resetProgress: function () {
      progress = Logic.defaultProgress(); G.actionId++;
      try { localStorage.removeItem(Logic.SAVE_KEY); } catch (e) { }
      persistNow();
      G.sessionActive = false; G.level = null; G.state = null; G.finished = false; G.busy = false;
      G.mergeState = null; G.moveAnim = null; G.shuffleFx = null; G.flightMap.clear(); G.selected = -1; G.history = [];
      applySleepMode(false);
      closeAllOverlays(); showScreen('menu'); startDemo(); updateSoundIcon(); return true;
    },
    showScreen: function (name) { showScreen(name); return true; },
    select: function (i) { selectSlot(i); return true; },
    move: function (from, to) { return attemptMove(from, to); },
    deal: function () { useDeal(); return true; },
    hammer: function (i) { G.hammerMode = true; useHammerOn(i); return true; },
    finish: function () {
      if (!G.level || !G.state) return false;
      G.state.score = G.level.goal;
      G.state.merges = Math.max(G.state.merges, G.level.plan.groups.length);
      G.state.moves = Math.max(G.state.moves, G.level.plan.groups.length * 2);
      G.busy = false;
      refreshSlotVisuals(); updateHud(); onLevelComplete(); return true;
    },
    solution: function () {
      if (!G.level) return [];
      const out = [];
      for (const g of G.level.plan.groups) {
        out.push({ from: g.a, to: g.buffer, group: g });
        out.push({ from: g.b, to: g.buffer, group: g });
      }
      return out;
    },
    state: function () {
      return {
        screen: G.screen, table: G.table, level: G.level ? G.level.level : null,
        score: G.state ? G.state.score : 0, goal: G.level ? G.level.goal : 0,
        merges: G.state ? G.state.merges : 0, moves: G.state ? G.state.moves : 0,
        busy: G.busy, finished: G.finished, selected: G.selected, hammerMode: G.hammerMode,
        empties: G.state ? Logic.emptySlots(G.state).length : 0,
        locked: G.state ? G.state.slots.filter(function (s) { return s.locked; }).length : 0,
        slots: G.state ? G.state.slots.map(function (s) { return { locked: s.locked, coins: s.coins.length, frozen: s.coins.filter(function (c) { return c.frozen > 0; }).length }; }) : [],
        sessionActive: G.sessionActive, demo: G.isDemo
      };
    },
    ray: function (x, y) { return raycastSlot(x, y); },
    projected: function () {
      if (!camera || !G.slotPositions.length) return [];
      const r = el.canvas.getBoundingClientRect();
      return G.slotPositions.map(function (p, i) {
        const v = new THREE.Vector3(p.x, .2, p.z).project(camera);
        return { i: i, x: Math.round(r.left + (v.x * .5 + .5) * r.width), y: Math.round(r.top + (-v.y * .5 + .5) * r.height), visible: v.z < 1 && v.z > -1 };
      });
    },
    renderer: function () {
      if (!renderer) return { ok: false };
      return { ok: true, webgl2: renderer.capabilities.isWebGL2, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, canvas: { w: renderer.domElement.width, h: renderer.domElement.height }, camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z, aspect: camera.aspect }, pixelRatio: renderer.getPixelRatio() };
    },
    layout: function () {
      function rect(sel) { const e = $(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) }; }
      function visible(e) {
        let p = e;
        while (p && p !== document.documentElement) { const cs = getComputedStyle(p); if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false; p = p.parentElement; }
        const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1;
      }
      const buttons = $$('button').filter(visible).map(function (b) { const r = b.getBoundingClientRect(); return { id: b.id || b.getAttribute('data-table') || b.getAttribute('data-level') || '', x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) }; });
      return {
        vw: window.innerWidth, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
        stage: rect('#stage'), hud: rect('#hud'), bottomDock: rect('#bottom-dock'), deal: rect('#btn-deal'), dock: rect('.dock'),
        menuTitle: rect('.menu-title'), tableGrid: rect('#table-grid'), levelGrid: rect('#level-grid'), overlay: rect('.overlay.active .modal'),
        buttons: buttons, activeScreen: (document.querySelector('.screen.active') || {}).id || null,
        activeOverlay: (document.querySelector('.overlay.active') || {}).id || null, bodyMode: document.body.className
      };
    },
    theme: function () { return { table: G.table, name: G.theme.name, colors: G.theme.coins }; },
    setQuality: function (q) { progress.settings.quality = q; resizeStage(); return true; },
    setZoom: function (p) { setZoom(p, true); return true; },
    zoom: function () { return progress.settings.zoom; },
    flush: function () { persistNow(); return true; }
  };

  window.PZSOnBack = function () {
    const o = activeOverlay();
    if (o) {
      if (o.id === 'overlay-complete' || o.id === 'overlay-fail') { o.classList.remove('active'); showScreen('menu'); }
      else o.classList.remove('active');
      return true;
    }
    if (G.screen === 'tables') { showScreen('menu'); return true; }
    if (G.screen === 'levels') { showScreen('tables'); return true; }
    if (G.screen === 'settings') { showScreen('menu'); return true; }
    return false;
  };
  window.PZSFlushSave = persistNow;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
