import type { FloorId, FloorMeta } from '@/types';

/**
 * Model-to-world scale.
 *
 * The CAD is dimensioned in millimetres at the size of the physical MDF
 * model, so every distance is multiplied by this to get the real building.
 *
 * 1:50 is not arbitrary — it is the only scale at which the model's own
 * proportions describe a real hospital. It puts the storey height at 4.15 m,
 * the consulting rooms at 4.8 x 7.2 m, the concourse 5 m wide and the wing
 * 23 x 13 m. At 1:30 the ceilings would be 2.5 m, too low for a hospital
 * corridor; at 1:75 they would be 6.2 m.
 *
 * Nothing else reads raw coordinates, so changing this number rescales every
 * distance and every spoken instruction in the kiosk.
 */
export const MODEL_SCALE = 50;

/** Storey height in model mm, measured from the CAD (slab tops z=0 and z=83). */
export const STOREY_HEIGHT = 83;

/**
 * Cost of a stair run, in model mm of equivalent walking. Climbing is slower
 * than walking the same distance, so the vertical edge is weighted above the
 * bare storey height to stop the router preferring a pointless floor change.
 */
export const STAIR_COST = STOREY_HEIGHT * 3;

export const FLOORS: Record<FloorId, FloorMeta> = {
  0: { id: 0, name: 'Ground Floor', shortName: 'Ground', slabZ: 0, sectionZ: 40 },
  1: { id: 1, name: 'First Floor', shortName: 'First', slabZ: STOREY_HEIGHT, sectionZ: 125 },
};

/**
 * How long the welcome screen sits untouched before the model starts its
 * attract chase. Long enough that it never starts under someone's hand,
 * short enough to catch the next person walking past.
 */
export const ATTRACT_AFTER_MS = 6_000;

/** Idle before the "still there?" prompt, and the prompt's own countdown. */
export const IDLE_TIMEOUT_MS = 90_000;
export const IDLE_COUNTDOWN_MS = 10_000;

/**
 * Turn thresholds in degrees of heading change. Anything under
 * `straight` is not worth an instruction of its own.
 */
export const TURN_THRESHOLDS = {
  straight: 20,
  slight: 50,
  sharp: 115,
} as const;

/**
 * Render a model distance as a real-world one.
 *
 * Rounded the way a person gives directions — to the nearest metre once it
 * is far enough that a half-metre makes no difference, and never to a
 * precision the routing graph does not actually have.
 */
export function formatDistance(modelMm: number): string {
  const metres = (modelMm * MODEL_SCALE) / 1000;
  if (metres < 1) return `${Math.round(metres * 10) / 10} m`;
  if (metres < 10) return `${Math.round(metres * 2) / 2} m`;
  return `${Math.round(metres)} m`;
}

/** Comfortable indoor walking pace, in metres per second. */
const WALKING_SPEED = 1.2;

/**
 * Rough time on foot. Useful on a map of a real building and meaningless on
 * a 500 mm model, which is the point of having a scale at all.
 */
export function formatWalkingTime(modelMm: number): string {
  const metres = (modelMm * MODEL_SCALE) / 1000;
  const seconds = metres / WALKING_SPEED;
  if (seconds < 45) return 'under a minute';
  const minutes = Math.round(seconds / 60);
  return `about ${minutes} min`;
}

/**
 * Internal number shown on the emergency assistance screen. Null hides the
 * line entirely rather than printing a number nobody answers — set it to the
 * hospital's own extension before the kiosk goes anywhere real.
 */
export const HELP_NUMBER: string | null = null;
