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
  private sfxBus: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicAllowed = true;
  private musicEnabled = false;
  private currentTrack: OstTrackId = 'plaza';
  private stepIndex = 0;
  private schedulerId: number | null = null;
  private switchFadeTimeout: number | null = null;
  private nextNoteTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();

      // Master bus protected by a soft limiter so stacked chords/drums never clip or crackle
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -10;
      this.limiter.knee.value = 18;
      this.limiter.ratio.value = 6;
      this.limiter.attack.value = 0.005;
      this.limiter.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.limiter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicEnabled ? 0.36 : 0;

      // Subtle Switch-style spatial stereo echo on music bus
      this.delayNode = this.ctx.createDelay(0.5);
      this.delayNode.delayTime.value = 0.23;
      const delayFb = this.ctx.createGain();
      delayFb.gain.value = 0.16;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2400;
      this.delayNode.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(this.delayNode);
      delayFilter.connect(this.limiter);

      this.musicBus.connect(this.limiter);
      this.musicBus.connect(this.delayNode);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.5;
      this.sfxBus.connect(this.limiter);

      // White noise buffer for crisp snare & hi-hat drums
      const length = Math.floor(this.ctx.sampleRate * 0.45);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (this.ctx && this.musicEnabled && !this.muted) {
          this.nextNoteTime = this.ctx.currentTime + 0.06;
        }
      }).catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && this.musicEnabled && this.nextNoteTime < ctx.currentTime - 0.05) {
      this.nextNoteTime = ctx.currentTime + 0.06;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, now, 0.03);
      if (!muted) {
        // Prevent catching up on missed steps while muted (eliminates burst glitches!)
        this.nextNoteTime = now + 0.06;
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicAllowed(allowed: boolean) {
    this.musicAllowed = allowed;
    if (this.musicBus && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(allowed && this.musicEnabled ? 0.36 : 0, now, 0.06);
      if (allowed && this.musicEnabled) {
        this.nextNoteTime = now + 0.06;
      }
    }
  }

  public isMusicAllowed(): boolean {
    return this.musicAllowed;
  }

  public setTrack(track: OstTrackId) {
    if (this.currentTrack === track) return;
    if (this.switchFadeTimeout !== null) {
      window.clearTimeout(this.switchFadeTimeout);
      this.switchFadeTimeout = null;
    }

    if (!this.ctx || !this.musicBus || !this.musicEnabled) {
      this.currentTrack = track;
      this.stepIndex = 0;
      if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.06;
      return;
    }

    // Smooth dip-switch crossfade to avoid abrupt audio pops
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(0.001, now, 0.06);

    this.switchFadeTimeout = window.setTimeout(() => {
      this.switchFadeTimeout = null;
      this.currentTrack = track;
      this.stepIndex = 0;
      if (this.ctx && this.musicBus) {
        const t = this.ctx.currentTime;
        this.nextNoteTime = t + 0.06;
        if (this.musicEnabled) {
          this.musicBus.gain.cancelScheduledValues(t);
          this.musicBus.gain.setTargetAtTime(0.36, t, 0.08);
        }
      }
    }, 110);
  }

  public getTrack(): OstTrackId {
    return this.currentTrack;
  }

  public startMusic() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicEnabled = true;
    if (this.musicBus) {
      const now = ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(this.musicAllowed ? 0.36 : 0, now, 0.08);
    }
    // Always re-anchor nextNoteTime when starting/resuming so stale timestamps never burst
    this.nextNoteTime = ctx.currentTime + 0.06;
    if (this.schedulerId !== null) return;
    this.schedulerId = window.setInterval(() => this.scheduleLoop(), 35);
  }

  public pauseMusic() {
    this.musicEnabled = false;
    if (this.switchFadeTimeout !== null) {
      window.clearTimeout(this.switchFadeTimeout);
      this.switchFadeTimeout = null;
    }
    if (this.musicBus && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(0, now, 0.06);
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

  private scheduleLoop() {
    if (!this.ctx || !this.musicEnabled || !this.musicAllowed || this.muted) return;
    // Never schedule ahead while AudioContext is suspended (prevents massive glitch bursts on resume!)
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    // If tab was throttled/backgrounded or clock drifted behind, re-anchor instead of bursting
    if (this.nextNoteTime < now - 0.06 || this.nextNoteTime > now + 0.6) {
      this.nextNoteTime = now + 0.05;
    }

    const trackDef = TRACK_DATA[this.currentTrack];
    const stepDuration = 60 / trackDef.bpm / 4; // 16th-note resolution
    const lookahead = 0.14;
    let scheduled = 0;

    while (this.nextNoteTime < now + lookahead && scheduled < 6) {
      const step = this.stepIndex % 32;
      this.triggerTrackStep(trackDef, step, this.nextNoteTime, stepDuration);
      this.nextNoteTime += stepDuration;
      this.stepIndex++;
      scheduled++;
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
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.11);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.46, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.21);
    osc.connect(gain);
    gain.connect(this.musicBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  private playSnare(time: number) {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(205, time);
    osc.frequency.exponentialRampToValueAtTime(112, time + 0.08);
    oscGain.gain.setValueAtTime(0.001, time);
    oscGain.gain.linearRampToValueAtTime(0.2, time + 0.004);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(oscGain);
    oscGain.connect(this.musicBus);
    this.cleanupNodes(osc, [oscGain]);
    osc.start(time);
    osc.stop(time + 0.12);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2300;
    filter.Q.value = 0.85;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, time);
    nGain.gain.linearRampToValueAtTime(0.18, time + 0.004);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.musicBus);
    this.cleanupNodes(noise, [filter, nGain]);
    noise.start(time);
    noise.stop(time + 0.16);
  }

  private playHat(time: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7400;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicBus);
    this.cleanupNodes(noise, [hp, gain]);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  }

  private playWarmBass(freq: number, time: number, dur: number) {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    sub.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, time);
    filter.frequency.exponentialRampToValueAtTime(210, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.18, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    this.cleanupNodes(osc, [filter, gain]);
    this.cleanupNodes(sub, []);
    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.02);
    sub.stop(time + dur + 0.02);
  }

  private playEpChordNote(freq: number, time: number, dur: number) {
    if (!this.ctx || !this.musicBus) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);
    osc2.detune.value = 4;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1750, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.05, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    this.cleanupNodes(osc1, [filter, gain]);
    this.cleanupNodes(osc2, []);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  private playLeadMelody(
    freq: number,
    time: number,
    dur: number,
    leadType: 'bell' | 'synth' | 'marimba',
  ) {
    if (!this.ctx || !this.musicBus) return;
    const carrier = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    carrier.type = leadType === 'synth' ? 'triangle' : 'sine';
    overtone.type = 'sine';
    carrier.frequency.setValueAtTime(freq, time);
    overtone.frequency.setValueAtTime(leadType === 'bell' ? freq * 3 : freq * 2, time);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(leadType === 'marimba' ? 0.2 : 0.12, time);
    overGain.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.45);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.14, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    carrier.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    this.cleanupNodes(carrier, [filter, gain]);
    this.cleanupNodes(overtone, [overGain]);

    carrier.start(time);
    overtone.start(time);
    carrier.stop(time + dur + 0.03);
    overtone.stop(time + dur + 0.03);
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
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.12);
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

  public playFootstep(sprinting = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = sprinting ? 'triangle' : 'sine';
    const base = sprinting ? 128 : 96;
    osc.frequency.setValueAtTime(base + Math.random() * 20, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (sprinting ? 0.065 : 0.05));
    gain.gain.setValueAtTime(sprinting ? 0.14 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (sprinting ? 0.075 : 0.058));
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupNodes(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.08);

    // Subtle crisp shoe scrape texture
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(sprinting ? 1200 : 850, now);
      filter.Q.value = 1.4;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(sprinting ? 0.065 : 0.032, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxBus);
      this.cleanupNodes(noise, [filter, nGain]);
      noise.start(now);
      noise.stop(now + 0.05);
    }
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
};

export const switchAudio = new SwitchAudioEngine();
