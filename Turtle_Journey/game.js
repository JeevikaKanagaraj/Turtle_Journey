(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const W = 1280;
  const H = 720;

  // --- Persistence ---
  const STORAGE_PROGRESS = "turtleJourney_lvl2Unlocked";
  const STORAGE_SETTINGS = "turtleJourney_settings";

  function loadProgress() {
    return localStorage.getItem(STORAGE_PROGRESS) === "true";
  }

  function saveProgress(unlocked) {
    localStorage.setItem(STORAGE_PROGRESS, unlocked ? "true" : "false");
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { musicVol: 0.6, sfxVol: 0.75, muted: false };
  }

  function saveSettings(s) {
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(s));
  }

  let settings = loadSettings();
  let lvl2Unlocked = loadProgress();

  // --- Web Audio Synthesizer (Zero external assets) ---
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.masterGain = null;
      this.started = false;
      this.musicTimer = null;
      this.stepIndex = 0;
      this.intenseMode = false;
    }

    init() {
      if (this.started) {
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume();
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.startOceanSurf();
      this.startMusicLoop();
      this.started = true;
    }

    applyVolumes() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(settings.muted ? 0 : 1, now, 0.05);
      this.musicGain.gain.setTargetAtTime(settings.musicVol * 0.35, now, 0.05);
      this.sfxGain.gain.setTargetAtTime(settings.sfxVol * 0.5, now, 0.05);
    }

    startOceanSurf() {
      if (!this.ctx) return;
      const bufferSize = this.ctx.sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 2.5;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 380;

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 200;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const surfGain = this.ctx.createGain();
      surfGain.gain.value = 0.25;

      noise.connect(filter);
      filter.connect(surfGain);
      surfGain.connect(this.musicGain);

      noise.start();
      lfo.start();
    }

    startMusicLoop() {
      const calmNotes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63]; // Cmaj7
      const intenseNotes = [220.0, 261.63, 329.63, 392.0, 329.63, 293.66]; // Am7

      const tick = () => {
        if (this.ctx && this.ctx.state === "running" && !settings.muted) {
          const notes = this.intenseMode ? intenseNotes : calmNotes;
          const freq = notes[this.stepIndex % notes.length];
          this.playPadNote(freq, this.intenseMode ? 0.45 : 0.85);
          if (Math.random() < 0.08) this.playBirdChirp();
          this.stepIndex++;
        }
        const interval = this.intenseMode ? 420 : 750;
        this.musicTimer = setTimeout(tick, interval);
      };
      tick();
    }

    playPadNote(freq, dur) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.intenseMode ? "triangle" : "sine";
      osc.frequency.value = freq;

      const now = this.ctx.currentTime;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }

    playBirdChirp() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1600, now);
      osc.frequency.exponentialRampToValueAtTime(2400, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(1800, now + 0.16);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    playStep() {
      if (!this.ctx || settings.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(140 + Math.random() * 30, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.04);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    playRescue() {
      if (!this.ctx || settings.muted) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        const now = this.ctx.currentTime + i * 0.07;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.3);
      });
    }

    playHit() {
      if (!this.ctx || settings.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.22);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  const audio = new AudioEngine();
  const unlockAudio = () => audio.init();
  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });

  // --- UI Elements ---
  const overlays = {
    intro: document.getElementById("intro-overlay"),
    menu: document.getElementById("menu-overlay"),
    levels: document.getElementById("levels-overlay"),
    instructions: document.getElementById("instructions-overlay"),
    settings: document.getElementById("settings-overlay"),
    pause: document.getElementById("pause-overlay"),
    result: document.getElementById("result-overlay"),
  };

  const hud = document.getElementById("hud");
  const hudLevel = document.getElementById("hud-level");
  const hudRescued = document.getElementById("hud-rescued");
  const hudLives = document.getElementById("hud-lives");
  const hudScore = document.getElementById("hud-score");
  const hudTimer = document.getElementById("hud-timer");
  const hudTimerPill = document.getElementById("hud-timer-pill");
  const btnHudMute = document.getElementById("btn-hud-mute");

  function showOverlay(name) {
    Object.values(overlays).forEach((el) => el.classList.remove("active"));
    if (name && overlays[name]) {
      overlays[name].classList.add("active");
    }
  }

  // --- Intro Dialogue ---
  const INTRO_TEXT =
    "Hello, little guardian! Welcome to Turtle Journey. Every year, tiny turtles begin an incredible journey from their sandy nests to the vast ocean. But the journey isn't easy. Guide them safely across the beach, avoid dangerous obstacles and help them reach their new home. Your adventure begins now. Let's go!";
  const introTextEl = document.getElementById("intro-dialogue-text");
  const btnIntroContinue = document.getElementById("btn-intro-continue");
  let introCharIdx = 0;
  let introTimer = null;

  function startIntro() {
    state.mode = "intro";
    hud.classList.add("hidden");
    showOverlay("intro");
    introCharIdx = 0;
    introTextEl.textContent = "";
    btnIntroContinue.classList.add("hidden");
    clearInterval(introTimer);
    introTimer = setInterval(() => {
      introCharIdx++;
      introTextEl.textContent = INTRO_TEXT.slice(0, introCharIdx);
      if (introCharIdx >= INTRO_TEXT.length) {
        clearInterval(introTimer);
        btnIntroContinue.classList.remove("hidden");
      }
    }, 28);
  }

  function finishIntro() {
    clearInterval(introTimer);
    state.mode = "menu";
    showOverlay("menu");
  }

  document.getElementById("btn-skip-intro").addEventListener("click", finishIntro);
  btnIntroContinue.addEventListener("click", finishIntro);

  // --- Game State ---
  const state = {
    mode: "intro", // intro, menu, playing, paused, result
    previousOverlay: "menu",
    currentLevel: 1,
    score: 0,
    rescued: 0,
    targetRescued: 5,
    lives: 3,
    timeLeft: null,
    elapsed: 0,
    time: 0,
    stepSoundCooldown: 0,
    clouds: Array.from({ length: 5 }, (_, i) => ({
      x: i * 280 + Math.random() * 80,
      y: 30 + Math.random() * 45,
      w: 90 + Math.random() * 60,
      speed: 12 + Math.random() * 10,
    })),
    particles: [],
    introTurtles: [
      { x: 360, y: 650, offset: 0 },
      { x: 640, y: 660, offset: 1.5 },
      { x: 920, y: 645, offset: 3.1 },
    ],
    player: {
      x: W / 2,
      y: 650,
      radius: 18,
      speed: 240,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      walkCycle: 0,
      invuln: 0,
      swimming: false,
    },
    seaweed: [],
    obstacles: [],
    gulls: [],
  };

  // --- Input ---
  const keys = {};
  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "Escape") {
      if (state.mode === "playing") {
        pauseGame();
      } else if (state.mode === "paused") {
        resumeGame();
      }
    } else if (e.code === "KeyR") {
      if (state.mode === "playing" || state.mode === "paused") {
        startLevel(state.currentLevel);
      }
    }
  });
  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  // --- Level Setup ---
  function startLevel(lvl) {
    audio.init();
    state.currentLevel = lvl;
    state.mode = "playing";
    state.score = 0;
    state.rescued = 0;
    state.lives = 3;
    state.elapsed = 0;
    state.particles = [];
    audio.intenseMode = lvl === 2;

    if (lvl === 1) {
      state.targetRescued = 5;
      state.timeLeft = null;
      hudLevel.textContent = "1 - First Steps";
      hudTimerPill.classList.add("hidden");

      state.seaweed = [
        { x: 320, y: 420, r: 42 },
        { x: 940, y: 290, r: 42 },
      ];

      state.obstacles = [
        { type: "crab", x: 250, y: 480, w: 46, h: 32, vx: 110, minX: 140, maxX: 580 },
        { type: "crab", x: 880, y: 310, w: 46, h: 32, vx: -125, minX: 540, maxX: 1120 },
        { type: "driftwood", x: 420, y: 220, w: 130, h: 30, vx: 0 },
        { type: "driftwood", x: 760, y: 530, w: 130, h: 30, vx: 0 },
        { type: "shell", x: 640, y: 385, w: 34, h: 34, vx: 90, minX: 200, maxX: 1080 },
      ];
      state.gulls = [];
    } else {
      state.targetRescued = 7;
      state.timeLeft = 90;
      hudLevel.textContent = "2 - Dangerous Shores";
      hudTimerPill.classList.remove("hidden");

      state.seaweed = [
        { x: 260, y: 450, r: 38 },
        { x: 640, y: 350, r: 38 },
        { x: 1020, y: 240, r: 38 },
      ];

      state.obstacles = [
        { type: "crab", x: 200, y: 520, w: 46, h: 32, vx: 185, minX: 100, maxX: 620 },
        { type: "crab", x: 900, y: 420, w: 46, h: 32, vx: -200, minX: 480, maxX: 1160 },
        { type: "crab", x: 500, y: 260, w: 46, h: 32, vx: 215, minX: 120, maxX: 1140 },
        { type: "driftwood", x: 300, y: 340, w: 140, h: 32, vx: 130, minX: 80, maxX: 1060 },
        { type: "trash", x: 850, y: 175, w: 42, h: 36, vx: -165, minX: 120, maxX: 1140 },
      ];

      state.gulls = [
        { x: -80, y: 210, vx: 250, radius: 24, wing: 0 },
        { x: 1360, y: 470, vx: -230, radius: 24, wing: 1.5 },
      ];
    }

    resetPlayer();
    updateHUD();
    showOverlay(null);
    hud.classList.remove("hidden");
  }

  function resetPlayer() {
    state.player.x = W / 2 + (Math.random() * 120 - 60);
    state.player.y = 655;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.angle = -Math.PI / 2;
    state.player.invuln = 1.0;
    state.player.swimming = false;
  }

  function updateHUD() {
    hudRescued.textContent = `${state.rescued} / ${state.targetRescued}`;
    hudLives.textContent = `${state.lives}`;
    hudScore.textContent = `${state.score}`;
    if (state.timeLeft !== null) {
      hudTimer.textContent = `${Math.max(0, Math.ceil(state.timeLeft))}s`;
    }
  }

  function pauseGame() {
    if (state.mode !== "playing") return;
    state.mode = "paused";
    showOverlay("pause");
  }

  function resumeGame() {
    if (state.mode !== "paused") return;
    state.mode = "playing";
    showOverlay(null);
  }

  function endLevel(won) {
    state.mode = "result";
    hud.classList.add("hidden");
    const title = document.getElementById("result-title");
    const sub = document.getElementById("result-subtitle");
    const btnNext = document.getElementById("btn-next-level");

    document.getElementById("res-rescued").textContent = `${state.rescued} / ${state.targetRescued}`;
    document.getElementById("res-score").textContent = `${state.score}`;
    document.getElementById("res-time").textContent = `${Math.round(state.elapsed)}s`;

    if (won) {
      title.textContent = state.currentLevel === 1 ? "First Steps Complete!" : "Dangerous Shores Cleared!";
      sub.textContent =
        state.currentLevel === 1
          ? "Level 2: Dangerous Shores is now unlocked!"
          : "You protected the baby turtles against all odds!";
      if (state.currentLevel === 1) {
        lvl2Unlocked = true;
        saveProgress(true);
        refreshLevelCards();
        btnNext.classList.remove("hidden");
      } else {
        btnNext.classList.add("hidden");
      }
    } else {
      title.textContent = "Journey Interrupted";
      sub.textContent =
        state.timeLeft !== null && state.timeLeft <= 0
          ? "The tide ran out before all turtles reached the ocean."
          : "Too many hazards on the shore. Try again, guardian!";
      btnNext.classList.add("hidden");
    }
    showOverlay("result");
  }

  // --- Particles ---
  function spawnParticles(x, y, color, count, speed = 60) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.4 + Math.random() * 0.4,
        maxLife: 0.8,
        color,
        r: 2 + Math.random() * 3,
      });
    }
  }

  // --- Update Loop ---
  function update(dt) {
    state.time += dt;

    // Clouds
    state.clouds.forEach((c) => {
      c.x += c.speed * dt;
      if (c.x - c.w > W) c.x = -c.w;
    });

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    if (state.mode !== "playing") return;

    state.elapsed += dt;
    if (state.timeLeft !== null) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        updateHUD();
        endLevel(false);
        return;
      }
    }

    // Player movement
    const p = state.player;
    if (p.invuln > 0) p.invuln -= dt;

    let dx = 0;
    let dy = 0;
    if (keys["ArrowLeft"] || keys["KeyA"]) dx -= 1;
    if (keys["ArrowRight"] || keys["KeyD"]) dx += 1;
    if (keys["ArrowUp"] || keys["KeyW"]) dy -= 1;
    if (keys["ArrowDown"] || keys["KeyS"]) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      p.x += dx * p.speed * dt;
      p.y += dy * p.speed * dt;
      p.angle = Math.atan2(dy, dx);
      p.walkCycle += dt * 12;

      state.stepSoundCooldown -= dt;
      if (state.stepSoundCooldown <= 0) {
        audio.playStep();
        spawnParticles(p.x, p.y + 8, "rgba(210, 175, 120, 0.7)", 2, 25);
        state.stepSoundCooldown = 0.18;
      }
    }

    p.x = Math.max(p.radius + 10, Math.min(W - p.radius - 10, p.x));
    p.y = Math.max(60, Math.min(H - p.radius - 10, p.y));

    // Check Ocean Rescue
    if (p.y <= 115) {
      state.rescued++;
      state.score += 100 + (state.currentLevel === 2 ? 50 : 0);
      audio.playRescue();
      spawnParticles(p.x, p.y, "#2ec4b6", 18, 120);
      updateHUD();
      if (state.rescued >= state.targetRescued) {
        if (state.timeLeft !== null) state.score += Math.ceil(state.timeLeft) * 5;
        endLevel(true);
        return;
      }
      resetPlayer();
    }

    // Update Obstacles
    state.obstacles.forEach((o) => {
      if (o.vx !== 0) {
        o.x += o.vx * dt;
        if (o.x < o.minX) {
          o.x = o.minX;
          o.vx = Math.abs(o.vx);
        } else if (o.x > o.maxX) {
          o.x = o.maxX;
          o.vx = -Math.abs(o.vx);
        }
      }
    });

    // Update Gulls
    state.gulls.forEach((g) => {
      g.x += g.vx * dt;
      g.wing += dt * 8;
      if (g.vx > 0 && g.x > W + 100) g.x = -100;
      if (g.vx < 0 && g.x < -100) g.x = W + 100;
    });

    // Collisions (forgiving hitbox)
    if (p.invuln <= 0) {
      let hit = false;
      for (const o of state.obstacles) {
        const cx = Math.max(o.x - o.w / 2, Math.min(p.x, o.x + o.w / 2));
        const cy = Math.max(o.y - o.h / 2, Math.min(p.y, o.y + o.h / 2));
        if (Math.hypot(p.x - cx, p.y - cy) < p.radius - 3) {
          hit = true;
          break;
        }
      }
      if (!hit) {
        for (const g of state.gulls) {
          if (Math.hypot(p.x - g.x, p.y - g.y) < p.radius + g.radius - 6) {
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        state.lives--;
        audio.playHit();
        spawnParticles(p.x, p.y, "#e76f51", 14, 110);
        updateHUD();
        if (state.lives <= 0) {
          endLevel(false);
          return;
        }
        resetPlayer();
      }
    }

    if (state.timeLeft !== null) updateHUD();
  }

  // --- Drawing ---
  function drawBackground() {
    // Sky / Ocean gradient
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, 140);
    oceanGrad.addColorStop(0, "#0b2545");
    oceanGrad.addColorStop(0.5, "#0e6b8a");
    oceanGrad.addColorStop(1, "#2ec4b6");
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, W, 140);

    // Sunrise glow in intro
    if (state.mode === "intro" || state.mode === "menu") {
      const sunY = 95 - Math.sin(state.time * 0.4) * 4;
      const sunGrad = ctx.createRadialGradient(W / 2, sunY, 10, W / 2, sunY, 140);
      sunGrad.addColorStop(0, "#ffd166");
      sunGrad.addColorStop(0.4, "rgba(231, 111, 81, 0.55)");
      sunGrad.addColorStop(1, "rgba(231, 111, 81, 0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, 180);
    }

    // Animated Clouds
    ctx.fillStyle = "rgba(255, 248, 235, 0.35)";
    state.clouds.forEach((c) => {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w * 0.5, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - c.w * 0.22, c.y + 4, c.w * 0.3, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + c.w * 0.22, c.y + 4, c.w * 0.3, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Sand Beach
    const sandGrad = ctx.createLinearGradient(0, 115, 0, H);
    sandGrad.addColorStop(0, "#e8cfa0");
    sandGrad.addColorStop(0.5, "#f4e3c1");
    sandGrad.addColorStop(1, "#dfc08b");
    ctx.fillStyle = sandGrad;
    ctx.fillRect(0, 115, W, H - 115);

    // Animated Shoreline Foam
    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.beginPath();
    ctx.moveTo(0, 115);
    for (let x = 0; x <= W; x += 40) {
      const waveY = 115 + Math.sin(x * 0.015 + state.time * 2.5) * 7;
      ctx.lineTo(x, waveY);
    }
    ctx.lineTo(W, 128);
    ctx.lineTo(0, 128);
    ctx.closePath();
    ctx.fill();

    // Nesting Area at bottom
    ctx.fillStyle = "rgba(196, 154, 92, 0.35)";
    ctx.beginPath();
    ctx.ellipse(W / 2, 665, 220, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(139, 98, 52, 0.3)";
    ctx.beginPath();
    ctx.ellipse(W / 2, 665, 130, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTurtle(x, y, angle, walkCycle, scale = 1, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    const flip = Math.sin(walkCycle) * 0.35;

    // Flippers
    ctx.fillStyle = "#2a9d8f";
    [
      [-14, -8, -0.5 + flip],
      [14, -8, 0.5 - flip],
      [-12, 10, -0.4 - flip],
      [12, 10, 0.4 + flip],
    ].forEach(([fx, fy, rot]) => {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Head
    ctx.fillStyle = "#34b3a0";
    ctx.beginPath();
    ctx.arc(0, -16, 7, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#0b2545";
    ctx.beginPath();
    ctx.arc(-3, -18, 1.5, 0, Math.PI * 2);
    ctx.arc(3, -18, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Shell
    ctx.fillStyle = "#1f6f54";
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e9c46a";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 2, 8, 10, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawObstacles() {
    // Seaweed
    state.seaweed.forEach((s) => {
      ctx.fillStyle = "rgba(42, 157, 143, 0.45)";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(42, 157, 143, 0.8)";
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    state.obstacles.forEach((o) => {
      ctx.save();
      ctx.translate(o.x, o.y);
      if (o.type === "crab") {
        // Crab body
        ctx.fillStyle = "#e76f51";
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        // Claws
        ctx.fillStyle = "#d64531";
        ctx.beginPath();
        ctx.arc(-18, -8, 6, 0, Math.PI * 2);
        ctx.arc(18, -8, 6, 0, Math.PI * 2);
        ctx.fill();
        // Eyes
        ctx.fillStyle = "#0b2545";
        ctx.beginPath();
        ctx.arc(-6, -5, 2, 0, Math.PI * 2);
        ctx.arc(6, -5, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.type === "driftwood") {
        ctx.fillStyle = "#7f5539";
        ctx.beginPath();
        ctx.roundRect(-o.w / 2, -o.h / 2, o.w, o.h, 10);
        ctx.fill();
        ctx.strokeStyle = "#582f0e";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (o.type === "shell") {
        ctx.fillStyle = "#e9c46a";
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#b08968";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (o.type === "trash") {
        ctx.fillStyle = "#6c757d";
        ctx.beginPath();
        ctx.roundRect(-18, -14, 36, 28, 6);
        ctx.fill();
        ctx.fillStyle = "#adb5bd";
        ctx.fillRect(-10, -8, 20, 6);
      }
      ctx.restore();
    });

    // Gulls
    state.gulls.forEach((g) => {
      // Shadow on sand
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      ctx.beginPath();
      ctx.ellipse(g.x, g.y + 28, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gull body
      ctx.save();
      ctx.translate(g.x, g.y);
      const wingY = Math.sin(g.wing) * 10;
      ctx.strokeStyle = "#f8f9fa";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-24, wingY);
      ctx.quadraticCurveTo(-10, -8, 0, 0);
      ctx.quadraticCurveTo(10, -8, 24, wingY);
      ctx.stroke();

      ctx.fillStyle = "#e76f51";
      ctx.beginPath();
      ctx.arc(g.vx > 0 ? 8 : -8, 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();

    if (state.mode === "intro" || state.mode === "menu") {
      // Animated baby turtles emerging in intro/menu
      state.introTurtles.forEach((t) => {
        const bob = Math.sin(state.time * 2 + t.offset) * 8;
        drawTurtle(t.x, t.y + bob, -Math.PI / 2, state.time * 4 + t.offset, 1.1);
      });
    } else {
      drawObstacles();

      // Player
      const p = state.player;
      const alpha = p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0 ? 0.5 : 1;
      drawTurtle(p.x, p.y, p.angle, p.walkCycle, 1, alpha);

      // Level 1 subtle training hint
      if (state.currentLevel === 1 && state.mode === "playing") {
        ctx.fillStyle = "rgba(11, 37, 69, 0.72)";
        ctx.font = "600 15px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Guide the baby turtle to the ocean! Use WASD or Arrow Keys.", W / 2, H - 14);
      }
    }

    // Particles
    state.particles.forEach((pt) => {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // --- UI Event Wiring ---
  function refreshLevelCards() {
    const card2 = document.getElementById("card-level-2");
    const badge2 = document.getElementById("lvl2-badge");
    const btn2 = document.getElementById("btn-start-lvl2");
    if (lvl2Unlocked) {
      card2.classList.remove("locked");
      badge2.classList.remove("locked");
      badge2.classList.add("unlocked");
      badge2.textContent = "Unlocked";
      btn2.disabled = false;
      btn2.textContent = "Play Level 2";
    } else {
      card2.classList.add("locked");
      badge2.classList.add("locked");
      badge2.classList.remove("unlocked");
      badge2.textContent = "Locked";
      btn2.disabled = true;
      btn2.textContent = "Locked";
    }
  }

  document.getElementById("btn-play").addEventListener("click", () => startLevel(1));
  document.getElementById("btn-levels").addEventListener("click", () => {
    refreshLevelCards();
    showOverlay("levels");
  });
  document.getElementById("btn-levels-back").addEventListener("click", () => showOverlay("menu"));
  document.getElementById("btn-start-lvl1").addEventListener("click", () => startLevel(1));
  document.getElementById("btn-start-lvl2").addEventListener("click", () => {
    if (lvl2Unlocked) startLevel(2);
  });

  document.getElementById("btn-instructions").addEventListener("click", () => showOverlay("instructions"));
  document.getElementById("btn-instructions-back").addEventListener("click", () => showOverlay("menu"));

  document.getElementById("btn-settings").addEventListener("click", () => {
    state.previousOverlay = "menu";
    showOverlay("settings");
  });
  document.getElementById("btn-pause-settings").addEventListener("click", () => {
    state.previousOverlay = "pause";
    showOverlay("settings");
  });
  document.getElementById("btn-settings-back").addEventListener("click", () => {
    saveSettings(settings);
    showOverlay(state.previousOverlay);
  });

  // Settings controls
  const sliderMusic = document.getElementById("slider-music");
  const sliderSfx = document.getElementById("slider-sfx");
  const valMusic = document.getElementById("val-music");
  const valSfx = document.getElementById("val-sfx");
  const chkMute = document.getElementById("chk-mute");

  function syncSettingsUI() {
    sliderMusic.value = Math.round(settings.musicVol * 100);
    valMusic.textContent = `${sliderMusic.value}%`;
    sliderSfx.value = Math.round(settings.sfxVol * 100);
    valSfx.textContent = `${sliderSfx.value}%`;
    chkMute.checked = settings.muted;
    btnHudMute.textContent = settings.muted ? "🔇" : "🔊";
  }

  sliderMusic.addEventListener("input", () => {
    settings.musicVol = sliderMusic.value / 100;
    valMusic.textContent = `${sliderMusic.value}%`;
    audio.applyVolumes();
    saveSettings(settings);
  });

  sliderSfx.addEventListener("input", () => {
    settings.sfxVol = sliderSfx.value / 100;
    valSfx.textContent = `${sliderSfx.value}%`;
    audio.applyVolumes();
    saveSettings(settings);
  });

  function toggleMute() {
    settings.muted = !settings.muted;
    syncSettingsUI();
    audio.applyVolumes();
    saveSettings(settings);
  }

  chkMute.addEventListener("change", () => {
    settings.muted = chkMute.checked;
    syncSettingsUI();
    audio.applyVolumes();
    saveSettings(settings);
  });
  btnHudMute.addEventListener("click", toggleMute);

  document.getElementById("btn-fullscreen").addEventListener("click", () => {
    const wrapper = document.getElementById("game-wrapper");
    if (!document.fullscreenElement) {
      wrapper.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  document.getElementById("btn-reset-progress").addEventListener("click", () => {
    lvl2Unlocked = false;
    saveProgress(false);
    refreshLevelCards();
  });

  // Pause & Result controls
  document.getElementById("btn-hud-pause").addEventListener("click", pauseGame);
  document.getElementById("btn-resume").addEventListener("click", resumeGame);
  document.getElementById("btn-restart").addEventListener("click", () => startLevel(state.currentLevel));
  document.getElementById("btn-pause-menu").addEventListener("click", () => {
    state.mode = "menu";
    hud.classList.add("hidden");
    showOverlay("menu");
  });

  document.getElementById("btn-next-level").addEventListener("click", () => startLevel(2));
  document.getElementById("btn-retry").addEventListener("click", () => startLevel(state.currentLevel));
  document.getElementById("btn-result-menu").addEventListener("click", () => {
    state.mode = "menu";
    showOverlay("menu");
  });

  // Boot
  syncSettingsUI();
  refreshLevelCards();
  startIntro();
  requestAnimationFrame(loop);
})();
