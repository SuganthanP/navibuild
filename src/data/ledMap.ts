/**
 * Which LED section on the physical model belongs to which room.
 *
 * The strip is wired as six department blocks of six LEDs, and the firmware
 * takes a single character: '1' to '6' lights a block, '0' clears. Block
 * numbers follow the boards west to east: ground floor first, then the floor
 * above. Gyno and Radio are deliberately absent — no block is wired for them
 * yet, so the kiosk routes there normally and simply lights nothing.
 *
 * This is the only place the wiring is described. Re-wire the model and this
 * table is the edit; nothing else in the app knows about LEDs.
 */
export const ROOM_COMMANDS: Record<string, string> = {
  r_g_01: '1', // Emergency
  r_g_02: '2', // ENT
  r_g_03: '3', // Eye
  r_g_04: '4', // Neuro
  r_f_01: '5', // Cardio
  r_f_02: '6', // Ortho
  // Gyno (r_f_03) and Radio (r_f_04) have no block wired yet.
};

/** Clears every block. */
export const CLEAR_COMMAND = '0';

export const commandForRoom = (roomId: string | null): string | null =>
  roomId === null ? null : (ROOM_COMMANDS[roomId] ?? null);
