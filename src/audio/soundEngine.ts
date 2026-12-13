type SoundEffect =
  | 'click'
  | 'deploy'
  | 'rotate'
  | 'radar'
  | 'miss'
  | 'hit'
  | 'blocked'
  | 'neutralized'
  | 'shield'
  | 'camouflage'
  | 'pulse'
  | 'energy'
  | 'victory'
  | 'defeat';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = false;
  private musicGain: GainNode | null = null;
  private musicOscillators: OscillatorNode[] = [];
  private musicLfo: OscillatorNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setPreferences(soundEnabled: boolean, musicEnabled: boolean): void {
    this.soundEnabled = soundEnabled;
    if (this.musicEnabled !== musicEnabled) {
      this.musicEnabled = musicEnabled;
      if (musicEnabled) {
        this.startAmbientMusic();
      } else {
        this.stopAmbientMusic();
      }
    }
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.musicEnabled && this.musicOscillators.length === 0) {
      this.startAmbientMusic();
    }
  }

  public startAmbientMusic(): void {
    if (!this.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || this.musicOscillators.length > 0) return;

    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 1.5);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, ctx.currentTime);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(0.14, ctx.currentTime);
      lfoGain.gain.setValueAtTime(140, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      filter.connect(master);
      master.connect(ctx.destination);

      // Deep sci-fi command pad (D2, A2, F3, E3)
      const freqs = [73.42, 110.0, 174.61, 164.81];
      const oscs: OscillatorNode[] = [];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime);
        g.gain.setValueAtTime(idx === 0 ? 0.45 : 0.2, ctx.currentTime);
        osc.connect(g);
        g.connect(filter);
        osc.start();
        oscs.push(osc);
      });

      this.musicGain = master;
      this.musicOscillators = oscs;
      this.musicLfo = lfo;
    } catch {
      // Ignore audio errors
    }
  }

  public stopAmbientMusic(): void {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      if (this.musicGain) {
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(0.0001, now, 0.15);
      }
      const oscs = this.musicOscillators;
      const lfo = this.musicLfo;
      this.musicOscillators = [];
      this.musicLfo = null;
      this.musicGain = null;
      setTimeout(() => {
        oscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch {
            // Ignore
          }
        });
        if (lfo) {
          try {
            lfo.stop();
            lfo.disconnect();
          } catch {
            // Ignore
          }
        }
      }, 400);
    } catch {
      // Ignore
    }
  }

  public play(effect: SoundEffect): void {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (effect) {
      case 'click':
        this.tone(ctx, 740, 920, 0.055, 'sine', 0.06, now);
        break;
      case 'rotate':
        this.tone(ctx, 420, 660, 0.08, 'triangle', 0.07, now);
        break;
      case 'deploy':
        this.tone(ctx, 320, 480, 0.09, 'triangle', 0.09, now);
        this.tone(ctx, 480, 640, 0.11, 'sine', 0.08, now + 0.07);
        break;
      case 'miss':
        this.tone(ctx, 290, 140, 0.22, 'sine', 0.08, now);
        break;
      case 'hit':
        this.tone(ctx, 180, 55, 0.22, 'sawtooth', 0.14, now);
        this.tone(ctx, 640, 220, 0.14, 'square', 0.07, now);
        break;
      case 'blocked':
        this.tone(ctx, 520, 880, 0.14, 'sine', 0.1, now);
        this.tone(ctx, 780, 1180, 0.18, 'triangle', 0.08, now + 0.04);
        break;
      case 'neutralized':
        this.tone(ctx, 260, 48, 0.45, 'sawtooth', 0.16, now);
        this.tone(ctx, 540, 110, 0.36, 'square', 0.09, now + 0.05);
        this.tone(ctx, 880, 220, 0.28, 'sine', 0.07, now + 0.12);
        break;
      case 'radar':
        this.tone(ctx, 580, 1140, 0.22, 'sine', 0.09, now);
        this.tone(ctx, 980, 980, 0.28, 'sine', 0.06, now + 0.22);
        break;
      case 'shield':
        this.tone(ctx, 260, 540, 0.24, 'triangle', 0.1, now);
        this.tone(ctx, 520, 780, 0.2, 'sine', 0.07, now + 0.08);
        break;
      case 'camouflage':
        this.tone(ctx, 660, 320, 0.24, 'sine', 0.08, now);
        this.tone(ctx, 440, 220, 0.28, 'triangle', 0.06, now + 0.06);
        break;
      case 'pulse':
        this.tone(ctx, 960, 95, 0.38, 'sawtooth', 0.12, now);
        this.tone(ctx, 480, 75, 0.42, 'sine', 0.1, now + 0.04);
        break;
      case 'energy':
        this.tone(ctx, 520, 780, 0.14, 'sine', 0.07, now);
        break;
      case 'victory':
        this.tone(ctx, 440, 440, 0.14, 'triangle', 0.1, now);
        this.tone(ctx, 554.37, 554.37, 0.14, 'triangle', 0.1, now + 0.11);
        this.tone(ctx, 659.25, 659.25, 0.16, 'triangle', 0.1, now + 0.22);
        this.tone(ctx, 880, 880, 0.36, 'sine', 0.12, now + 0.34);
        break;
      case 'defeat':
        this.tone(ctx, 340, 290, 0.22, 'sawtooth', 0.09, now);
        this.tone(ctx, 280, 210, 0.26, 'sawtooth', 0.09, now + 0.2);
        this.tone(ctx, 200, 120, 0.44, 'triangle', 0.1, now + 0.42);
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, startTime);
      if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, endFreq),
          startTime + duration
        );
      }

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors
    }
  }
}

export const soundEngine = new SoundEngine();
