import { triggerHaptic } from './haptics';
import { soundFX } from './sound';

/**
 * Combined, stealth-safe feedback helpers for Majlis gameplay.
 * NEVER call haptics or audible chimes on secret-role assignments so side-by-side
 * players cannot hear or feel who drew a special role.
 */
export function feedbackClockSwitch(): void {
  soundFX.playClockSwitch();
  triggerHaptic(18);
}

export function feedbackLockClick(): void {
  soundFX.playLockClick();
  triggerHaptic(12);
}

export function feedbackGavel(): void {
  soundFX.playGavel();
  triggerHaptic(32);
}

export function feedbackFreezeChime(): void {
  soundFX.playFreezeChime();
  triggerHaptic(24);
}

export function feedbackBuzzer(): void {
  soundFX.playBuzzer();
  triggerHaptic(40);
}

export function feedbackSuccess(): void {
  soundFX.playSuccess();
  triggerHaptic(20);
}

export function feedbackHoneycombTap(isCenter = false): void {
  soundFX.playHoneycombTap(isCenter);
  triggerHaptic(isCenter ? 14 : 9);
}
