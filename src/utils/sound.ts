const MUTE_SESSION_KEY = 'majlis_muted_session_v1';

class WebAudioFX {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private hasExplicitPreference = false;
  private unlockBound = false;

  constructor() {
    try {
      const saved = sessionStorage.getItem(MUTE_SESSION_KEY);
      if (saved === '1' || saved === '0') {
        this.muted = saved === '1';
        this.hasExplicitPreference = true;
      } else {
        this.muted = false;
        this.hasExplicitPreference = false;
      }
    } catch {
      this.muted = false;
      this.hasExplicitPreference = false;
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

  /**
   * Default audio profile for same-room Majlis stealth:
   * Host defaults unmuted; joining player phones default muted unless they explicitly toggle.
   */
  public applyRoleDefault(isHost: boolean): boolean {
    if (!this.hasExplicitPreference) {
      this.muted = !isHost;
    }
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    this.hasExplicitPreference = true;
    try {
      sessionStorage.setItem(MUTE_SESSION_KEY, val ? '1' : '0');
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

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playTick(): void {
    this.tone(880, 0.055, 'triangle', 0.05);
  }

  public playClockSwitch(): void {
    // Crisp mechanical chess-clock toggle click
    this.tone(1280, 0.03, 'square', 0.06, 0, 520);
    this.tone(640, 0.045, 'triangle', 0.07, 0.02, 320);
  }

  public playLockClick(): void {
    // Metallic vault tumbler latch click
    this.tone(1520, 0.035, 'triangle', 0.07, 0, 920);
    this.tone(2100, 0.025, 'sine', 0.045, 0.022);
  }

  public playFreezeChime(): void {
    // Gentle descending chime when round freezes / time's up
    this.tone(880, 0.14, 'sine', 0.08, 0);
    this.tone(659.25, 0.22, 'sine', 0.07, 0.09);
  }

  public playBuzzer(): void {
    this.tone(190, 0.18, 'sawtooth', 0.1, 0, 155);
    this.tone(145, 0.24, 'sawtooth', 0.1, 0.11, 115);
  }

  public playExplosion(): void {
    this.tone(110, 0.25, 'sawtooth', 0.16, 0);
    this.tone(72, 0.35, 'square', 0.14, 0.08);
    this.tone(55, 0.45, 'triangle', 0.16, 0.16);
  }

  public playAlert(): void {
    this.tone(520, 0.12, 'sawtooth', 0.07, 0);
    this.tone(660, 0.16, 'sawtooth', 0.07, 0.1);
  }

  public playGavel(): void {
    // Warm wooden courtroom gavel double-knock
    this.tone(148, 0.09, 'triangle', 0.16, 0, 76);
    this.tone(132, 0.13, 'triangle', 0.15, 0.11, 68);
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

  public playSimonTone(freqHz: number, durationMs = 260): void {
    this.tone(freqHz, Math.max(0.12, durationMs / 1000), 'sine', 0.12, 0);
  }

  public playHoneycombTap(isCenter = false): void {
    // Delicate warm marimba/pluck chime for honeycomb tile tap
    const freq = isCenter ? 659.25 : 523.25;
    this.tone(freq, 0.09, 'sine', 0.065, 0, freq * 1.015);
    this.tone(freq * 2, 0.045, 'triangle', 0.025, 0);
  }
}

export const soundFX = new WebAudioFX();
