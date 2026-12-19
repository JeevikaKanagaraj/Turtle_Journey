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
