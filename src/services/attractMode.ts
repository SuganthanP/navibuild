import { CLEAR_COMMAND, ROOM_COMMANDS } from '@/data/ledMap';
import { sendCommand } from './modelLink';

/**
 * Idle attract loop: runs the eight department blocks in turn so the model
 * catches the eye while nobody is using the kiosk.
 *
 * It cycles rather than blinking all eight together because the firmware's
 * protocol lights exactly one block at a time — each command clears the strip
 * before painting its own twelve LEDs, and there is no all-on command. A
 * chase is what the existing protocol can express, and on a model this size
 * it reads as the whole building pulsing.
 *
 * The firmware's own 30-second auto-clear never fires while this is running,
 * since the loop writes far more often than that.
 */

/** Blocks in strip order, so the light runs along the walking path. */
const SEQUENCE = Object.values(ROOM_COMMANDS).sort();

export type Sender = (command: string) => Promise<boolean> | boolean;

interface Attract {
  stop: () => void;
}

let running: Attract | null = null;

/**
 * @param stepMs   how long each block stays lit
 * @param send     injectable for tests; defaults to the live BLE write
 */
export function startAttract(stepMs = 420, send: Sender = sendCommand): void {
  if (running !== null) return;

  let index = 0;
  const tick = () => {
    void send(SEQUENCE[index % SEQUENCE.length] as string);
    index += 1;
  };

  tick(); // light the first block immediately rather than after a gap
  const timer = window.setInterval(tick, stepMs);

  running = {
    stop: () => {
      window.clearInterval(timer);
      void send(CLEAR_COMMAND);
    },
  };
}

export function stopAttract(): void {
  running?.stop();
  running = null;
}

export const isAttracting = (): boolean => running !== null;

/** Exposed for tests: the order blocks are lit in. */
export const ATTRACT_SEQUENCE = SEQUENCE;
