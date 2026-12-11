import { useEffect, useRef } from 'react';
import { sendCommand } from '@/services/modelLink';
import { CLEAR_COMMAND, commandForRoom } from '@/data/ledMap';
import type { Screen } from '@/types';

/**
 * Keeps the model's LEDs in step with the screen.
 *
 * Lit while directions are on show, cleared the moment the session ends —
 * including the idle timeout, so the board is dark for the next visitor
 * rather than still pointing at the last one's appointment.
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
}
