/**
 * MorningAudioEngine
 * Dual-layer procedural Web Audio API soundscape:
 * - Active mode (30s): Crisp morning breeze + sparse distant birdsong
 * - Rest/Prep mode (10s): Soft morning stream + delicate dewdrop plinks + quieter distant birdsong
 * Plus pure acoustic cues:
 * - 3-2-1 warm wooden marimba/bamboo countdown taps
 * - Clear singing-bowl start bloom (0s)
 * - Crisp double-chime for unilateral halfway switch
 * - Warm low singing-bowl resonance on exercise end
 * - Peaceful sunrise chord on session completion
 */
(function (MF) {
class MorningAudioEngine {
  constructor() {
    this.ctx = null;
    this.ambientEnabled = true;
    this.isPlayingAmbient = false;
    this.ambienceMode = 'rest'; // 'rest' | 'active'

    this.ambientMasterGain = null;
    this.activeLayerGain = null;
    this.restLayerGain = null;
    this.chimeGain = null;

    this.layersInitialized = false;
    this.birdTimer = null;
    this.dewTimer = null;

    this.customAudioUrl = null;
    this.customAudioEl = null;
    this.customSourceNode = null;
    this.customChecked = false;
    this.usingCustomAudio = false;
  }

  setCustomAudioUrl(url) {
    this.customAudioUrl = typeof url === 'string' && url.trim() ? url.trim() : null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.ambientMasterGain = this.ctx.createGain();
      this.ambientMasterGain.gain.value = 0.0001;

      this.activeLayerGain = this.ctx.createGain();
      this.activeLayerGain.gain.value = 0.0001;

      this.restLayerGain = this.ctx.createGain();
      this.restLayerGain.gain.value = 0.0001;

      this.chimeGain = this.ctx.createGain();
      this.chimeGain.gain.value = 0.66;

      this.activeLayerGain.connect(this.ambientMasterGain);
      this.restLayerGain.connect(this.ambientMasterGain);
      this.ambientMasterGain.connect(this.ctx.destination);
      this.chimeGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore unlock errors
    }
  }

  setAmbientEnabled(enabled) {
    this.ambientEnabled = Boolean(enabled);
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    this.ambientMasterGain.gain.cancelScheduledValues(now);
    if (this.ambientEnabled && this.isPlayingAmbient) {
      this.ambientMasterGain.gain.setTargetAtTime(1.0, now, 0.35);
      if (this.usingCustomAudio && this.customAudioEl) {
        this.customAudioEl.play().catch(() => {});
      } else {
        if (!this.birdTimer) this._scheduleNextBird();
        if (this.ambienceMode === 'rest' && !this.dewTimer) this._scheduleNextDewdrop();
      }
    } else {
      this.ambientMasterGain.gain.setTargetAtTime(0.0001, now, 0.25);
      this._clearSchedulers();
    }
  }

  /**
   * Smoothly crossfade between 'active' (breeze + birdsong)
   * and 'rest' (gentle stream + dewdrops + quieter distant birdsong).
   */
  setAmbienceMode(mode) {
    this.ambienceMode = mode === 'active' ? 'active' : 'rest';
    if (!this.ctx || !this.isPlayingAmbient || this.usingCustomAudio) return;

    const now = this.ctx.currentTime;
    this.activeLayerGain.gain.cancelScheduledValues(now);
    this.restLayerGain.gain.cancelScheduledValues(now);

    if (this.ambienceMode === 'active') {
      // Full crisp morning breeze, fade out stream
      this.activeLayerGain.gain.setTargetAtTime(1.0, now, 0.45);
      this.restLayerGain.gain.setTargetAtTime(0.0001, now, 0.4);
      this._clearDewTimer();
    } else {
      // Soften breeze way back, bring in gentle morning stream & dewdrops
      this.activeLayerGain.gain.setTargetAtTime(0.18, now, 0.45);
      this.restLayerGain.gain.setTargetAtTime(1.0, now, 0.45);
      if (this.ambientEnabled && !this.dewTimer) {
        this._scheduleNextDewdrop(550);
      }
    }
  }

  async startAmbient(initialMode = 'rest') {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.isPlayingAmbient = true;
    this.ambienceMode = initialMode === 'active' ? 'active' : 'rest';

    if (!this.customChecked) {
      this.customChecked = true;
      await this._tryInitCustomAudio();
    }

    if (this.usingCustomAudio && this.customAudioEl) {
      this.customAudioEl.play().catch(() => {
        this.usingCustomAudio = false;
        this._initProceduralLayers();
      });
    } else if (!this.layersInitialized) {
      this._initProceduralLayers();
    }

    const now = ctx.currentTime;
    this.ambientMasterGain.gain.cancelScheduledValues(now);
    if (this.ambientEnabled) {
      this.ambientMasterGain.gain.setTargetAtTime(1.0, now, 0.5);
      if (!this.usingCustomAudio) {
        this.setAmbienceMode(this.ambienceMode);
        this._scheduleNextBird();
      }
    } else {
      this.ambientMasterGain.gain.setValueAtTime(0.0001, now);
    }
  }

  stopAmbient() {
    this.isPlayingAmbient = false;
    this._clearSchedulers();

    if (this.ctx && this.ambientMasterGain) {
      const now = this.ctx.currentTime;
      this.ambientMasterGain.gain.cancelScheduledValues(now);
      this.ambientMasterGain.gain.setTargetAtTime(0.0001, now, 0.35);
    }

    if (this.customAudioEl) {
      try {
        this.customAudioEl.pause();
      } catch {
        // Ignore pause errors
      }
    }
  }

  async _tryInitCustomAudio() {
    if (!this.customAudioUrl) {
      this.usingCustomAudio = false;
      return;
    }
    try {
      const response = await fetch(this.customAudioUrl, { method: 'HEAD' });
      if (!response.ok) return;

      const audioEl = new Audio(this.customAudioUrl);
      audioEl.loop = true;
      audioEl.crossOrigin = 'anonymous';
      this.customSourceNode = this.ctx.createMediaElementSource(audioEl);
      this.customSourceNode.connect(this.ambientMasterGain);
      this.customAudioEl = audioEl;
      this.usingCustomAudio = true;
    } catch {
      this.usingCustomAudio = false;
    }
  }

  _createSeamlessPinkNoiseBuffer(seconds) {
    const ctx = this.ctx;
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }
      const fadeSamples = Math.floor(sampleRate * 0.28);
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        const endIdx = length - fadeSamples + i;
        data[endIdx] = data[endIdx] * (1 - t) + data[i] * t;
      }
    }
    return buffer;
  }

  _initProceduralLayers() {
    const ctx = this.ctx;
    if (!ctx || this.layersInitialized) return;
    this.layersInitialized = true;

    const pinkBuffer = this._createSeamlessPinkNoiseBuffer(6);

    /* ---- LAYER 1: Active Morning Breeze ---- */
    const breezeSrc = ctx.createBufferSource();
    breezeSrc.buffer = pinkBuffer;
    breezeSrc.loop = true;

    const breezeLowpass = ctx.createBiquadFilter();
    breezeLowpass.type = 'lowpass';
    breezeLowpass.frequency.value = 440;
    breezeLowpass.Q.value = 0.7;

    const foliageBand = ctx.createBiquadFilter();
    foliageBand.type = 'bandpass';
    foliageBand.frequency.value = 820;
    foliageBand.Q.value = 0.9;

    const breezeGain = ctx.createGain();
    breezeGain.gain.value = 0.18;

    const foliageGain = ctx.createGain();
    foliageGain.gain.value = 0.045;

    const breezeLfoFreq = ctx.createOscillator();
    breezeLfoFreq.type = 'sine';
    breezeLfoFreq.frequency.value = 0.085;
    const breezeLfoFreqDepth = ctx.createGain();
    breezeLfoFreqDepth.gain.value = 180;
    breezeLfoFreq.connect(breezeLfoFreqDepth);
    breezeLfoFreqDepth.connect(breezeLowpass.frequency);

    const breezeLfoAmp = ctx.createOscillator();
    breezeLfoAmp.type = 'sine';
    breezeLfoAmp.frequency.value = 0.12;
    const breezeLfoAmpDepth = ctx.createGain();
    breezeLfoAmpDepth.gain.value = 0.05;
    breezeLfoAmp.connect(breezeLfoAmpDepth);
    breezeLfoAmpDepth.connect(breezeGain.gain);

    breezeSrc.connect(breezeLowpass);
    breezeLowpass.connect(breezeGain);
    breezeGain.connect(this.activeLayerGain);

    breezeSrc.connect(foliageBand);
    foliageBand.connect(foliageGain);
    foliageGain.connect(this.activeLayerGain);

    breezeSrc.start();
    breezeLfoFreq.start();
    breezeLfoAmp.start();

    /* ---- LAYER 2: Rest Gentle Morning Stream ---- */
    const streamSrc = ctx.createBufferSource();
    streamSrc.buffer = this._createSeamlessPinkNoiseBuffer(5);
    streamSrc.loop = true;

    // Warm water bed (soft flowing current)
    const waterBedFilter = ctx.createBiquadFilter();
    waterBedFilter.type = 'bandpass';
    waterBedFilter.frequency.value = 680;
    waterBedFilter.Q.value = 0.85;

    // Gentle babbling ripple band
    const rippleFilter = ctx.createBiquadFilter();
    rippleFilter.type = 'bandpass';
    rippleFilter.frequency.value = 1480;
    rippleFilter.Q.value = 1.9;

    // Soft ceiling filter so water always feels warm and silk-smooth
    const waterCeiling = ctx.createBiquadFilter();
    waterCeiling.type = 'lowpass';
    waterCeiling.frequency.value = 2400;

    const waterBedGain = ctx.createGain();
    waterBedGain.gain.value = 0.13;

    const rippleGain = ctx.createGain();
    rippleGain.gain.value = 0.075;

    // Organic dual LFO modulation for gentle liquid babble
    const rippleLfo1 = ctx.createOscillator();
    rippleLfo1.type = 'sine';
    rippleLfo1.frequency.value = 0.27;
    const rippleLfo1Depth = ctx.createGain();
    rippleLfo1Depth.gain.value = 340;
    rippleLfo1.connect(rippleLfo1Depth);
    rippleLfo1Depth.connect(rippleFilter.frequency);

    const rippleLfo2 = ctx.createOscillator();
    rippleLfo2.type = 'sine';
    rippleLfo2.frequency.value = 0.43;
    const rippleLfo2Depth = ctx.createGain();
    rippleLfo2Depth.gain.value = 0.032;
    rippleLfo2.connect(rippleLfo2Depth);
    rippleLfo2Depth.connect(rippleGain.gain);

    streamSrc.connect(waterBedFilter);
    waterBedFilter.connect(waterBedGain);
    waterBedGain.connect(waterCeiling);

    streamSrc.connect(rippleFilter);
    rippleFilter.connect(rippleGain);
    rippleGain.connect(waterCeiling);

    waterCeiling.connect(this.restLayerGain);

    streamSrc.start();
    rippleLfo1.start();
    rippleLfo2.start();
  }

  _clearSchedulers() {
    if (this.birdTimer) {
      clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    this._clearDewTimer();
  }

  _clearDewTimer() {
    if (this.dewTimer) {
      clearTimeout(this.dewTimer);
      this.dewTimer = null;
    }
  }

  _scheduleNextBird() {
    if (this.birdTimer) clearTimeout(this.birdTimer);
    if (!this.isPlayingAmbient || !this.ambientEnabled || this.usingCustomAudio) return;

    const delayMs =
      this.ambienceMode === 'active'
        ? 3200 + Math.random() * 5400
        : 4500 + Math.random() * 5200;

    this.birdTimer = setTimeout(() => {
      this.birdTimer = null;
      if (this.isPlayingAmbient && this.ambientEnabled && this.ctx && this.ctx.state === 'running') {
        const gainScale = this.ambienceMode === 'active' ? 1.0 : 0.56;
        this._playDistantBirdPhrase(gainScale);
      }
      this._scheduleNextBird();
    }, delayMs);
  }

  _playDistantBirdPhrase(gainScale = 1.0) {
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime + 0.05;
    const baseFreq = 2500 + Math.random() * 1150;
    const notes = Math.random() > 0.45 ? 3 : 2;
    const panValue = Math.random() * 1.3 - 0.65;

    const phraseGain = ctx.createGain();
    phraseGain.gain.value = (0.032 + Math.random() * 0.016) * gainScale;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 4200;

    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.21;
    const echoGain = ctx.createGain();
    echoGain.gain.value = 0.22;

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = panValue;
      phraseGain.connect(filter);
      filter.connect(panner);
      panner.connect(this.ambientMasterGain);
      filter.connect(delay);
      delay.connect(echoGain);
      echoGain.connect(panner);
    } else {
      phraseGain.connect(filter);
      filter.connect(this.ambientMasterGain);
    }

    let t = now;
    for (let i = 0; i < notes; i++) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';

      const dur = 0.08 + Math.random() * 0.07;
      const startF = baseFreq * (i === 0 ? 1 : 0.9 + Math.random() * 0.24);
      const peakF = startF * (1.1 + Math.random() * 0.22);
      const endF = startF * (0.94 + Math.random() * 0.14);

      osc.frequency.setValueAtTime(startF, t);
      osc.frequency.exponentialRampToValueAtTime(peakF, t + dur * 0.45);
      osc.frequency.exponentialRampToValueAtTime(endF, t + dur);

      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(1.0, t + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(env);
      env.connect(phraseGain);

      osc.start(t);
      osc.stop(t + dur + 0.02);

      t += dur + 0.06 + Math.random() * 0.08;
    }
  }

  _scheduleNextDewdrop(initialDelayMs = null) {
    this._clearDewTimer();
    if (!this.isPlayingAmbient || !this.ambientEnabled || this.usingCustomAudio || this.ambienceMode !== 'rest') {
      return;
    }

    const delayMs = initialDelayMs !== null ? initialDelayMs : 1500 + Math.random() * 2100;
    this.dewTimer = setTimeout(() => {
      this.dewTimer = null;
      if (
        this.isPlayingAmbient &&
        this.ambientEnabled &&
        this.ambienceMode === 'rest' &&
        this.ctx &&
        this.ctx.state === 'running'
      ) {
        this._playDewdropPlink();
        this._scheduleNextDewdrop();
      }
    }, delayMs);
  }

  _playDewdropPlink() {
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime + 0.02;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';

    // Classic gentle upward pitch sweep of a water droplet hitting a quiet pool
    const startFreq = 760 + Math.random() * 520;
    const endFreq = startFreq * (1.42 + Math.random() * 0.25);
    const dur = 0.052 + Math.random() * 0.024;

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.048 + Math.random() * 0.02, now + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const delay = ctx.createDelay(0.4);
    delay.delayTime.value = 0.16;
    const echoGain = ctx.createGain();
    echoGain.gain.value = 0.24;

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.random() * 1.1 - 0.55;
      osc.connect(env);
      env.connect(panner);
      panner.connect(this.restLayerGain);
      env.connect(delay);
      delay.connect(echoGain);
      echoGain.connect(panner);
    } else {
      osc.connect(env);
      env.connect(this.restLayerGain);
    }

    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  /** Warm wooden marimba / bamboo tap for 3 - 2 - 1 countdown */
  playCountdownTap() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.value = 1750;
    warmth.connect(this.chimeGain);

    // Warm hollow wood fundamental (G4) + subtle damped wood overtone
    const partials = [
      { freq: 392.0, amp: 0.34, decay: 0.21 },
      { freq: 1174.66, amp: 0.075, decay: 0.065 }
    ];

    partials.forEach(({ freq, amp, decay }) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(amp, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(env);
      env.connect(warmth);

      osc.start(now);
      osc.stop(now + decay + 0.02);
    });
  }

  /** Warm 12th-fret natural acoustic guitar harmonic at 0s (du - du - du - warm harmonic~) */
  playStartChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Warm cedar guitar-body filter to keep the harmonic velvety with zero harshness
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.value = 1280;
    bodyFilter.Q.value = 0.65;
    bodyFilter.connect(this.chimeGain);

    // Gentle two-string 12th-fret harmonic brush: D4 (4th string) -> B4 (2nd string)
    const strings = [
      { freq: 293.66, offset: 0.0, amp: 0.22, decay: 2.15 },
      { freq: 493.88, offset: 0.032, amp: 0.27, decay: 2.4 }
    ];

    strings.forEach(({ freq, offset, amp, decay }) => {
      const start = now + offset;

      // 1. Pure, bell-like 12th-fret fundamental (long velvety string sustain)
      const fundOsc = ctx.createOscillator();
      const fundEnv = ctx.createGain();
      fundOsc.type = 'sine';
      fundOsc.frequency.setValueAtTime(freq, start);

      fundEnv.gain.setValueAtTime(0.0001, start);
      fundEnv.gain.linearRampToValueAtTime(amp, start + 0.011);
      fundEnv.gain.exponentialRampToValueAtTime(amp * 0.58, start + 0.26);
      fundEnv.gain.exponentialRampToValueAtTime(0.0001, start + decay);

      fundOsc.connect(fundEnv);
      fundEnv.connect(bodyFilter);
      fundOsc.start(start);
      fundOsc.stop(start + decay + 0.05);

      // 2. Soft octave overtone that fades quickly (authentic harmonic pluck bloom)
      const ovOsc = ctx.createOscillator();
      const ovEnv = ctx.createGain();
      ovOsc.type = 'sine';
      ovOsc.frequency.setValueAtTime(freq * 2, start);

      ovEnv.gain.setValueAtTime(0.0001, start);
      ovEnv.gain.linearRampToValueAtTime(amp * 0.14, start + 0.008);
      ovEnv.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);

      ovOsc.connect(ovEnv);
      ovEnv.connect(bodyFilter);
      ovOsc.start(start);
      ovOsc.stop(start + 0.36);

      // 3. Subtle woody finger-pluck transient (short damped triangle)
      const pluckOsc = ctx.createOscillator();
      const pluckEnv = ctx.createGain();
      pluckOsc.type = 'triangle';
      pluckOsc.frequency.setValueAtTime(freq * 1.5, start);
      pluckOsc.frequency.exponentialRampToValueAtTime(freq, start + 0.022);

      pluckEnv.gain.setValueAtTime(0.0001, start);
      pluckEnv.gain.linearRampToValueAtTime(amp * 0.16, start + 0.003);
      pluckEnv.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);

      pluckOsc.connect(pluckEnv);
      pluckEnv.connect(bodyFilter);
      pluckOsc.start(start);
      pluckOsc.stop(start + 0.06);
    });
  }

  /** Crisp pure-acoustic double chime for unilateral halfway "Switch sides" */
  playHalfwayChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [659.25, 880.0].forEach((freq, idx) => {
      const start = now + idx * 0.095;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.24, start + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.62);

      osc.connect(env);
      env.connect(this.chimeGain);

      osc.start(start);
      osc.stop(start + 0.66);
    });
  }

  /** Warm lower singing-bowl resonance when an exercise finishes and rest begins */
  playEndChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const partials = [
      { freq: 440.0, amp: 0.34, decay: 2.05 }, // Warm grounded A4
      { freq: 880.0, amp: 0.1, decay: 1.25 },
      { freq: 1320.0, amp: 0.035, decay: 0.75 }
    ];

    partials.forEach(({ freq, amp, decay }) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(amp, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(env);
      env.connect(this.chimeGain);

      osc.start(now);
      osc.stop(now + decay + 0.05);
    });
  }

  /** Peaceful warm Cmaj9 sunrise arpeggio upon session completion */
  playCompleteChord() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const chord = [261.63, 329.63, 392.0, 493.88, 587.33];
    chord.forEach((freq, idx) => {
      const start = now + idx * 0.13;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.18, start + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 2.5);

      osc.connect(env);
      env.connect(this.chimeGain);

      osc.start(start);
      osc.stop(start + 2.6);
    });
  }
}

MF.MorningAudioEngine = MorningAudioEngine;
})(window.MorningFlow = window.MorningFlow || {});
