import { useEffect, useRef } from 'react';
import { sendCommand } from '@/services/modelLink';
import { startAttract, stopAttract } from '@/services/attractMode';
import { ATTRACT_AFTER_MS } from '@/config';
import { CLEAR_COMMAND, commandForRoom } from '@/data/ledMap';
import type { Screen } from '@/types';

/**
 * Keeps the model's LEDs in step with the screen.
 *
 * Lit while directions are on show, cleared the moment the session ends, and
 * running an attract chase while the kiosk sits unused — so the model draws
 * someone over rather than sitting dark, and goes quiet the instant they
 * touch the screen.
 */
export function useModelSync(screen: Screen, destinationRoomId: string | null) {
  const lastSent = useRef<string | null>(null);

  useEffect(() => {
    const showingRoute = screen === 'navigation' || screen === 'complete';
    const command = showingRoute ? commandForRoom(destinationRoomId) : CLEAR_COMMAND;

    // Only write on a real change: the firmware clears and repaints the strip
    // on every command, so resending would make the model flicker.
    if (command === null || command === lastSent.current) return;
    lastSent.current = command;
    void sendCommand(command);
  }, [screen, destinationRoomId]);

  useEffect(() => {
    if (screen !== 'welcome') {
      stopAttract();
      return;
    }

    let idleTimer = window.setTimeout(() => startAttract(), ATTRACT_AFTER_MS);

    /**
     * Any touch stops the chase at once — a visitor reaching for the screen
     * should not be met by a model still flashing at them. It starts again
     * once they have left it alone for a while.
     */
    const onActivity = () => {
      stopAttract();
      // The next command sent will be a fresh one, not a repeat.
      lastSent.current = null;
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => startAttract(), ATTRACT_AFTER_MS);
    };

    const events = ['pointerdown', 'keydown', 'touchstart'] as const;
    for (const event of events) {
      window.addEventListener(event, onActivity, { passive: true });
    }

    return () => {
      window.clearTimeout(idleTimer);
      for (const event of events) window.removeEventListener(event, onActivity);
      stopAttract();
    };
  }, [screen]);
}
