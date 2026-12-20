import type {ResolvedSoundscapeId, SoundscapeId, ThemePreset} from '../types/livoxy';

export interface SoundscapePresetInfo {
  id: ResolvedSoundscapeId;
  title: string;
  subtitle: string;
  category: 'Nature' | 'Focus' | 'Cozy' | 'Calm';
  unlockRewardId?: string;
}

export const THEME_DEFAULT_SOUNDSCAPE: Record<ThemePreset, ResolvedSoundscapeId> = {
  balance: 'alpine_breeze',
  still: 'cedar_stream',
  ascend: 'brown_focus',
  noir: 'nocturnal_drone',
};

export const SOUNDSCAPE_CATALOG: SoundscapePresetInfo[] = [
  {
    id: 'alpine_breeze',
    title: 'Alpine Breeze',
    subtitle: 'Crisp mountain air & soft glass shimmer',
    category: 'Nature',
  },
  {
    id: 'soft_rain',
    title: 'Midnight Rain',
    subtitle: 'Steady window rainfall & gentle droplets',
    category: 'Nature',
  },
  {
    id: 'ocean_tide',
    title: 'Ocean Tide',
    subtitle: 'Slow rhythmic surf rolling onto shore',
    category: 'Nature',
  },
  {
    id: 'cedar_stream',
    title: 'Cedar Stream & Bowl',
    subtitle: 'Soft brook murmur & singing-bowl overtones',
    category: 'Calm',
  },
  {
    id: 'hearth_fire',
    title: 'Warm Hearth',
    subtitle: 'Cozy fireplace warmth with subtle crackles',
    category: 'Cozy',
  },
  {
    id: 'forest_dawn',
    title: 'Forest Dawn',
    subtitle: 'Gentle pine canopy breeze & morning air',
    category: 'Nature',
  },
  {
    id: 'coffeehouse',
    title: 'Quiet Study Cafe',
    subtitle: 'Soft warm room murmur for steady work',
    category: 'Cozy',
  },
  {
    id: 'brown_focus',
    title: 'Velvet Brown Focus',
    subtitle: 'Deep low-pass brown noise for flow state',
    category: 'Focus',
  },
  {
    id: 'binaural_alpha',
    title: 'Alpha Flow',
    subtitle: '10 Hz calm alpha stereo harmonics & air',
    category: 'Focus',
  },
  {
    id: 'nocturnal_drone',
    title: 'Nocturnal Resonance',
    subtitle: 'Deep meditative fifth-interval ambient pad',
    category: 'Calm',
  },
  {
    id: 'celestial_chimes',
    title: 'Celestial Chimes',
    subtitle: 'Reward unlock · Luminous glass harmonic bells',
    category: 'Calm',
    unlockRewardId: 'rew_sound_celestial',
  },
];

export const SOUNDSCAPE_META: Record<ResolvedSoundscapeId, SoundscapePresetInfo> =
  SOUNDSCAPE_CATALOG.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<ResolvedSoundscapeId, SoundscapePresetInfo>,
  );

export function resolveSoundscapeId(
  soundscapeId: SoundscapeId | undefined,
  preset: ThemePreset,
): ResolvedSoundscapeId {
  if (!soundscapeId || soundscapeId === 'match_theme') {
    return THEME_DEFAULT_SOUNDSCAPE[preset];
  }
  return SOUNDSCAPE_META[soundscapeId] ? soundscapeId : THEME_DEFAULT_SOUNDSCAPE[preset];
}

interface ActiveSoundscapeGraph {
  soundscapeId: ResolvedSoundscapeId;
  masterGain: GainNode;
  cleanup: () => void;
}

/**
 * 100% Procedural Web Audio API Engine (Zero external audio files, 100% offline-capable).
 * Provides refined micro-acoustics and 10 theme-independent generative looping soundscapes
 * plus live AnalyserNode frequency bands for the Zen Focus circular visualizer.
 */
class LivoxyAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private activeSoundscape: ActiveSoundscapeGraph | null = null;
  private sfxEnabled = true;
  private soundscapeVolume = 0.35;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.82;
      this.analyser.connect(this.ctx.destination);
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public setSoundscapeVolume(volume: number): void {
    this.soundscapeVolume = Math.max(0, Math.min(1, volume));
    if (this.activeSoundscape && this.ctx) {
      this.activeSoundscape.masterGain.gain.setTargetAtTime(
        this.soundscapeVolume * 0.42,
        this.ctx.currentTime,
        0.12,
      );
    }
  }

  public isSoundscapePlaying(): boolean {
    return this.activeSoundscape !== null;
  }

  public getActiveSoundscapeId(): ResolvedSoundscapeId | null {
    return this.activeSoundscape?.soundscapeId ?? null;
  }

  // ==================== REFINED UI MICRO-ACOUSTICS ====================

  public playTap(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playComplete(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25];
    notes.forEach((freq, i) => {
      const start = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playDefer(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(215, now + 0.14);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playThemeSwitch(preset: ThemePreset): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq: Record<ThemePreset, number> = {
      balance: 440,
      still: 396,
      ascend: 528,
      noir: 330,
    };
    const freq = baseFreq[preset];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playChime(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [440, 554.37, 659.25];
    chord.forEach((freq, i) => {
      const start = now + i * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.055, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  public playLevelUp(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      const start = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  }

  // ==================== 10 GENERATIVE INDEPENDENT SOUNDSCAPES ====================

  private createNoiseBuffer(ctx: AudioContext, color: 'pink' | 'brown' | 'white'): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (color === 'white') {
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.28;
      }
    } else if (color === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      }
    } else {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.153852;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  public startSoundscape(soundscapeId: ResolvedSoundscapeId): void {
    if (this.activeSoundscape?.soundscapeId === soundscapeId) return;
    this.stopSoundscape();

    const ctx = this.ensureContext();
    if (!ctx || !this.analyser) return;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(
      Math.max(0.02, this.soundscapeVolume * 0.42),
      ctx.currentTime + 0.85,
    );
    masterGain.connect(this.analyser);

    const stopNodes: Array<AudioScheduledSourceNode> = [];
    const intervals: number[] = [];

    switch (soundscapeId) {
      case 'alpine_breeze': {
        const noise = ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(ctx, 'pink');
        noise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 420;
        filter.Q.value = 0.9;

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.11;
        lfoGain.gain.value = 180;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        const pad = ctx.createOscillator();
        const padGain = ctx.createGain();
        pad.type = 'sine';
        pad.frequency.value = 196;
        padGain.gain.value = 0.055;

        noise.connect(filter);
        filter.connect(masterGain);
        pad.connect(padGain);
        padGain.connect(masterGain);

        noise.start();
        lfo.start();
        pad.start();
        stopNodes.push(noise, lfo, pad);
        break;
      }

      case 'soft_rain': {
        const rainNoise = ctx.createBufferSource();
        rainNoise.buffer = this.createNoiseBuffer(ctx, 'white');
        rainNoise.loop = true;

        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 500;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2600;

        const bedNoise = ctx.createBufferSource();
        bedNoise.buffer = this.createNoiseBuffer(ctx, 'pink');
        bedNoise.loop = true;
        const bedLp = ctx.createBiquadFilter();
        bedLp.type = 'lowpass';
        bedLp.frequency.value = 420;
        const bedGain = ctx.createGain();
        bedGain.gain.value = 0.45;

        rainNoise.connect(hp);
        hp.connect(lp);
        lp.connect(masterGain);

        bedNoise.connect(bedLp);
        bedLp.connect(bedGain);
        bedGain.connect(masterGain);

        rainNoise.start();
        bedNoise.start();
        stopNodes.push(rainNoise, bedNoise);

        const triggerDrop = () => {
          if (!this.ctx || !this.activeSoundscape) return;
          const t = this.ctx.currentTime;
          const drop = this.ctx.createOscillator();
          const dropGain = this.ctx.createGain();
          drop.type = 'sine';
          const base = 700 + Math.random() * 550;
          drop.frequency.setValueAtTime(base, t);
          drop.frequency.exponentialRampToValueAtTime(base * 0.55, t + 0.09);
          dropGain.gain.setValueAtTime(0.0001, t);
          dropGain.gain.linearRampToValueAtTime(0.024, t + 0.01);
          dropGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
          drop.connect(dropGain);
          dropGain.connect(masterGain);
          drop.start(t);
          drop.stop(t + 0.12);
        };
        intervals.push(window.setInterval(triggerDrop, 1150));
        break;
      }

      case 'ocean_tide': {
        const surf = ctx.createBufferSource();
        surf.buffer = this.createNoiseBuffer(ctx, 'pink');
        surf.loop = true;

        const surfFilter = ctx.createBiquadFilter();
        surfFilter.type = 'lowpass';
        surfFilter.frequency.value = 460;

        const waveGain = ctx.createGain();
        waveGain.gain.value = 0.65;

        const waveLfo = ctx.createOscillator();
        const waveAmp = ctx.createGain();
        const waveFreq = ctx.createGain();
        waveLfo.frequency.value = 0.09; // ~11s rolling ocean wave
        waveAmp.gain.value = 0.32;
        waveFreq.gain.value = 280;

        waveLfo.connect(waveAmp);
        waveAmp.connect(waveGain.gain);
        waveLfo.connect(waveFreq);
        waveFreq.connect(surfFilter.frequency);

        surf.connect(surfFilter);
        surfFilter.connect(waveGain);
        waveGain.connect(masterGain);

        surf.start();
        waveLfo.start();
        stopNodes.push(surf, waveLfo);
        break;
      }

      case 'cedar_stream': {
        const noise = ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(ctx, 'pink');
        noise.loop = true;

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 720;

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.18;
        lfoGain.gain.value = 220;
        lfo.connect(lfoGain);
        lfoGain.connect(lowpass.frequency);

        noise.connect(lowpass);
        lowpass.connect(masterGain);
        noise.start();
        lfo.start();
        stopNodes.push(noise, lfo);

        const triggerBowl = () => {
          if (!this.ctx || !this.activeSoundscape) return;
          const t = this.ctx.currentTime;
          const bowl = this.ctx.createOscillator();
          const overtone = this.ctx.createOscillator();
          const bowlGain = this.ctx.createGain();
          bowl.type = 'sine';
          overtone.type = 'sine';
          bowl.frequency.value = 264;
          overtone.frequency.value = 528.8;
          bowlGain.gain.setValueAtTime(0.0001, t);
          bowlGain.gain.linearRampToValueAtTime(0.065, t + 0.35);
          bowlGain.gain.exponentialRampToValueAtTime(0.0001, t + 4.8);
          bowl.connect(bowlGain);
          overtone.connect(bowlGain);
          bowlGain.connect(masterGain);
          bowl.start(t);
          overtone.start(t);
          bowl.stop(t + 5);
          overtone.stop(t + 5);
        };
        triggerBowl();
        intervals.push(window.setInterval(triggerBowl, 8500));
        break;
      }

      case 'hearth_fire': {
        const rumble = ctx.createBufferSource();
        rumble.buffer = this.createNoiseBuffer(ctx, 'brown');
        rumble.loop = true;
        const rumbleLp = ctx.createBiquadFilter();
        rumbleLp.type = 'lowpass';
        rumbleLp.frequency.value = 220;
        const rumbleGain = ctx.createGain();
        rumbleGain.gain.value = 0.85;

        rumble.connect(rumbleLp);
        rumbleLp.connect(rumbleGain);
        rumbleGain.connect(masterGain);
        rumble.start();
        stopNodes.push(rumble);

        const triggerCrackle = () => {
          if (!this.ctx || !this.activeSoundscape) return;
          const t = this.ctx.currentTime;
          const burst = this.ctx.createBufferSource();
          const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.03), this.ctx.sampleRate);
          const ch = buf.getChannelData(0);
          for (let i = 0; i < ch.length; i++) {
            ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.25));
          }
          burst.buffer = buf;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1200 + Math.random() * 2000;
          const g = this.ctx.createGain();
          g.gain.value = 0.14 + Math.random() * 0.14;
          burst.connect(bp);
          bp.connect(g);
          g.connect(masterGain);
          burst.start(t);
        };
        intervals.push(window.setInterval(() => {
          if (Math.random() > 0.32) triggerCrackle();
        }, 420));
        break;
      }

      case 'forest_dawn': {
        const canopy = ctx.createBufferSource();
        canopy.buffer = this.createNoiseBuffer(ctx, 'pink');
        canopy.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 980;
        bp.Q.value = 0.7;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 340;
        lfo.connect(lfoGain);
        lfoGain.connect(bp.frequency);

        const g = ctx.createGain();
        g.gain.value = 0.55;
        canopy.connect(bp);
        bp.connect(g);
        g.connect(masterGain);
        canopy.start();
        lfo.start();
        stopNodes.push(canopy, lfo);

        const triggerBird = () => {
          if (!this.ctx || !this.activeSoundscape) return;
          const t = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          const startFreq = 1650 + Math.random() * 650;
          osc.frequency.setValueAtTime(startFreq, t);
          osc.frequency.exponentialRampToValueAtTime(startFreq * 1.24, t + 0.08);
          osc.frequency.exponentialRampToValueAtTime(startFreq * 0.96, t + 0.18);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(0.022, t + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start(t);
          osc.stop(t + 0.25);
        };
        intervals.push(window.setInterval(() => {
          if (Math.random() > 0.45) triggerBird();
        }, 3600));
        break;
      }

      case 'coffeehouse': {
        const room = ctx.createBufferSource();
        room.buffer = this.createNoiseBuffer(ctx, 'pink');
        room.loop = true;
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.value = 540;
        f1.Q.value = 1.1;

        const warmth = ctx.createBufferSource();
        warmth.buffer = this.createNoiseBuffer(ctx, 'brown');
        warmth.loop = true;
        const f2 = ctx.createBiquadFilter();
        f2.type = 'lowpass';
        f2.frequency.value = 320;
        const g2 = ctx.createGain();
        g2.gain.value = 0.5;

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.22;
        lfoGain.gain.value = 95;
        lfo.connect(lfoGain);
        lfoGain.connect(f1.frequency);

        room.connect(f1);
        f1.connect(masterGain);
        warmth.connect(f2);
        f2.connect(g2);
        g2.connect(masterGain);

        room.start();
        warmth.start();
        lfo.start();
        stopNodes.push(room, warmth, lfo);
        break;
      }

      case 'brown_focus': {
        const noise = ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(ctx, 'brown');
        noise.loop = true;

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 380;

        const warmPad = ctx.createOscillator();
        const warmGain = ctx.createGain();
        warmPad.type = 'triangle';
        warmPad.frequency.value = 146.83;
        warmGain.gain.value = 0.04;

        noise.connect(lowpass);
        lowpass.connect(masterGain);
        warmPad.connect(warmGain);
        warmGain.connect(masterGain);

        noise.start();
        warmPad.start();
        stopNodes.push(noise, warmPad);
        break;
      }

      case 'binaural_alpha': {
        // Gentle 200Hz / 210Hz stereo alpha beat + soft air bed
        const leftOsc = ctx.createOscillator();
        const rightOsc = ctx.createOscillator();
        leftOsc.type = 'sine';
        rightOsc.type = 'sine';
        leftOsc.frequency.value = 200;
        rightOsc.frequency.value = 210;

        const toneGain = ctx.createGain();
        toneGain.gain.value = 0.065;

        const air = ctx.createBufferSource();
        air.buffer = this.createNoiseBuffer(ctx, 'pink');
        air.loop = true;
        const airLp = ctx.createBiquadFilter();
        airLp.type = 'lowpass';
        airLp.frequency.value = 520;
        const airGain = ctx.createGain();
        airGain.gain.value = 0.35;

        if (typeof ctx.createStereoPanner === 'function') {
          const leftPan = ctx.createStereoPanner();
          const rightPan = ctx.createStereoPanner();
          leftPan.pan.value = -0.65;
          rightPan.pan.value = 0.65;
          leftOsc.connect(leftPan);
          rightOsc.connect(rightPan);
          leftPan.connect(toneGain);
          rightPan.connect(toneGain);
        } else {
          leftOsc.connect(toneGain);
          rightOsc.connect(toneGain);
        }

        toneGain.connect(masterGain);
        air.connect(airLp);
        airLp.connect(airGain);
        airGain.connect(masterGain);

        leftOsc.start();
        rightOsc.start();
        air.start();
        stopNodes.push(leftOsc, rightOsc, air);
        break;
      }

      case 'nocturnal_drone':
      default: {
        const root = ctx.createOscillator();
        const fifth = ctx.createOscillator();
        const rootGain = ctx.createGain();
        const fifthGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;

        root.type = 'sine';
        fifth.type = 'triangle';
        root.frequency.value = 98.0;
        fifth.frequency.value = 146.83;
        rootGain.gain.value = 0.14;
        fifthGain.gain.value = 0.055;

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.07;
        lfoGain.gain.value = 80;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        root.connect(rootGain);
        fifth.connect(fifthGain);
        rootGain.connect(filter);
        fifthGain.connect(filter);
        filter.connect(masterGain);

        root.start();
        fifth.start();
        lfo.start();
        stopNodes.push(root, fifth, lfo);
        break;
      }

      case 'celestial_chimes': {
        // Warm luminous shimmer pad + gentle pentatonic crystal bell chimes
        const pad = ctx.createOscillator();
        const padGain = ctx.createGain();
        const padFilter = ctx.createBiquadFilter();
        pad.type = 'sine';
        pad.frequency.value = 174.61; // F3
        padFilter.type = 'lowpass';
        padFilter.frequency.value = 420;
        padGain.gain.value = 0.08;
        pad.connect(padFilter);
        padFilter.connect(padGain);
        padGain.connect(masterGain);
        pad.start();
        stopNodes.push(pad);

        const chimeNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
        const triggerChime = () => {
          if (!this.ctx || !this.activeSoundscape) return;
          const t = this.ctx.currentTime;
          const freq = chimeNotes[Math.floor(Math.random() * chimeNotes.length)];
          const osc = this.ctx.createOscillator();
          const overtone = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'sine';
          overtone.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t);
          overtone.frequency.setValueAtTime(freq * 2, t);
          env.gain.setValueAtTime(0.0001, t);
          env.gain.exponentialRampToValueAtTime(0.06, t + 0.08);
          env.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);

          const overtoneGain = this.ctx.createGain();
          overtoneGain.gain.value = 0.22;
          osc.connect(env);
          overtone.connect(overtoneGain);
          overtoneGain.connect(env);
          env.connect(masterGain);

          osc.start(t);
          overtone.start(t);
          osc.stop(t + 3.6);
          overtone.stop(t + 3.6);
        };
        triggerChime();
        intervals.push(window.setInterval(triggerChime, 3400));
        break;
      }
    }

    this.activeSoundscape = {
      soundscapeId,
      masterGain,
      cleanup: () => {
        intervals.forEach((id) => window.clearInterval(id));
        const now = ctx.currentTime;
        try {
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setTargetAtTime(0.0001, now, 0.12);
        } catch {
          // ignore
        }
        window.setTimeout(() => {
          stopNodes.forEach((n) => {
            try {
              n.stop();
              n.disconnect();
            } catch {
              // ignore
            }
          });
          try {
            masterGain.disconnect();
          } catch {
            // ignore
          }
        }, 420);
      },
    };
  }

  public stopSoundscape(): void {
    if (!this.activeSoundscape) return;
    const current = this.activeSoundscape;
    this.activeSoundscape = null;
    current.cleanup();
  }

  public sampleVisualizerBands(out: Float32Array): boolean {
    if (!this.analyser || !this.freqBuffer || !this.activeSoundscape) {
      out.fill(0);
      return false;
    }
    this.analyser.getByteFrequencyData(this.freqBuffer);
    const len = Math.min(out.length, this.freqBuffer.length);
    for (let i = 0; i < len; i++) {
      out[i] = this.freqBuffer[i] / 255;
    }
    return true;
  }
}

export const audioEngine = new LivoxyAudioEngine();
