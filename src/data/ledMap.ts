/**
 * Which LED section on the physical model belongs to which room.
 *
 * The strip is wired as six department blocks of six LEDs, and the firmware
 * takes a single character: '1' to '6' lights a block, '0' clears. Rooms 7
 * and 8 are deliberately absent — there is no seventh or eighth block wired
 * yet, so the kiosk routes to them normally and simply lights nothing.
 *
 * This is the only place the wiring is described. Re-wire the model and this
 * table is the edit; nothing else in the app knows about LEDs.
 */
export const ROOM_COMMANDS: Record<string, string> = {
  r_g_01: '1',
  r_g_02: '2',
  r_g_03: '3',
  r_g_04: '4',
  r_f_01: '5',
  r_f_02: '6',
};

/** Clears every block. */
export const CLEAR_COMMAND = '0';

export const commandForRoom = (roomId: string | null): string | null =>
  roomId === null ? null : (ROOM_COMMANDS[roomId] ?? null);
