import type { OstTrackId } from '../game/types';

/**
 * Nintendo Switch-styled multi-track procedural OST & UI SFX engine.
 * Combines punchy synthesized drums (Kick, Snare, Hi-Hat), warm analog-style bass,
 * electric-piano harmony chords, and expressive bell/marimba lead melodies—NOT 8-bit chiptune.
 */
class SwitchAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicEnabled = true;
  private currentTrack: OstTrackId = 'plaza';
  private stepIndex = 0;
  private schedulerId: number | null = null;
  private nextNoteTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicEnabled ? 0.42 : 0;

      // Subtle Switch-style spatial stereo echo on music bus
      this.delayNode = this.ctx.createDelay(0.5);
      this.delayNode.delayTime.value = 0.24;
      const delayFb = this.ctx.createGain();
      delayFb.gain.value = 0.22;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2600;
      this.delayNode.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(this.delayNode);
      delayFilter.connect(this.masterGain);

      this.musicBus.connect(this.masterGain);
      this.musicBus.connect(this.delayNode);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.55;
      this.sfxBus.connect(this.masterGain);

      // White noise buffer for crisp snare & hi-hat drums
      const length = this.ctx.sampleRate * 0.5;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setTrack(track: OstTrackId) {
    this.currentTrack = track;
    this.stepIndex = 0;
  }

  public getTrack(): OstTrackId {
    return this.currentTrack;
  }

  public startMusic() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicEnabled = true;
    if (this.musicBus) {
      this.musicBus.gain.setTargetAtTime(0.42, ctx.currentTime, 0.08);
    }
    if (this.schedulerId !== null) return;
    this.nextNoteTime = ctx.currentTime + 0.05;
    this.schedulerId = window.setInterval(() => this.scheduleLoop(), 30);
  }

  public pauseMusic() {
    this.musicEnabled = false;
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  public stopAll() {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private scheduleLoop() {
    if (!this.ctx || !this.musicEnabled || this.muted) return;
    const trackDef = TRACK_DATA[this.currentTrack];
    const stepDuration = 60 / trackDef.bpm / 4; // 16th-note resolution

    while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
      const step = this.stepIndex % 32;
      this.triggerTrackStep(trackDef, step, this.nextNoteTime, stepDuration);
      this.nextNoteTime += stepDuration;
      this.stepIndex++;
    }
  }

  private triggerTrackStep(
    track: TrackSequence,
    step: number,
    time: number,
    stepDur: number,
  ) {
    // 1. Drums (Kick, Snare, Closed/Open Hi-Hat)
    if (track.kick[step]) this.playKick(time);
    if (track.snare[step]) this.playSnare(time);
    if (track.hat[step] === 1) this.playHat(time, 0.045, 0.11);
    if (track.hat[step] === 2) this.playHat(time, 0.14, 0.15);

    // 2. Warm Switch Bassline
    const bassMidi = track.bass[step];
    if (bassMidi > 0) {
      this.playWarmBass(this.midiToFreq(bassMidi), time, stepDur * 1.8);
    }

    // 3. Electric-Piano / Pad Harmony Chords
    const chord = track.chords[step];
    if (chord && chord.length > 0) {
      for (const note of chord) {
        this.playEpChordNote(this.midiToFreq(note), time, stepDur * 7.2);
      }
    }

    // 4. Expressive Marimba / Bell-Synth Melody
    const leadMidi = track.melody[step];
    if (leadMidi > 0) {
      this.playLeadMelody(this.midiToFreq(leadMidi), time, stepDur * 2.1, track.leadType);
    }
  }

  private playKick(time: number) {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.11);
    gain.gain.setValueAtTime(0.55, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.23);
  }

  private playSnare(time: number) {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    // Snare body
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(115, time + 0.08);
    oscGain.gain.setValueAtTime(0.24, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(oscGain);
    oscGain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.12);

    // Crisp filtered snare rattle
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 0.8;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.24, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.musicBus);
    noise.start(time);
    noise.stop(time + 0.17);
  }

  private playHat(time: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicBus);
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
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.exponentialRampToValueAtTime(220, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.24, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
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
    filter.frequency.setValueAtTime(1900, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.075, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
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
    overGain.gain.setValueAtTime(leadType === 'marimba' ? 0.25 : 0.14, time);
    overGain.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.45);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.18, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    carrier.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);

    carrier.start(time);
    overtone.start(time);
    carrier.stop(time + dur + 0.03);
    overtone.stop(time + dur + 0.03);
  }

  // Nintendo-styled UI & World Interaction SFX
  public playUiClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.055);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playUiBack() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playInteractChime() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted) return;
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const t = ctx.currentTime + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playCoinPickup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.setValueAtTime(1318.51, now + 0.06);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playJump() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.12);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playDoorTransition() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted) return;
    const notes = [440, 554.37, 659.25];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playPurchaseFanfare() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playDialogueBlip() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 + Math.random() * 90, now);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.04);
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
};

export const switchAudio = new SwitchAudioEngine();
