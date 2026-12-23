import type { OstTrackId } from '../game/types';

/**
 * Nintendo Switch-styled multi-track procedural OST & UI SFX engine.
 * Includes a Web Audio DynamicsCompressor limiter, glitch-free scheduler clamping,
 * smooth track crossfades, and automatic node cleanup on stop.
 */
class SwitchAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private musicBus: GainNode | null = null;
  private trackBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicAllowed = true;
  private musicEnabled = false;
  private currentTrack: OstTrackId = 'plaza';
  private pendingTrack: OstTrackId | null = null;
  private trackChangeToken = 0;
  private stepIndex = 0;
  private schedulerId: number | null = null;
  private switchFadeTimeout: number | null = null;
  private resumePromise: Promise<void> | null = null;
  private nextNoteTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();

      // Master bus protected by a transparent soft limiter so stacked chords/drums/SFX never clip or duck out
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -6;
      this.limiter.knee.value = 20;
      this.limiter.ratio.value = 4;
      this.limiter.attack.value = 0.006;
      this.limiter.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.limiter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicEnabled && this.musicAllowed ? 0.36 : 0;

      // Subtle Switch-style spatial stereo echo on music bus
      this.delayNode = this.ctx.createDelay(0.5);
      this.delayNode.delayTime.value = 0.23;
      const delayFb = this.ctx.createGain();
      delayFb.gain.value = 0.15;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2400;
      this.delayNode.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(this.delayNode);
      delayFilter.connect(this.limiter);

      this.musicBus.connect(this.limiter);
      this.musicBus.connect(this.delayNode);
      this.trackBus = this.createFreshTrackBus();

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.38;
      this.sfxBus.connect(this.limiter);

      // White noise buffer for crisp snare & hi-hat drums
      const length = Math.floor(this.ctx.sampleRate * 0.45);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;

      this.ctx.onstatechange = () => {
        if (!this.ctx) return;
        if (this.ctx.state === 'running' && this.musicEnabled && !this.muted) {
          const now = this.ctx.currentTime;
          if (this.nextNoteTime < now - 0.05 || this.nextNoteTime > now + 0.8) {
            this.nextNoteTime = now + 0.04;
          }
          this.scheduleLoop();
        }
      };
    }

    const state = this.ctx.state as string;
    if ((state === 'suspended' || state === 'interrupted') && !this.resumePromise) {
      this.resumePromise = this.ctx
        .resume()
        .then(() => {
          if (this.ctx && this.ctx.state === 'running' && this.musicEnabled && !this.muted) {
            const now = this.ctx.currentTime;
            if (this.nextNoteTime < now - 0.05 || this.nextNoteTime > now + 0.8) {
              this.nextNoteTime = now + 0.04;
            }
            this.scheduleLoop();
          }
        })
        .catch(() => {})
        .finally(() => {
          this.resumePromise = null;
        });
    }
    return this.ctx;
  }

  public isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  private createFreshTrackBus(): GainNode | null {
    if (!this.ctx || !this.musicBus) return null;
    const bus = this.ctx.createGain();
    bus.gain.value = 1;
    bus.connect(this.musicBus);
    return bus;
  }

  private retireTrackBus(oldBus: GainNode | null, fadeSec = 0.04) {
    if (!oldBus || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      oldBus.gain.cancelScheduledValues(now);
      oldBus.gain.setValueAtTime(Math.max(0, oldBus.gain.value), now);
      oldBus.gain.linearRampToValueAtTime(0, now + fadeSec);
    } catch {
      // ignore closed/stale AudioParam
    }
    window.setTimeout(() => {
      try {
        oldBus.disconnect();
      } catch {
        // ignore already-disconnected bus
      }
    }, Math.round(fadeSec * 1000) + 40);
  }

  private rampGain(param: AudioParam, target: number, timeConstant: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const safeCurrent = Number.isFinite(param.value) ? Math.max(0, param.value) : 0;
    param.cancelScheduledValues(now);
    param.setValueAtTime(safeCurrent, now);
    param.setTargetAtTime(target, now, timeConstant);
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicEnabled && (this.nextNoteTime < ctx.currentTime - 0.05 || this.nextNoteTime > ctx.currentTime + 0.8)) {
      this.nextNoteTime = ctx.currentTime + 0.04;
    }
    if (ctx.state === 'running' && this.musicEnabled) {
      this.scheduleLoop();
    }
  }

  /**
   * Ensures background OST stays alive during gameplay key combos (e.g. Shift+W sprint)
   * without restarting or glitching active playback.
   */
  public keepAlive() {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicEnabled || !this.musicAllowed || this.muted) return;
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      this.unlock();
      return;
    }
    if (this.schedulerId === null) {
      this.schedulerId = window.setInterval(() => this.scheduleLoop(), 25);
    }
    if (this.musicBus && this.switchFadeTimeout === null && this.musicBus.gain.value < 0.05) {
      this.rampGain(this.musicBus.gain, 0.36, 0.06);
    }
    if (ctx.state === 'running') {
      this.scheduleLoop();
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.rampGain(this.masterGain.gain, muted ? 0 : 0.72, 0.03);
      if (!muted) {
        // Prevent catching up on missed steps while muted (eliminates burst glitches!)
        this.nextNoteTime = this.ctx.currentTime + 0.04;
        this.scheduleLoop();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicAllowed(allowed: boolean) {
    this.musicAllowed = allowed;
    if (this.musicBus && this.ctx) {
      this.rampGain(this.musicBus.gain, allowed && this.musicEnabled ? 0.36 : 0, 0.06);
      if (allowed && this.musicEnabled) {
        this.nextNoteTime = this.ctx.currentTime + 0.04;
        this.scheduleLoop();
      }
    }
  }

  public isMusicAllowed(): boolean {
    return this.musicAllowed;
  }

  public setTrack(track: OstTrackId, options: { immediate?: boolean } = {}) {
    const hasPendingSwitch = this.switchFadeTimeout !== null || this.pendingTrack !== null;
    if (this.currentTrack === track && !hasPendingSwitch) {
      return;
    }

    // Always cancel any pending crossfade timer (prevents returning to an old interior OST after exiting!)
    if (this.switchFadeTimeout !== null) {
      window.clearTimeout(this.switchFadeTimeout);
      this.switchFadeTimeout = null;
    }
    const token = ++this.trackChangeToken;

    // If caller requested the track that is already active while a different fade was pending, restore immediately
    if (this.currentTrack === track) {
      this.pendingTrack = null;
      if (this.ctx && this.musicBus && this.musicEnabled && this.musicAllowed) {
        this.rampGain(this.musicBus.gain, 0.36, 0.05);
        this.nextNoteTime = this.ctx.currentTime + 0.03;
        this.scheduleLoop();
      }
      return;
    }

    if (!this.ctx || !this.musicBus || !this.musicEnabled) {
      const oldBus = this.trackBus;
      this.currentTrack = track;
      this.pendingTrack = null;
      this.stepIndex = 0;
      if (this.ctx && this.musicBus) {
        this.retireTrackBus(oldBus, 0.02);
        this.trackBus = this.createFreshTrackBus();
        this.nextNoteTime = this.ctx.currentTime + 0.03;
      }
      return;
    }

    // Immediately silence & retire the previous track's AudioNodes so zero old room chords ring outside
    const oldBus = this.trackBus;
    this.retireTrackBus(oldBus, options.immediate ? 0.02 : 0.045);
    this.trackBus = this.createFreshTrackBus();

    if (options.immediate) {
      this.currentTrack = track;
      this.pendingTrack = null;
      this.stepIndex = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.025;
      if (this.musicEnabled && this.musicAllowed) {
        this.rampGain(this.musicBus.gain, 0.36, 0.04);
        this.scheduleLoop();
      }
      return;
    }

    this.pendingTrack = track;
    this.rampGain(this.musicBus.gain, 0.001, 0.04);

    this.switchFadeTimeout = window.setTimeout(() => {
      if (token !== this.trackChangeToken) return;
      this.switchFadeTimeout = null;
      this.currentTrack = track;
      this.pendingTrack = null;
      this.stepIndex = 0;
      if (this.ctx && this.musicBus) {
        this.nextNoteTime = this.ctx.currentTime + 0.025;
        if (this.musicEnabled && this.musicAllowed) {
          this.rampGain(this.musicBus.gain, 0.36, 0.05);
          this.scheduleLoop();
        } else {
          this.rampGain(this.musicBus.gain, 0, 0.04);
        }
      }
    }, 65);
  }

  public getTrack(): OstTrackId {
    return this.currentTrack;
  }

  public getActiveOrPendingTrack(): OstTrackId {
    return this.pendingTrack ?? this.currentTrack;
  }

  public startMusic() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicEnabled = true;
    if (this.musicBus) {
      this.rampGain(this.musicBus.gain, this.musicAllowed ? 0.36 : 0, 0.08);
    }
    // Always re-anchor nextNoteTime when starting/resuming so stale timestamps never burst
    this.nextNoteTime = ctx.currentTime + 0.05;
    if (this.schedulerId === null) {
      this.schedulerId = window.setInterval(() => this.scheduleLoop(), 25);
    }
    this.scheduleLoop();
  }

  public pauseMusic() {
    this.musicEnabled = false;
    if (this.switchFadeTimeout !== null) {
      window.clearTimeout(this.switchFadeTimeout);
      this.switchFadeTimeout = null;
    }
    if (this.musicBus && this.ctx) {
      this.rampGain(this.musicBus.gain, 0, 0.06);
    }
  }

  public stopAll() {
    this.musicEnabled = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.switchFadeTimeout !== null) {
      window.clearTimeout(this.switchFadeTimeout);
      this.switchFadeTimeout = null;
    }
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private cleanupNodes(source: AudioScheduledSourceNode, nodes: AudioNode[]) {
    source.onended = () => {
      try {
        source.disconnect();
        for (const n of nodes) n.disconnect();
      } catch {
        // ignore already-disconnected nodes
      }
    };
  }

  private cleanupGroup(sources: AudioScheduledSourceNode[], sharedNodes: AudioNode[]) {
    let remaining = sources.length;
    for (const source of sources) {
      source.onended = () => {
        try {
          source.disconnect();
        } catch {
          // ignore already-disconnected nodes
        }
        remaining -= 1;
        if (remaining <= 0) {
          for (const n of sharedNodes) {
            try {
              n.disconnect();
            } catch {
              // ignore already-disconnected nodes
            }
          }
        }
      };
    }
  }

  private scheduleLoop() {
    if (!this.ctx || !this.musicEnabled || !this.musicAllowed || this.muted) return;
    // Never schedule ahead while AudioContext is suspended/interrupted (prevents glitch bursts on resume)
    if (this.ctx.state !== 'running') {
      if (!this.resumePromise) {
        this.ensureContext();
      }
      return;
    }

    try {
      // Self-heal musicBus gain if it ever dipped without an active track crossfade
      if (this.musicBus && this.switchFadeTimeout === null && this.musicBus.gain.value < 0.05) {
        this.rampGain(this.musicBus.gain, 0.36, 0.06);
      }

      const now = this.ctx.currentTime;
      // If tab was throttled/backgrounded or clock drifted behind, re-anchor instead of bursting
      if (this.nextNoteTime < now - 0.15 || this.nextNoteTime > now + 0.8) {
        this.nextNoteTime = now + 0.04;
      }

      const trackDef = TRACK_DATA[this.currentTrack];
      const stepDuration = 60 / trackDef.bpm / 4; // 16th-note resolution
      const lookahead = 0.3;
      let scheduled = 0;

      while (this.nextNoteTime < now + lookahead && scheduled < 12) {
        const noteTime = Math.max(now + 0.008, this.nextNoteTime);
        const step = this.stepIndex % 32;
        this.triggerTrackStep(trackDef, step, noteTime, stepDuration);
        this.nextNoteTime = noteTime + stepDuration;
        this.stepIndex++;
        scheduled++;
      }
    } catch {
      if (this.ctx) {
        this.nextNoteTime = this.ctx.currentTime + 0.06;
      }
    }
  }

  private triggerTrackStep(
    track: TrackSequence,
    step: number,
    time: number,
    stepDur: number,
  ) {
    if (track.kick[step]) this.playKick(time);
    if (track.snare[step]) this.playSnare(time);
    if (track.hat[step] === 1) this.playHat(time, 0.045, 0.09);
    if (track.hat[step] === 2) this.playHat(time, 0.13, 0.12);

    const bassMidi = track.bass[step];
    if (bassMidi > 0) {
      this.playWarmBass(this.midiToFreq(bassMidi), time, stepDur * 1.75);
    }

    const chord = track.chords[step];
    if (chord && chord.length > 0) {
      for (const note of chord) {
        this.playEpChordNote(this.midiToFreq(note), time, stepDur * 6.8);
      }
    }

    const leadMidi = track.melody[step];
    if (leadMidi > 0) {
      this.playLeadMelody(this.midiToFreq(leadMidi), time, stepDur * 2.0, track.leadType);
    }
  }

  private playKick(time: number) {
    const dest = this.trackBus ?? this.musicBus;
    if (!this.ctx || !dest) return;
    const t = Math.max(this.ctx.currentTime + 0.002, time);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.11);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.42, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
    osc.connect(gain);
    gain.connect(dest);
    this.cleanupNodes(osc, [gain]);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  private playSnare(time: number) {
    const dest = this.trackBus ?? this.musicBus;
    if (!this.ctx || !dest || !this.noiseBuffer) return;
    const t = Math.max(this.ctx.currentTime + 0.002, time);
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(205, t);
    osc.frequency.exponentialRampToValueAtTime(112, t + 0.08);
    oscGain.gain.setValueAtTime(0.001, t);
    oscGain.gain.linearRampToValueAtTime(0.19, t + 0.004);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(oscGain);
    oscGain.connect(dest);
    this.cleanupNodes(osc, [oscGain]);
    osc.start(t);
    osc.stop(t + 0.12);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2300;
    filter.Q.value = 0.85;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, t);
    nGain.gain.linearRampToValueAtTime(0.17, t + 0.004);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    this.cleanupNodes(noise, [filter, nGain]);
    noise.start(t);
    noise.stop(t + 0.16);
  }

  private playHat(time: number, dur: number, vol: number) {
    const dest = this.trackBus ?? this.musicBus;
    if (!this.ctx || !dest || !this.noiseBuffer) return;
    const t = Math.max(this.ctx.currentTime + 0.002, time);
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7400;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(dest);
    this.cleanupNodes(noise, [hp, gain]);
    noise.start(t);
    noise.stop(t + dur + 0.01);
  }

  private playWarmBass(freq: number, time: number, dur: number) {
    const dest = this.trackBus ?? this.musicBus;
    if (!this.ctx || !dest) return;
    const t = Math.max(this.ctx.currentTime + 0.002, time);
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    sub.frequency.setValueAtTime(freq, t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, t);
    filter.frequency.exponentialRampToValueAtTime(210, t + dur);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    this.cleanupGroup([osc, sub], [filter, gain]);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.02);
    sub.stop(t + dur + 0.02);
  }

  private playEpChordNote(freq: number, time: number, dur: number) {
    const dest = this.trackBus ?? this.musicBus;
    if (!this.ctx || !dest) return;
    const t = Math.max(this.ctx.currentTime + 0.002, time);
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 2, t);
    osc2.detune.value = 4;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1750, t);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.05, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    this.cleanupGroup([osc1, osc2], [filter, gain]);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
  }

  private playLeadMelody(
    freq: number,
    time: number,
    dur: number,
    leadType: 'bell' | 'synth' | 'marimba',
  ) {
    const dest = this.trackBus ?? this.musicBus;
    if (!this.ctx || !dest) return;
    const t = Math.max(this.ctx.currentTime + 0.002, time);
    const carrier = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    carrier.type = leadType === 'synth' ? 'triangle' : 'sine';
    overtone.type = 'sine';
    carrier.frequency.setValueAtTime(freq, t);
    overtone.frequency.setValueAtTime(leadType === 'bell' ? freq * 3 : freq * 2, t);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(leadType === 'marimba' ? 0.2 : 0.12, t);
    overGain.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.45);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, t);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    carrier.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    this.cleanupGroup([carrier, overtone], [overGain, filter, gain]);

    carrier.start(t);
    overtone.start(t);
    carrier.stop(t + dur + 0.03);
    overtone.stop(t + dur + 0.03);
  }

  // Nintendo-styled UI & World Interaction SFX
  public playUiClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.055);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playUiBack() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playInteractChime() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const t = ctx.currentTime + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupNodes(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playCoinPickup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.setValueAtTime(1318.51, now + 0.06);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playJump() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.12);
    gain.gain.setValueAtTime(0.19, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBump() {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
      const now = ctx.currentTime + 0.002;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      this.cleanupNodes(osc, [gain]);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {
      // Never allow SFX errors to interrupt background OST
    }
  }

  public playItemAction(kind: 'sip' | 'eat' | 'shutter' | 'strum' | 'bounce' | 'toggle') {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (kind === 'strum') {
      [261.63, 329.63, 392.0, 493.88].forEach((freq, i) => {
        const t = now + i * 0.032;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(gain);
        gain.connect(this.sfxBus!);
        this.cleanupNodes(osc, [gain]);
        osc.start(t);
        osc.stop(t + 0.45);
      });
      return;
    }
    if (kind === 'shutter' && this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      noise.connect(gain);
      gain.connect(this.sfxBus);
      this.cleanupNodes(noise, [gain]);
      noise.start(now);
      noise.stop(now + 0.07);
      return;
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startF = kind === 'sip' ? 420 : kind === 'eat' ? 300 : kind === 'bounce' ? 180 : 520;
    const endF = kind === 'sip' ? 760 : kind === 'eat' ? 480 : kind === 'bounce' ? 410 : 690;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + 0.14);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playDoorTransition() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const notes = [440, 554.37, 659.25];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupNodes(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playDoorLocked() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    // Double metallic padlock rattle + low closed tone
    [0, 0.09].forEach((offset, idx) => {
      const t = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 190 : 145, t);
      osc.frequency.exponentialRampToValueAtTime(92, t + 0.075);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupNodes(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  }

  public playPurchaseFanfare() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupNodes(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playDialogueBlip() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 + Math.random() * 90, now);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playLandStomp(impact = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const amp = Math.max(0.4, Math.min(1.3, impact));
    // Sub-bass stomp thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(118 * (0.9 + amp * 0.1), now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    gain.gain.setValueAtTime(0.28 * amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.17);

    // Filtered heel scrape noise
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.14 * amp, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxBus);
      this.cleanupNodes(noise, [filter, nGain]);
      noise.start(now);
      noise.stop(now + 0.12);
    }
  }

  public playFootstep(_sprinting = false) {
    // Footstep audio bypassed to ensure background music playback remains 100% glitch-free during walk/run/sprint.
  }

  public playLaugh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const notes = [520, 620, 560, 680, 600];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.05);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupNodes(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  public playCry() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const phrases = [
      { f: 520, end: 360, off: 0, dur: 0.24 },
      { f: 460, end: 310, off: 0.26, dur: 0.26 },
      { f: 410, end: 260, off: 0.54, dur: 0.3 },
    ];
    phrases.forEach((p) => {
      const t = ctx.currentTime + p.off;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.f, t);
      osc.frequency.exponentialRampToValueAtTime(p.end, t + p.dur);
      lfo.frequency.setValueAtTime(11, t);
      lfoGain.gain.setValueAtTime(14, t);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + p.dur);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupNodes(osc, [lfoGain, gain]);
      lfo.start(t);
      lfo.stop(t + p.dur + 0.02);
      osc.start(t);
      osc.stop(t + p.dur + 0.02);
    });
  }

  public playGasp() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.14);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playScream() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(820, now + 0.42);
    lfo.frequency.setValueAtTime(18, now);
    lfoGain.gain.setValueAtTime(28, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.value = 1.2;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [lfoGain, filter, gain]);
    lfo.start(now);
    lfo.stop(now + 0.47);
    osc.start(now);
    osc.stop(now + 0.47);
  }

  public playAngryGrowl() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(98, now + 0.22);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [filter, gain]);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playYawn() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.42);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playSleepSnore() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    [0, 0.72].forEach((offset) => {
      const t = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115, t);
      osc.frequency.exponentialRampToValueAtTime(78, t + 0.48);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupNodes(osc, [filter, gain]);
      osc.start(t);
      osc.stop(t + 0.54);
    });
  }

  public playSparkle() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    [659.25, 880, 1046.5, 1318.5].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupNodes(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public playExpressionSound(expressionIndex: number) {
    if (expressionIndex === 29 || expressionIndex === 3 || expressionIndex === 9 || expressionIndex === 37) {
      this.playCry();
    } else if (expressionIndex === 30 || expressionIndex === 39 || expressionIndex === 7 || expressionIndex === 11) {
      this.playLaugh();
    } else if (expressionIndex === 2 || expressionIndex === 8 || expressionIndex === 18 || expressionIndex === 32) {
      this.playAngryGrowl();
    } else if (expressionIndex === 36 || expressionIndex === 10) {
      this.playScream();
    } else if (expressionIndex === 4 || expressionIndex === 35) {
      this.playGasp();
    } else if (expressionIndex === 33) {
      this.playSleepSnore();
    } else if (expressionIndex === 44 || expressionIndex === 5) {
      this.playYawn();
    } else if (expressionIndex === 19 || expressionIndex === 40 || expressionIndex === 43) {
      this.playSparkle();
    } else {
      this.playUiClick();
    }
  }

  public playCameraShutter() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    // Crisp mechanical shutter click + soft flash chime
    const clickBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate);
    const data = clickBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const env = Math.exp(-i / (ctx.sampleRate * 0.012));
      data[i] = (Math.random() * 2 - 1) * env * 0.65;
    }
    const noise1 = ctx.createBufferSource();
    noise1.buffer = clickBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(1.4, now);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.32, now);
    noise1.connect(filter);
    filter.connect(g1);
    g1.connect(this.sfxBus);
    this.cleanupNodes(noise1, [filter, g1]);
    noise1.start(now);

    const osc = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1174.66, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(1567.98, now + 0.14);
    g2.gain.setValueAtTime(0.08, now + 0.045);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g2);
    g2.connect(this.sfxBus);
    this.cleanupNodes(osc, [g2]);
    osc.start(now + 0.045);
    osc.stop(now + 0.24);
  }
}

interface TrackSequence {
  bpm: number;
  leadType: 'bell' | 'synth' | 'marimba';
  kick: number[];
  snare: number[];
  hat: number[];
  bass: number[];
  melody: number[];
  chords: Record<number, number[]>;
}

const TRACK_DATA: Record<OstTrackId, TrackSequence> = {
  title: {
    bpm: 122,
    leadType: 'bell',
    kick:  [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,0,1,0, 1,0,0,1, 0,0,1,0, 1,0,1,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,0,1,1, 2,0,1,0, 1,0,1,1, 2,0,1,0, 1,0,1,1, 2,0,1,0, 1,1,2,0, 1,1,1,1],
    bass:  [48,0,55,0, 48,0,52,0, 45,0,52,0, 45,0,48,0, 41,0,48,0, 41,0,45,0, 43,0,50,0, 55,0,50,0],
    melody:[72,0,76,79, 84,0,83,0, 79,0,76,0, 72,0,74,0, 76,0,77,79, 81,0,79,0, 74,0,79,0, 83,0,84,0],
    chords: {
      0: [60, 64, 67, 71],
      8: [57, 60, 64, 67],
      16: [53, 57, 60, 64],
      24: [55, 59, 62, 67],
    },
  },
  plaza: {
    bpm: 112,
    leadType: 'marimba',
    kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0, 1,0,0,1, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,0,1,0, 1,0,2,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,2,0, 1,0,1,0, 1,1,1,0],
    bass:  [48,0,0,48, 0,0,50,0, 52,0,0,52, 0,0,48,0, 45,0,0,45, 0,0,47,0, 43,0,0,43, 0,47,50,0],
    melody:[72,0,76,0, 79,0,0,76, 74,0,72,0, 69,0,0,0, 72,0,74,0, 76,0,79,0, 84,0,0,81, 79,0,0,0],
    chords: {
      0: [60, 64, 67, 71],
      8: [62, 65, 69, 72],
      16: [57, 60, 64, 67],
      24: [55, 59, 62, 67],
    },
  },
  skyline: {
    bpm: 118,
    leadType: 'synth',
    kick:  [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,0,0, 1,0,0,1, 0,0,1,0, 1,0,0,0, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,1],
    hat:   [1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,0, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,1,1],
    bass:  [45,0,48,0, 52,0,0,45, 43,0,47,0, 50,0,0,43, 41,0,45,0, 48,0,0,41, 43,0,47,0, 50,0,55,0],
    melody:[76,0,0,79, 81,0,79,0, 74,0,0,76, 79,0,0,0, 72,0,76,0, 79,0,83,0, 81,0,79,0, 76,0,74,0],
    chords: {
      0: [57, 60, 64, 67],
      8: [55, 59, 62, 67],
      16: [53, 57, 60, 64],
      24: [55, 59, 62, 65],
    },
  },
  home: {
    bpm: 92,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,2,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,2,0, 1,0,1,0],
    bass:  [48,0,0,0, 55,0,0,0, 50,0,0,0, 55,0,0,0, 45,0,0,0, 52,0,0,0, 43,0,0,0, 50,0,0,0],
    melody:[76,0,0,79, 0,0,74,0, 72,0,0,0, 0,0,67,0, 72,0,0,74, 0,0,76,0, 79,0,0,0, 74,0,0,0],
    chords: {
      0: [60, 64, 67, 71],
      8: [62, 65, 69, 72],
      16: [57, 60, 64, 67],
      24: [55, 59, 62, 67],
    },
  },
  market: {
    bpm: 106,
    leadType: 'bell',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,1, 1,0,2,0, 1,0,2,0, 1,0,2,0, 1,1,2,0],
    bass:  [46,0,0,46, 0,46,53,0, 48,0,0,48, 0,48,55,0, 44,0,0,44, 0,44,51,0, 43,0,0,43, 0,46,50,0],
    melody:[74,0,77,0, 81,0,77,0, 79,0,74,0, 72,0,0,0, 70,0,74,0, 77,0,82,0, 81,0,79,0, 77,0,74,0],
    chords: {
      0: [58, 62, 65, 69],
      8: [60, 63, 67, 70],
      16: [56, 60, 63, 67],
      24: [55, 58, 62, 65],
    },
  },
  kfc_crispy: {
    bpm: 120,
    leadType: 'synth',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,1,2,0, 1,1,2,0, 1,1,2,0, 1,1,2,1, 1,1,2,0, 1,1,2,0, 1,1,2,0, 1,1,1,1],
    bass:  [43,0,50,0, 43,0,50,0, 48,0,55,0, 48,0,55,0, 45,0,52,0, 45,0,52,0, 50,0,57,0, 50,0,55,0],
    melody:[79,0,79,76, 74,0,76,79, 84,0,83,0, 79,0,0,0, 81,0,79,76, 74,0,71,0, 74,0,76,0, 79,0,0,0],
    chords: {
      0: [55, 59, 62, 67],
      8: [60, 64, 67, 72],
      16: [57, 60, 64, 69],
      24: [50, 57, 62, 66],
    },
  },
  muji_minimal: {
    bpm: 86,
    leadType: 'marimba',
    kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    bass:  [53,0,0,0, 0,0,0,0, 52,0,0,0, 0,0,0,0, 50,0,0,0, 0,0,0,0, 48,0,0,0, 0,0,0,0],
    melody:[77,0,0,0, 72,0,74,0, 76,0,0,0, 79,0,0,0, 74,0,0,0, 72,0,69,0, 67,0,0,0, 72,0,0,0],
    chords: {
      0: [65, 69, 72, 76],
      8: [64, 67, 71, 74],
      16: [62, 65, 69, 72],
      24: [60, 64, 67, 71],
    },
  },
  bigc_super: {
    bpm: 124,
    leadType: 'marimba',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,1, 1,0,2,0, 1,0,2,0, 1,0,2,0, 1,1,2,0],
    bass:  [53,0,53,0, 55,0,57,0, 58,0,58,0, 55,0,53,0, 50,0,50,0, 53,0,55,0, 48,0,52,0, 55,0,53,0],
    melody:[77,0,81,0, 84,0,81,0, 82,0,79,0, 77,0,74,0, 77,0,79,0, 81,0,84,0, 86,0,84,0, 81,0,77,0],
    chords: {
      0: [65, 69, 72],
      8: [58, 62, 65],
      16: [62, 65, 69],
      24: [60, 64, 67],
    },
  },
  krungsri_lounge: {
    bpm: 98,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    snare: [0,0,0,1, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,0,1, 0,0,1,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,1],
    bass:  [50,0,0,50, 0,0,55,0, 52,0,0,52, 0,0,57,0, 45,0,0,45, 0,0,50,0, 43,0,0,43, 0,0,48,0],
    melody:[74,0,0,76, 79,0,0,0, 81,0,79,0, 76,0,0,0, 74,0,71,0, 69,0,74,0, 76,0,0,74, 71,0,0,0],
    chords: {
      0: [62, 65, 69, 72],
      8: [64, 67, 71, 74],
      16: [57, 60, 64, 67],
      24: [55, 59, 62, 66],
    },
  },
  cafe_amazon: {
    bpm: 90,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,0,1, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,0,1, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,2,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,2,0, 1,0,1,0],
    bass:  [44,0,0,0, 51,0,0,0, 46,0,0,0, 53,0,0,0, 41,0,0,0, 48,0,0,0, 43,0,0,0, 50,0,0,0],
    melody:[75,0,0,77, 0,0,79,0, 75,0,0,0, 72,0,0,0, 70,0,72,0, 75,0,77,0, 79,0,0,75, 72,0,0,0],
    chords: {
      0: [56, 60, 63, 67],
      8: [58, 62, 65, 69],
      16: [53, 56, 60, 63],
      24: [55, 58, 62, 65],
    },
  },
  shwapno_mart: {
    bpm: 116,
    leadType: 'marimba',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0, 1,0,1,0, 2,1,1,0],
    bass:  [48,0,55,0, 50,0,57,0, 52,0,59,0, 53,0,60,0, 55,0,62,0, 53,0,60,0, 50,0,57,0, 43,0,50,0],
    melody:[72,74,76,0, 79,0,76,0, 77,0,76,0, 74,0,0,0, 76,79,81,0, 84,0,81,0, 79,0,76,0, 74,0,72,0],
    chords: {
      0: [60, 64, 67],
      8: [65, 69, 72],
      16: [55, 59, 62],
      24: [60, 64, 67],
    },
  },
  artisan_runway: {
    bpm: 122,
    leadType: 'synth',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,0],
    hat:   [1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1],
    bass:  [45,0,45,0, 0,48,0,52, 41,0,41,0, 0,45,0,48, 43,0,43,0, 0,47,0,50, 40,0,40,0, 0,44,0,47],
    melody:[81,0,84,0, 83,0,81,0, 77,0,81,0, 79,0,0,0, 79,0,83,0, 81,0,79,0, 76,0,79,0, 76,0,74,0],
    chords: {
      0: [57, 60, 64, 69],
      8: [53, 57, 60, 65],
      16: [55, 59, 62, 67],
      24: [52, 56, 59, 64],
    },
  },
  tilottoma_spa: {
    bpm: 84,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    bass:  [48,0,0,0, 0,0,0,0, 45,0,0,0, 0,0,0,0, 41,0,0,0, 0,0,0,0, 43,0,0,0, 0,0,0,0],
    melody:[79,0,0,0, 0,0,76,0, 72,0,0,0, 0,0,74,0, 76,0,0,0, 0,0,79,0, 84,0,0,0, 0,0,79,0],
    chords: {
      0: [60, 67, 71, 74],
      8: [57, 64, 67, 72],
      16: [53, 60, 64, 69],
      24: [55, 62, 67, 71],
    },
  },
  hospital_care: {
    bpm: 78,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    bass:  [41,0,0,0, 48,0,0,0, 43,0,0,0, 50,0,0,0, 45,0,0,0, 52,0,0,0, 48,0,0,0, 55,0,0,0],
    melody:[77,0,0,76, 72,0,0,0, 74,0,0,76, 79,0,0,0, 81,0,0,79, 76,0,0,0, 74,0,72,0, 76,0,0,0],
    chords: {
      0: [53, 57, 60, 64],
      8: [55, 59, 62, 67],
      16: [57, 60, 64, 67],
      24: [60, 64, 67, 71],
    },
  },
  mosque_peace: {
    bpm: 74,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    bass:  [50,0,0,0, 0,0,0,0, 50,0,0,0, 0,0,0,0, 53,0,0,0, 0,0,0,0, 52,0,0,0, 50,0,0,0],
    melody:[74,0,75,0, 78,0,79,0, 81,0,79,0, 78,0,75,0, 74,0,78,0, 81,0,82,0, 81,0,78,0, 75,0,74,0],
    chords: {
      0: [50, 57, 62, 66],
      8: [50, 58, 62, 67],
      16: [53, 58, 65, 69],
      24: [52, 57, 64, 67],
    },
  },
  mandir_devotion: {
    bpm: 88,
    leadType: 'marimba',
    kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0],
    bass:  [48,0,0,0, 55,0,0,0, 48,0,0,0, 55,0,0,0, 50,0,0,0, 57,0,0,0, 48,0,0,0, 55,0,0,0],
    melody:[72,74,76,0, 79,0,81,0, 84,0,81,0, 79,0,76,0, 74,0,76,0, 79,0,76,0, 74,0,72,0, 67,0,72,0],
    chords: {
      0: [60, 67, 72],
      8: [60, 64, 67, 72],
      16: [62, 69, 74],
      24: [55, 62, 67],
    },
  },
  shinto_shrine: {
    bpm: 82,
    leadType: 'marimba',
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    hat:   [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,1,0],
    bass:  [45,0,0,0, 52,0,0,0, 43,0,0,0, 50,0,0,0, 45,0,0,0, 52,0,0,0, 40,0,0,0, 47,0,0,0],
    melody:[76,0,74,0, 71,0,69,0, 74,0,76,0, 81,0,0,0, 83,0,81,0, 76,0,74,0, 71,0,69,0, 76,0,0,0],
    chords: {
      0: [57, 64, 69],
      8: [55, 62, 67],
      16: [57, 62, 69],
      24: [52, 59, 64],
    },
  },
  church_hymn: {
    bpm: 76,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    bass:  [48,0,0,0, 0,0,0,0, 41,0,0,0, 0,0,0,0, 43,0,0,0, 0,0,0,0, 48,0,0,0, 0,0,0,0],
    melody:[72,0,0,0, 76,0,0,0, 77,0,0,0, 76,0,0,0, 74,0,0,0, 71,0,0,0, 72,0,0,0, 0,0,0,0],
    chords: {
      0: [60, 64, 67, 72],
      8: [53, 60, 65, 69],
      16: [55, 59, 62, 67],
      24: [60, 64, 67, 72],
    },
  },
  bangabazar_folk: {
    bpm: 126,
    leadType: 'marimba',
    kick:  [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0, 1,0,1,0, 1,0,1,0],
    snare: [0,0,1,0, 0,1,0,0, 0,0,1,0, 0,1,0,1, 0,0,1,0, 0,1,0,0, 0,0,1,0, 0,1,0,1],
    hat:   [1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1],
    bass:  [50,0,57,0, 50,0,57,0, 53,0,60,0, 55,0,62,0, 50,0,57,0, 53,0,60,0, 55,0,57,0, 50,0,50,0],
    melody:[74,0,77,79, 81,0,79,77, 74,0,72,74, 77,0,79,0, 81,0,84,81, 79,0,77,74, 76,0,74,72, 74,0,0,0],
    chords: {
      0: [62, 65, 69],
      8: [53, 57, 60],
      16: [55, 58, 62],
      24: [57, 60, 64],
    },
  },
  fuchka_street: {
    bpm: 128,
    leadType: 'synth',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,0],
    hat:   [1,1,2,0, 1,1,2,0, 1,1,2,0, 1,1,2,1, 1,1,2,0, 1,1,2,0, 1,1,2,0, 1,1,2,1],
    bass:  [48,0,60,0, 50,0,62,0, 52,0,64,0, 55,0,67,0, 53,0,65,0, 50,0,62,0, 55,0,67,0, 48,0,60,0],
    melody:[79,84,0,81, 79,0,76,74, 72,0,76,79, 84,0,0,0, 81,84,0,86, 84,0,81,79, 76,0,74,72, 74,0,72,0],
    chords: {
      0: [60, 64, 67],
      8: [64, 67, 71],
      16: [65, 69, 72],
      24: [55, 59, 62],
    },
  },
  chai_adda: {
    bpm: 94,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    hat:   [1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0],
    bass:  [43,0,0,50, 0,0,47,0, 48,0,0,55, 0,0,52,0, 45,0,0,52, 0,0,48,0, 50,0,0,57, 0,0,50,0],
    melody:[71,0,74,0, 76,0,0,74, 72,0,76,0, 79,0,0,0, 76,0,74,0, 72,0,71,0, 69,0,74,0, 71,0,0,0],
    chords: {
      0: [55, 59, 62, 66],
      8: [60, 64, 67, 71],
      16: [57, 60, 64, 69],
      24: [50, 57, 62, 66],
    },
  },
  book_library: {
    bpm: 80,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    bass:  [53,0,0,0, 60,0,0,0, 52,0,0,0, 59,0,0,0, 50,0,0,0, 57,0,0,0, 48,0,0,0, 55,0,0,0],
    melody:[77,0,81,0, 84,0,0,0, 83,0,79,0, 76,0,0,0, 74,0,77,0, 81,0,0,0, 79,0,76,0, 72,0,0,0],
    chords: {
      0: [65, 69, 72, 76],
      8: [64, 67, 71, 74],
      16: [62, 65, 69, 72],
      24: [60, 64, 67, 71],
    },
  },
  mishti_fest: {
    bpm: 114,
    leadType: 'marimba',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,0, 1,1,2,0],
    bass:  [55,0,55,0, 57,0,59,0, 60,0,60,0, 59,0,57,0, 53,0,53,0, 55,0,57,0, 55,0,52,0, 50,0,55,0],
    melody:[79,0,83,0, 86,0,83,0, 84,0,81,0, 79,0,76,0, 77,0,81,0, 84,0,81,0, 79,0,76,0, 74,0,79,0],
    chords: {
      0: [67, 71, 74],
      8: [60, 64, 67, 72],
      16: [65, 69, 72],
      24: [62, 67, 71],
    },
  },
  bakery_waltz: {
    bpm: 108,
    leadType: 'bell',
    kick:  [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    bass:  [48,0,0,0, 55,0,0,0, 55,0,0,0, 45,0,0,0, 52,0,0,0, 52,0,0,0, 41,0,0,0, 43,0,0,0],
    melody:[76,0,79,0, 84,0,0,0, 83,0,79,0, 81,0,0,0, 76,0,79,0, 77,0,76,0, 74,0,72,0, 74,0,79,0],
    chords: {
      0: [60, 64, 67],
      12: [57, 60, 64],
      24: [53, 57, 60],
      28: [55, 59, 62],
    },
  },
  cinema_premiere: {
    bpm: 110,
    leadType: 'synth',
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    bass:  [36,0,0,0, 48,0,0,0, 43,0,0,0, 40,0,0,0, 36,0,0,0, 48,0,0,0, 43,0,0,0, 47,0,0,0],
    melody:[72,0,0,0, 76,0,79,0, 84,0,0,0, 83,0,79,0, 76,0,0,0, 79,0,84,0, 88,0,86,0, 84,0,79,0],
    chords: {
      0: [60, 64, 67, 72],
      8: [60, 65, 69, 72],
      16: [62, 67, 71, 74],
      24: [59, 62, 67, 71],
    },
  },
  mylife_tv_news: {
    bpm: 124,
    leadType: 'synth',
    kick:  [1,0,0,1, 0,0,1,0, 1,0,0,0, 1,0,1,0, 1,0,0,1, 0,0,1,0, 1,0,1,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,1,1],
    bass:  [48,0,48,55, 0,0,50,0, 52,0,52,59, 0,0,55,0, 45,0,45,52, 0,0,48,0, 43,0,50,55, 0,0,50,0],
    melody:[79,0,84,0, 83,0,79,0, 76,0,79,83, 84,0,0,0, 81,0,84,0, 86,0,84,0, 79,0,83,0, 84,0,0,0],
    chords: {
      0: [60, 64, 67, 72],
      8: [57, 60, 64, 69],
      16: [53, 57, 60, 65],
      24: [55, 59, 62, 67],
    },
  },
  tech_hub_synth: {
    bpm: 122,
    leadType: 'bell',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,1, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,0],
    hat:   [1,1,2,0, 1,1,2,0, 1,1,2,0, 1,1,2,1, 1,1,2,0, 1,1,2,0, 1,1,2,0, 1,1,2,1],
    bass:  [45,0,52,0, 45,0,52,0, 48,0,55,0, 48,0,55,0, 41,0,48,0, 41,0,48,0, 43,0,50,0, 43,0,50,0],
    melody:[81,0,76,81, 84,0,79,0, 76,0,72,76, 79,0,84,0, 77,0,72,77, 81,0,76,0, 79,0,83,0, 81,0,76,0],
    chords: {
      0: [57, 64, 69, 72],
      8: [60, 67, 72, 76],
      16: [53, 60, 65, 69],
      24: [55, 62, 67, 71],
    },
  },
  music_cafe_jazz: {
    bpm: 96,
    leadType: 'marimba',
    kick:  [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,1,0, 0,0,1,0, 0,1,0,0],
    snare: [0,0,0,1, 0,0,1,0, 0,0,0,0, 1,0,0,1, 0,0,0,1, 0,0,1,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,1, 1,0,2,0, 1,0,2,0, 1,0,2,0, 1,1,2,0],
    bass:  [50,0,0,50, 0,0,57,0, 55,0,0,55, 0,0,50,0, 48,0,0,48, 0,0,55,0, 45,0,0,52, 0,0,50,0],
    melody:[74,0,77,0, 81,0,79,0, 76,0,0,74, 72,0,69,0, 72,0,76,0, 79,0,81,0, 77,0,74,0, 72,0,0,0],
    chords: {
      0: [62, 65, 69, 72],
      8: [55, 59, 62, 65],
      16: [60, 64, 67, 71],
      24: [57, 60, 64, 67],
    },
  },
  police_patrol: {
    bpm: 114,
    leadType: 'bell',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
    bass:  [43,0,43,0, 50,0,43,0, 41,0,41,0, 48,0,41,0, 45,0,45,0, 52,0,45,0, 43,0,50,0, 43,0,47,0],
    melody:[74,0,71,0, 67,0,71,0, 72,0,69,0, 65,0,69,0, 76,0,72,0, 69,0,72,0, 74,0,79,0, 74,0,0,0],
    chords: {
      0: [55, 59, 62, 67],
      8: [53, 57, 60, 65],
      16: [57, 60, 64, 69],
      24: [55, 59, 62, 67],
    },
  },
  school_days: {
    bpm: 112,
    leadType: 'marimba',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,1,0],
    bass:  [48,0,55,0, 52,0,55,0, 53,0,57,0, 55,0,59,0, 48,0,55,0, 52,0,55,0, 50,0,53,0, 55,0,48,0],
    melody:[72,0,76,0, 79,0,76,74, 72,0,74,0, 76,0,0,0, 77,0,76,0, 74,0,72,0, 74,0,79,0, 72,0,0,0],
    chords: {
      0: [60, 64, 67, 72],
      8: [65, 69, 72, 76],
      16: [62, 65, 69, 72],
      24: [55, 59, 62, 67],
    },
  },
  photo_studio: {
    bpm: 120,
    leadType: 'synth',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,1, 1,0,2,0, 1,0,2,0, 1,0,2,0, 1,1,2,1],
    bass:  [53,0,53,0, 57,0,60,0, 55,0,55,0, 59,0,62,0, 52,0,52,0, 55,0,59,0, 50,0,53,0, 55,0,57,0],
    melody:[77,0,81,0, 84,0,81,0, 79,0,83,0, 86,0,83,0, 76,0,79,0, 83,0,79,0, 77,0,81,0, 84,0,0,0],
    chords: {
      0: [65, 69, 72, 76],
      8: [67, 71, 74, 77],
      16: [64, 67, 71, 74],
      24: [62, 65, 69, 72],
    },
  },
};

export const switchAudio = new SwitchAudioEngine();
