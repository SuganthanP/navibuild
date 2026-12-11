import type { FloorId, Screen } from '@/types';

/**
 * Kiosk flow as an explicit reducer rather than a router.
 *
 * A kiosk has no address bar, no bookmarks and no browser back button worth
 * honouring, so URLs would be dead weight. What it does need is a session
 * that can be wiped cleanly when the next visitor walks up — hence a single
 * reset action and no state living outside this reducer.
 */

export interface KioskState {
  screen: Screen;
  /** Screens visited this session, for the Back button. */
  history: Screen[];
  /** Room id the visitor is heading to, once chosen. */
  destinationRoomId: string | null;
  /** Appointment id, when they arrived via Find My Appointment. */
  appointmentId: string | null;
  /** Floor the map is currently showing. Follows the route but is overridable. */
  activeFloor: FloorId;
  /** Set when an appointment id is typed but not recognised. */
  lookupError: string | null;
  /**
   * Where the visitor is walking from. Null means the kiosk's own position
   * at the main entrance, which is true for almost everyone — the exception
   * is someone already inside the building who walked back to the screen.
   */
  startNodeId: string | null;
}

export const initialKioskState: KioskState = {
  screen: 'welcome',
  history: [],
  destinationRoomId: null,
  appointmentId: null,
  activeFloor: 0,
  lookupError: null,
  startNodeId: null,
};

export type KioskAction =
  /** Wipe the session. Used by Start Over, Return Home and the idle timeout. */
  | { type: 'reset' }
  | { type: 'go'; screen: Screen }
  | { type: 'back' }
  | { type: 'browseFloor'; floor: FloorId }
  | { type: 'setFloor'; floor: FloorId }
  | { type: 'appointmentFound'; appointmentId: string; roomId: string }
  | { type: 'appointmentNotFound'; message: string }
  | { type: 'clearLookupError' }
  | { type: 'selectDestination'; roomId: string; floor: FloorId }
  | { type: 'startNavigation' }
  | { type: 'setStart'; nodeId: string | null }
  | { type: 'arrive' };

function push(state: KioskState, screen: Screen): KioskState {
  if (screen === state.screen) return state;
  return { ...state, screen, history: [...state.history, state.screen] };
}

export function kioskReducer(state: KioskState, action: KioskAction): KioskState {
  switch (action.type) {
    case 'reset':
      return initialKioskState;

    case 'go':
      return push({ ...state, lookupError: null }, action.screen);

    case 'back': {
      const previous = state.history.at(-1);
      if (previous === undefined) return initialKioskState;
      return {
        ...state,
        screen: previous,
        history: state.history.slice(0, -1),
        lookupError: null,
      };
    }

    /** Welcome-screen floor shortcut: straight to the map, nothing selected. */
    case 'browseFloor':
      return push({ ...state, activeFloor: action.floor, destinationRoomId: null }, 'map');

    case 'setFloor':
      return { ...state, activeFloor: action.floor };

    case 'appointmentFound':
      return push(
        {
          ...state,
          appointmentId: action.appointmentId,
          destinationRoomId: action.roomId,
          lookupError: null,
        },
        'navigation',
      );

    case 'appointmentNotFound':
      return { ...state, lookupError: action.message };

    case 'clearLookupError':
      return state.lookupError === null ? state : { ...state, lookupError: null };

    case 'selectDestination':
      return push(
        { ...state, destinationRoomId: action.roomId, activeFloor: action.floor },
        'navigation',
      );

    case 'startNavigation':
      return push(state, 'navigation');

    case 'setStart':
      return { ...state, startNodeId: action.nodeId };

    case 'arrive':
      return push(state, 'complete');

    default: {
      // Exhaustiveness guard: a new action without a case fails to compile.
      const never: never = action;
      return never;
    }
  }
}
