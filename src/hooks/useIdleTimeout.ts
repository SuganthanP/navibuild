import { useCallback, useEffect, useRef, useState } from 'react';
import { IDLE_COUNTDOWN_MS, IDLE_TIMEOUT_MS } from '@/config';

/**
 * Two-stage kiosk timeout: silence for `IDLE_TIMEOUT_MS`, then a visible
 * countdown for `IDLE_COUNTDOWN_MS` before the session is wiped.
 *
 * The warning stage matters. A visitor reading a long set of directions is
 * idle by every input measure, and resetting the screen under them is worse
 * than leaving a stale session up — so they get a chance to say they are
 * still there.
 */
export function useIdleTimeout(onTimeout: () => void, enabled: boolean) {
  const [warning, setWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(
    Math.ceil(IDLE_COUNTDOWN_MS / 1000),
  );

  const idleTimer = useRef<number | undefined>(undefined);
  const tickTimer = useRef<number | undefined>(undefined);
  // Held in a ref so re-created callbacks never restart the timers.
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const clearTimers = useCallback(() => {
    window.clearTimeout(idleTimer.current);
    window.clearInterval(tickTimer.current);
  }, []);

  const reset = useCallback(() => {
    clearTimers();
    setWarning(false);
    setSecondsLeft(Math.ceil(IDLE_COUNTDOWN_MS / 1000));
    if (!enabled) return;

    idleTimer.current = window.setTimeout(() => {
      setWarning(true);
      let remaining = Math.ceil(IDLE_COUNTDOWN_MS / 1000);
      setSecondsLeft(remaining);
      tickTimer.current = window.setInterval(() => {
        remaining -= 1;
        setSecondsLeft(remaining);
        if (remaining <= 0) {
          window.clearInterval(tickTimer.current);
          setWarning(false);
          onTimeoutRef.current();
        }
      }, 1000);
    }, IDLE_TIMEOUT_MS);
  }, [clearTimers, enabled]);

  useEffect(() => {
    reset();
    return clearTimers;
  }, [reset, clearTimers]);

  useEffect(() => {
    if (!enabled) return;
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    const handler = () => {
      // While the warning is up only the explicit button dismisses it,
      // so a stray brush against the screen cannot silently extend a
      // session that is already being handed back.
      if (!warning) reset();
    };
    for (const event of events) {
      window.addEventListener(event, handler, { passive: true });
    }
    return () => {
      for (const event of events) window.removeEventListener(event, handler);
    };
  }, [enabled, reset, warning]);

  return { warning, secondsLeft, reset };
}
