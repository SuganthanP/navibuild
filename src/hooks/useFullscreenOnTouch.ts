import { useEffect } from 'react';

/**
 * Browsers only grant fullscreen from a user gesture, so a kiosk cannot
 * launch into it. This takes the first touch of the session and spends it on
 * the request, then stops listening.
 *
 * Failure is expected and ignored: iPadOS Safari has no Element.requestFullscreen,
 * and a tablet launched via a home-screen shortcut is already fullscreen.
 */
export function useFullscreenOnTouch(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    if (!document.documentElement.requestFullscreen) return;

    const request = () => {
      window.removeEventListener('pointerdown', request);
      if (document.fullscreenElement) return;
      void document.documentElement.requestFullscreen().catch(() => {
        /* denied or unsupported — the app works windowed */
      });
    };

    window.addEventListener('pointerdown', request, { once: true });
    return () => window.removeEventListener('pointerdown', request);
  }, [enabled]);
}
