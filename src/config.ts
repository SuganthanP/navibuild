import type { FloorId, FloorMeta } from '@/types';

/**
 * Model-to-world scale.
 *
 * The CAD is dimensioned in millimetres and you are treating the model as
 * 1:1, so a millimetre in the STEP file is a millimetre in the building.
 * Every distance shown to a visitor passes through `formatDistance`, so
 * reskinning the prototype to, say, 1:100 is a one-line change here —
 * no routing or UI code touches raw numbers.
 */
export const MODEL_SCALE = 1;

/** Storey height in model mm, measured from the CAD (slab tops z=0 and z=83). */
export const STOREY_HEIGHT = 83;

/**
 * Cost of a stair run, in model mm of equivalent walking. Climbing is slower
 * than walking the same distance, so the vertical edge is weighted above the
 * bare storey height to stop the router preferring a pointless floor change.
 */
export const STAIR_COST = STOREY_HEIGHT * 3;

export const FLOORS: Record<FloorId, FloorMeta> = {
  0: { id: 0, name: 'Ground Floor', slabZ: 0, sectionZ: 40 },
  1: { id: 1, name: 'First Floor', slabZ: STOREY_HEIGHT, sectionZ: 125 },
};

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
 * Render a model distance for a visitor. Below one metre the answer is
 * given in centimetres, which is what 1:1 on a 500 mm model produces;
 * above that, metres to one decimal.
 */
export function formatDistance(modelMm: number): string {
  const mm = modelMm * MODEL_SCALE;
  if (mm < 1000) return `${Math.round(mm / 10)} cm`;
  const m = mm / 1000;
  return `${m < 10 ? m.toFixed(1) : Math.round(m)} m`;
}

/**
 * Internal number shown on the emergency assistance screen. Null hides the
 * line entirely rather than printing a number nobody answers — set it to the
 * hospital's own extension before the kiosk goes anywhere real.
 */
export const HELP_NUMBER: string | null = null;
