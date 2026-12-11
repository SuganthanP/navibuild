import { describe, expect, it } from 'vitest';
import { ROOM_COMMANDS, commandForRoom } from '@/data/ledMap';
import { DEPARTMENT_ROOMS } from '@/data/layout';

describe('LED mapping', () => {
  it('gives every department a block', () => {
    for (const room of DEPARTMENT_ROOMS) {
      expect(commandForRoom(room.id), `${room.label} has no LED block`).not.toBeNull();
    }
  });

  it('uses blocks 1 to 8 exactly once each', () => {
    const blocks = Object.values(ROOM_COMMANDS).sort();
    expect(blocks).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });

  it('follows the strip, which runs Neuro to Radio along the walking path', () => {
    const order = ['r_g_04', 'r_g_03', 'r_g_02', 'r_g_01', 'r_f_01', 'r_f_02', 'r_f_03', 'r_f_04'];
    order.forEach((roomId, index) => {
      expect(commandForRoom(roomId)).toBe(String(index + 1));
    });
  });

  it('lights nothing for circulation space', () => {
    expect(commandForRoom('r_g_05')).toBeNull();
    expect(commandForRoom('r_g_reception')).toBeNull();
  });
});
