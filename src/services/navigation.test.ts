import { describe, expect, it } from 'vitest';
import {
  findNearestExit,
  findRoute,
  START_NODE,
  startLabel,
  startOptions,
} from './navigationService';
import { NAV_GRAPH } from './graph';
import { shortestPath } from './pathfinding';
import { DEPARTMENT_ROOMS, DESTINATIONS, roomById } from '@/data/layout';
import { APPOINTMENTS, DOCTORS, appointmentById } from '@/data/departments';

describe('layout', () => {
  it('extracts eight department rooms, four per floor', () => {
    expect(DEPARTMENT_ROOMS).toHaveLength(8);
    expect(DEPARTMENT_ROOMS.filter((r) => r.floor === 0)).toHaveLength(4);
    expect(DEPARTMENT_ROOMS.filter((r) => r.floor === 1)).toHaveLength(4);
  });

  it('names every department from the model signage', () => {
    expect(DEPARTMENT_ROOMS.map((r) => r.label)).toEqual([
      'Ophthalmology', 'Gynaecology', 'Ear, Nose & Throat', 'Emergency',
      'Neurology', 'Cardiology', 'Radiology', 'Orthopaedics',
    ]);
  });

  it('adds reception and the exit as destinations, though neither is a room', () => {
    expect(DESTINATIONS.find((r) => r.id === 'r_g_reception')?.label).toBe('Reception');
    expect(DESTINATIONS.find((r) => r.id === 'r_g_exit')?.label).toBe('Main Exit');
    expect(findRoute('r_g_reception')).not.toBeNull();
    expect(findRoute('r_g_exit')).not.toBeNull();
  });

  it('routes to the exit from the far end of the first floor', () => {
    const route = findRoute('r_g_exit', 'n_f_door_04')!;
    expect(route.crossFloor).toBe(true);
    expect(route.instructions.some((i) => i.turn === 'stair-down')).toBe(true);
  });

  it('gives every destination a polygon and a door', () => {
    for (const room of DESTINATIONS) {
      expect(room.polygon.length).toBeGreaterThanOrEqual(4);
      expect(NAV_GRAPH.nodes[room.doorNode]).toBeDefined();
    }
  });
});

describe('graph', () => {
  it('reaches every destination from the entrance', () => {
    for (const room of DESTINATIONS) {
      const path = shortestPath(NAV_GRAPH, START_NODE, room.doorNode);
      expect(path, `${room.id} unreachable`).not.toBeNull();
    }
  });

  it('joins the floors through the staircase and nothing else', () => {
    const vertical = NAV_GRAPH.edges.filter(
      (e) => NAV_GRAPH.nodes[e.from]!.floor !== NAV_GRAPH.nodes[e.to]!.floor,
    );
    expect(vertical).toHaveLength(1);
    expect(vertical[0]!.transition).toBe('stair');
  });
});

describe('routing', () => {
  it('stays on one floor for a ground-floor room', () => {
    const route = findRoute('r_g_01');
    expect(route).not.toBeNull();
    expect(route!.crossFloor).toBe(false);
    expect(route!.segments).toHaveLength(1);
    expect(route!.segments[0]!.floor).toBe(0);
  });

  it('crosses floors for a first-floor room and says so', () => {
    const route = findRoute('r_f_03');
    expect(route!.crossFloor).toBe(true);
    expect(route!.segments.map((s) => s.floor)).toEqual([0, 1]);
    expect(route!.instructions.some((i) => i.turn === 'stair-up')).toBe(true);
  });

  it('starts at the entrance and ends at the destination', () => {
    const route = findRoute('r_g_04')!;
    expect(route.instructions[0]!.turn).toBe('start');
    expect(route.instructions.at(-1)!.turn).toBe('arrive');
    expect(route.instructions.at(-1)!.text).toContain(roomById('r_g_04')!.label);
  });

  it('costs more to reach a first-floor room than the one below it', () => {
    expect(findRoute('r_f_01')!.distance).toBeGreaterThan(findRoute('r_g_01')!.distance);
  });

  it('returns null for an unknown room', () => {
    expect(findRoute('r_x_99')).toBeNull();
  });

  it('treats the exit as the entrance rather than a trip out and back', () => {
    // Both name the same spot, so from the kiosk there is nothing to walk.
    const route = findRoute('r_g_exit')!;
    expect(route.distance).toBe(0);
    expect(route.instructions).toHaveLength(0);
    // From upstairs it is a real journey.
    expect(findRoute('r_g_exit', 'n_f_door_01')!.distance).toBeGreaterThan(0);
  });

  it('never emits an instruction with no text', () => {
    for (const room of DESTINATIONS) {
      for (const instruction of findRoute(room.id)!.instructions) {
        expect(instruction.text.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('never tells the visitor to turn at the place they are standing', () => {
    for (const room of DESTINATIONS) {
      const route = findRoute(room.id)!;
      if (route.instructions.length === 0) continue; // already standing there
      const start = route.instructions[0]!.text;
      for (const instruction of route.instructions.slice(1)) {
        if (!instruction.turn.startsWith('s') && instruction.turn !== 'arrive') {
          expect(
            instruction.text.includes('at the main entrance'),
            `"${instruction.text}" follows "${start}"`,
          ).toBe(false);
        }
      }
    }
  });

  it('heads towards the staircase rather than turning at it', () => {
    const route = findRoute('r_f_03')!;
    const beforeStairs = route.instructions.find((i) => i.text.includes('staircase'))!;
    expect(beforeStairs.text).toContain('towards the staircase');
  });

  it('finds a way out from the far side of the first floor', () => {
    const route = findNearestExit('n_f_door_04');
    expect(route).not.toBeNull();
    expect(route!.crossFloor).toBe(true);
  });
});

describe('choosing a start point', () => {
  it('offers only places with a name on them', () => {
    const options = startOptions();
    expect(options.some((o) => o.kind === 'entrance')).toBe(true);
    // Eight departments plus reception. The exit shares the entrance's node,
    // so it is already offered as "Main Entrance" rather than twice.
    expect(options.filter((o) => o.kind === 'room')).toHaveLength(9);
    expect(options.filter((o) => o.kind === 'stair')).toHaveLength(2);
    // No corridor junctions: "spine node 3" means nothing to a visitor.
    expect(options.every((o) => o.label.trim().length > 0)).toBe(true);
  });

  it('routes from an upstairs room back down to the ground floor', () => {
    const route = findRoute('r_g_01', 'n_f_door_04')!;
    expect(route.crossFloor).toBe(true);
    expect(route.segments.map((s) => s.floor)).toEqual([1, 0]);
    expect(route.instructions.some((i) => i.turn === 'stair-down')).toBe(true);
    expect(route.instructions[0]!.text).toContain('Orthopaedics');
  });

  it('is shorter between two rooms on one floor than via the entrance', () => {
    const direct = findRoute('r_f_01', 'n_f_door_04')!;
    expect(direct.crossFloor).toBe(false);
    expect(direct.distance).toBeLessThan(findRoute('r_f_01')!.distance);
  });

  it('falls back to the entrance label when nothing is chosen', () => {
    expect(startLabel(null)).toBe('Main Entrance');
    expect(startLabel('n_f_stair')).toContain('First Floor');
  });

  it('still reaches every destination from every other one', () => {
    for (const from of DESTINATIONS) {
      for (const to of DESTINATIONS) {
        if (from.id === to.id) continue;
        expect(findRoute(to.id, from.doorNode), `${from.id} → ${to.id}`).not.toBeNull();
      }
    }
  });
});

describe('appointments', () => {
  it('resolves the printed ids, however they are typed', () => {
    expect(appointmentById('nav1001')?.departmentId).toBe('r_g_02');
    expect(appointmentById('  NAV1004  ')?.id).toBe('NAV1004');
  });

  it('returns nothing for an id that was never issued', () => {
    expect(appointmentById('NAV9999')).toBeUndefined();
  });

  it('issues one appointment per department, NAV1000 upwards in room order', () => {
    expect(APPOINTMENTS).toHaveLength(DEPARTMENT_ROOMS.length);
    APPOINTMENTS.forEach((appointment, index) => {
      expect(appointment.id).toBe(`NAV${1000 + index}`);
      expect(appointment.departmentId).toBe(DEPARTMENT_ROOMS[index]!.id);
    });
  });

  it('gives every department a doctor whose room matches', () => {
    for (const room of DEPARTMENT_ROOMS) {
      const doctor = DOCTORS.find((d) => d.departmentId === room.id);
      expect(doctor, `${room.label} has no doctor`).toBeDefined();
      expect(doctor!.qualification.length).toBeGreaterThan(0);
    }
  });

  it('points every appointment at a routable room', () => {
    for (const appointment of APPOINTMENTS) {
      expect(findRoute(appointment.departmentId)).not.toBeNull();
    }
  });
});
