import { describe, expect, it } from 'vitest';
import { initialKioskState, kioskReducer } from './kioskMachine';
import type { KioskAction, KioskState } from './kioskMachine';

const run = (actions: KioskAction[], from: KioskState = initialKioskState) =>
  actions.reduce(kioskReducer, from);

describe('kiosk machine', () => {
  it('starts on the welcome screen with no session state', () => {
    expect(initialKioskState.screen).toBe('welcome');
    expect(initialKioskState.destinationRoomId).toBeNull();
    expect(initialKioskState.appointmentId).toBeNull();
  });

  it('walks forward and back through history', () => {
    const state = run([
      { type: 'go', screen: 'departments' },
      { type: 'selectDestination', roomId: 'r_g_01', floor: 0 },
      { type: 'back' },
    ]);
    expect(state.screen).toBe('departments');
    // Back navigates, it does not un-choose a destination.
    expect(state.destinationRoomId).toBe('r_g_01');
  });

  it('falls back to a clean session when back runs out of history', () => {
    expect(run([{ type: 'back' }])).toEqual(initialKioskState);
  });

  it('wipes every trace of the visitor on reset', () => {
    const state = run([
      { type: 'appointmentFound', appointmentId: 'NAV1001', roomId: 'r_g_01' },
      { type: 'setFloor', floor: 1 },
      { type: 'arrive' },
      { type: 'reset' },
    ]);
    expect(state).toEqual(initialKioskState);
  });

  it('sends an appointment lookup straight to directions', () => {
    const state = run([
      { type: 'go', screen: 'appointment' },
      { type: 'appointmentFound', appointmentId: 'NAV1002', roomId: 'r_g_03' },
    ]);
    expect(state.screen).toBe('navigation');
    expect(state.appointmentId).toBe('NAV1002');
    expect(state.destinationRoomId).toBe('r_g_03');
  });

  it('keeps a failed lookup on the same screen and clears it on navigation', () => {
    const failed = run([
      { type: 'go', screen: 'appointment' },
      { type: 'appointmentNotFound', message: 'Not found' },
    ]);
    expect(failed.screen).toBe('appointment');
    expect(failed.lookupError).toBe('Not found');

    expect(kioskReducer(failed, { type: 'back' }).lookupError).toBeNull();
  });

  it('treats a floor shortcut as browsing, with no destination set', () => {
    const state = run([{ type: 'browseFloor', floor: 1 }]);
    expect(state.screen).toBe('map');
    expect(state.activeFloor).toBe(1);
    expect(state.destinationRoomId).toBeNull();
  });

  it('does not stack duplicate history entries for the same screen', () => {
    const state = run([
      { type: 'go', screen: 'departments' },
      { type: 'go', screen: 'departments' },
    ]);
    expect(state.history).toEqual(['welcome']);
  });
});
