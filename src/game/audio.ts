class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.45;

  public configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || this.volume <= 0.001) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state === 'suspended') return null;
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainScale = 0.25,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    const peak = this.volume * gainScale;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playJump(double = false): void {
    if (double) {
      this.tone(360, 740, 0.11, 'square', 0.16);
      this.tone(540, 880, 0.08, 'triangle', 0.14, 0.03);
    } else {
      this.tone(210, 520, 0.11, 'square', 0.18);
    }
  }

  public playLand(): void {
    this.tone(110, 55, 0.045, 'triangle', 0.14);
  }

  public playSpring(): void {
    this.tone(240, 960, 0.18, 'square', 0.18);
    this.tone(180, 620, 0.12, 'triangle', 0.14, 0.04);
  }

  public playTrap(): void {
    this.tone(320, 120, 0.08, 'sawtooth', 0.16);
  }

  public playSpikePop(): void {
    this.tone(580, 220, 0.06, 'sawtooth', 0.15);
  }

  public playSlam(): void {
    this.tone(95, 36, 0.16, 'sawtooth', 0.28);
    this.tone(60, 30, 0.18, 'square', 0.18);
  }

  public playTrollLaugh(): void {
    this.tone(520, 420, 0.06, 'square', 0.15, 0);
    this.tone(460, 360, 0.06, 'square', 0.15, 0.075);
    this.tone(580, 340, 0.08, 'square', 0.15, 0.15);
  }

  public playGravityFlip(): void {
    this.tone(240, 720, 0.14, 'triangle', 0.2);
    this.tone(720, 240, 0.12, 'sine', 0.14, 0.06);
  }

  public playBump(): void {
    this.tone(160, 70, 0.07, 'square', 0.22);
  }

  public playDeath(): void {
    this.tone(300, 90, 0.12, 'sawtooth', 0.25, 0);
    this.tone(180, 48, 0.22, 'square', 0.22, 0.06);
  }

  public playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n, 0.11, 'square', 0.16, idx * 0.075);
      this.tone(n * 0.5, n * 0.5, 0.11, 'triangle', 0.12, idx * 0.075);
    });
  }

  public playClick(): void {
    this.tone(640, 480, 0.035, 'square', 0.09);
  }
}

export const sound = new ChiptuneAudio();
