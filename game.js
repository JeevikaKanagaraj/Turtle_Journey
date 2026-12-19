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
