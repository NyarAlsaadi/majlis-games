const MUTE_KEY = 'majlis_muted_v1';

class WebAudioFX {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private unlockBound = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    this.setupInteractionUnlock();
  }

  private setupInteractionUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      try {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        if (!this.ctx) {
          this.ctx = new AC();
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        // Silent 1-sample buffer unlock for iOS Safari
        const buf = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.ctx.destination);
        src.start(0);
      } catch {
        // ignore audio unlock errors
      }
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('click', unlock);
    };
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    try {
      localStorage.setItem(MUTE_KEY, val ? '1' : '0');
    } catch {
      // ignore storage failure
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.08, delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playTick(): void {
    this.tone(880, 0.06, 'triangle', 0.05);
  }

  public playAlert(): void {
    this.tone(520, 0.12, 'sawtooth', 0.07, 0);
    this.tone(660, 0.16, 'sawtooth', 0.07, 0.1);
  }

  public playGavel(): void {
    this.tone(130, 0.14, 'square', 0.14, 0);
    this.tone(95, 0.18, 'triangle', 0.16, 0.08);
  }

  public playReveal(): void {
    this.tone(523.25, 0.14, 'sine', 0.09, 0);
    this.tone(659.25, 0.14, 'sine', 0.09, 0.09);
    this.tone(783.99, 0.22, 'sine', 0.1, 0.18);
  }

  public playSuccess(): void {
    this.tone(587.33, 0.1, 'triangle', 0.08, 0);
    this.tone(880, 0.18, 'triangle', 0.09, 0.08);
  }
}

export const soundFX = new WebAudioFX();
