type Listener = () => void;

let deferredPrompt: {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
} | null = null;

let waitingWorker: ServiceWorker | null = null;
let initialized = false;
const listeners = new Set<Listener>();

function notify(): void {
  for (const fn of listeners) {
    fn();
  }
}

export function subscribePwaState(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getPwaSnapshot(): { canInstallApp: boolean; swUpdateReady: boolean } {
  return {
    canInstallApp: deferredPrompt !== null,
    swUpdateReady: waitingWorker !== null
  };
}

export async function promptInstallApp(): Promise<boolean> {
  if (!deferredPrompt) return false;
  try {
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    deferredPrompt = null;
    notify();
    return choice?.outcome === 'accepted';
  } catch {
    return false;
  }
}

export function applySwUpdate(): void {
  if (!waitingWorker) return;
  const worker = waitingWorker;
  waitingWorker = null;
  notify();
  worker.postMessage({ type: 'SKIP_WAITING' });
}

export function initPwaSupport(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as unknown as typeof deferredPrompt;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });

  if ('serviceWorker' in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { scope: './' })
        .then((registration) => {
          if (registration.waiting) {
            waitingWorker = registration.waiting;
            notify();
          }

          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                waitingWorker = installing;
                notify();
              }
            });
          });
        })
        .catch(() => {
          // Ignore SW registration errors in unsupported/restricted environments
        });
    });
  }
}
