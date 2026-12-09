export function triggerHaptic(durationMs = 35): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Ignore on unsupported browsers (such as iOS Safari)
  }
}
