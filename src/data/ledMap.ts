/**
 * Which LED block on the physical model belongs to which room.
 *
 * The strip is laid along the walking path rather than in room-number order,
 * so block numbers follow the run of the strip itself. Each room owns twelve
 * consecutive LEDs — block 1 is 0-11, block 2 is 12-23, and so on to block 8
 * at 84-95.
 *
 * Blocks are soldered to the boards, so renaming a department never moves its
 * lighting: the mapping is by room id, and the comments below just say which
 * department currently occupies each one.
 *
 * The firmware takes a single character: '1' to '8' lights a block, '0'
 * clears. This table is the only place the wiring is described — re-route the
 * strip and this is the edit.
 */
export const ROOM_COMMANDS: Record<string, string> = {
  r_g_04: '1', // Emergency       LEDs  0-11
  r_g_03: '2', // Ear, Nose & Throat  LEDs 12-23
  r_g_02: '3', // Gynaecology     LEDs 24-35
  r_g_01: '4', // Ophthalmology   LEDs 36-47
  r_f_01: '5', // Neurology       LEDs 48-59
  r_f_02: '6', // Cardiology      LEDs 60-71
  r_f_03: '7', // Radiology       LEDs 72-83
  r_f_04: '8', // Orthopaedics    LEDs 84-95
};

/** Clears every block. */
export const CLEAR_COMMAND = '0';

export const commandForRoom = (roomId: string | null): string | null =>
  roomId === null ? null : (ROOM_COMMANDS[roomId] ?? null);
