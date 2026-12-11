import type { FloorId, GraphNode, Instruction, NavGraph, Point, Turn } from '@/types';
import { FLOORS, TURN_THRESHOLDS, formatDistance } from '@/config';

/**
 * Turn-by-turn text, derived from the path rather than written by hand.
 *
 * Every instruction comes from the angle between two walked segments and the
 * landmark recorded on the node where they meet, so new rooms and a changed
 * building produce correct directions with no copy to maintain.
 */

const bearing = (from: Point, to: Point) =>
  (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;

/** Signed difference in degrees, normalised to (-180, 180]. */
function delta(fromBearing: number, toBearing: number) {
  let d = toBearing - fromBearing;
  while (d <= -180) d += 360;
  while (d > 180) d -= 360;
  return d;
}

function classify(change: number): Turn {
  const magnitude = Math.abs(change);
  if (magnitude < TURN_THRESHOLDS.straight) return 'straight';
  const left = change > 0; // +y is north, so a positive turn is to the left
  if (magnitude < TURN_THRESHOLDS.slight) return left ? 'slight-left' : 'slight-right';
  if (magnitude < TURN_THRESHOLDS.sharp) return left ? 'left' : 'right';
  return left ? 'sharp-left' : 'sharp-right';
}

const TURN_WORD: Partial<Record<Turn, string>> = {
  'slight-left': 'Bear left',
  'slight-right': 'Bear right',
  left: 'Turn left',
  right: 'Turn right',
  'sharp-left': 'Turn sharply left',
  'sharp-right': 'Turn sharply right',
};

/**
 * A spine junction inherits its landmark from whatever attaches to it, which
 * can be the place the visitor is standing or the thing they are walking
 * towards. Naming either as the place to turn is wrong — "turn left at the
 * main entrance" while standing in it reads as an error. So a landmark is
 * only used when it names something genuinely passed; when it names the next
 * stop it becomes a heading instead.
 */
function landmarkFor(
  here: GraphNode,
  previous: GraphNode | undefined,
  next: GraphNode | undefined,
): { text: string; towards: boolean } | null {
  const landmark = here.landmark;
  if (landmark === undefined) return null;
  if (previous?.landmark === landmark) return null;
  if (next?.landmark === landmark) return { text: landmark, towards: true };
  return { text: landmark, towards: false };
}

/** Which hand the destination door falls on, given the final approach. */
function sideOfApproach(approach: number, doorBearing: number): 'left' | 'right' | 'ahead' {
  const change = delta(approach, doorBearing);
  if (Math.abs(change) < TURN_THRESHOLDS.straight) return 'ahead';
  return change > 0 ? 'left' : 'right';
}

export function buildInstructions(
  graph: NavGraph,
  path: string[],
  destinationLabel: string,
): Instruction[] {
  const nodes = path.map((id) => graph.nodes[id]).filter((n): n is GraphNode => n !== undefined);
  if (nodes.length < 2) return [];

  const instructions: Instruction[] = [];
  let index = 0;
  let previousBearing: number | null = null;

  const push = (turn: Turn, text: string, at: Point, floor: FloorId, distance: number) => {
    instructions.push({ index: index++, turn, text, at, floor, distance });
  };

  const startLandmark = nodes[0]!.landmark ?? 'your current position';
  push(
    'start',
    `Start at ${startLandmark}.`,
    nodes[0]!.at,
    nodes[0]!.floor,
    0,
  );

  for (let i = 0; i < nodes.length - 1; i++) {
    const here = nodes[i]!;
    const next = nodes[i + 1]!;

    // A floor change is its own instruction; bearings do not carry across it.
    if (here.floor !== next.floor) {
      const up = next.floor > here.floor;
      push(
        up ? 'stair-up' : 'stair-down',
        `Take the staircase ${up ? 'up' : 'down'} to the ${FLOORS[next.floor].name}.`,
        here.at,
        here.floor,
        0,
      );
      previousBearing = null;
      continue;
    }

    const legBearing = bearing(here.at, next.at);
    const legDistance = Math.hypot(next.at[0] - here.at[0], next.at[1] - here.at[1]);
    const arriving = i === nodes.length - 2;

    if (arriving) {
      const side = previousBearing === null ? 'ahead' : sideOfApproach(previousBearing, legBearing);
      const text =
        side === 'ahead'
          ? `${destinationLabel} is straight ahead.`
          : `${destinationLabel} is on your ${side}.`;
      push('arrive', text, next.at, next.floor, legDistance);
      break;
    }

    if (previousBearing === null) {
      push(
        'straight',
        `Walk ${formatDistance(legDistance)} ahead.`,
        next.at,
        next.floor,
        legDistance,
      );
    } else {
      const turn = classify(delta(previousBearing, legBearing));
      const landmark = landmarkFor(here, nodes[i - 1], next);
      if (turn === 'straight') {
        push(
          'straight',
          landmark === null || landmark.towards
            ? `Continue ${formatDistance(legDistance)}.`
            : `Continue past ${landmark.text} for ${formatDistance(legDistance)}.`,
          next.at,
          next.floor,
          legDistance,
        );
      } else {
        const word = TURN_WORD[turn] ?? 'Turn';
        let text = `${word} and walk ${formatDistance(legDistance)}.`;
        if (landmark !== null) {
          text = landmark.towards
            ? `${word} towards ${landmark.text} and walk ${formatDistance(legDistance)}.`
            : `${word} at ${landmark.text} and walk ${formatDistance(legDistance)}.`;
        }
        push(turn, text, here.at, here.floor, legDistance);
      }
    }
    previousBearing = legBearing;
  }

  // Merge consecutive straight legs: a visitor does not need two instructions
  // to walk down one corridor just because a junction happens to be in it.
  // The landmarks passed along the way are kept and listed, because "continue
  // past Room 8, Room 7 and Room 6" is far easier to follow on foot than a
  // bare distance.
  const merged: Instruction[] = [];
  const passed: string[][] = [];

  for (const instruction of instructions) {
    const last = merged.at(-1);
    const mergeable =
      last !== undefined &&
      last.turn === 'straight' &&
      instruction.turn === 'straight' &&
      last.floor === instruction.floor;

    const landmark = /^Continue past (.+) for /.exec(instruction.text)?.[1];

    if (mergeable) {
      last.distance += instruction.distance;
      last.at = instruction.at;
      if (landmark !== undefined) passed.at(-1)!.push(landmark);
      last.text = phraseStraight(passed.at(-1)!, last.distance);
      continue;
    }

    merged.push(instruction);
    passed.push(landmark === undefined ? [] : [landmark]);
  }
  return merged.map((instruction, i) => ({ ...instruction, index: i }));
}

/** "Continue past A, B and C for 35 cm." */
function phraseStraight(landmarks: string[], distance: number): string {
  if (landmarks.length === 0) return `Continue ${formatDistance(distance)}.`;
  const list =
    landmarks.length === 1
      ? landmarks[0]
      : `${landmarks.slice(0, -1).join(', ')} and ${landmarks.at(-1)}`;
  return `Continue past ${list} for ${formatDistance(distance)}.`;
}
