import { it } from 'vitest';
import { DESTINATIONS } from '@/data/layout';
import { APPOINTMENTS, doctorById } from '@/data/departments';
import { formatDistance } from '@/config';
import { NAV_GRAPH } from './graph';
import { findNearestExit, findRoute } from './navigationService';

/**
 * Not an assertion — a readable dump of every route the kiosk can produce.
 * Phase 3 has no interface yet, so this is how the routing engine is
 * inspected by eye. Run it with `npm run routes`.
 */
const out = (line = '') => console.info(line);

it('reports every route', () => {
  out();
  out('NAVIBUILD — routing report');
  out('='.repeat(64));
  out(
    `graph: ${Object.keys(NAV_GRAPH.nodes).length} nodes, ${NAV_GRAPH.edges.length} edges, ` +
      `${DESTINATIONS.length} destinations`,
  );

  for (const room of DESTINATIONS) {
    const route = findRoute(room.id);
    if (!route) {
      out(`\n${room.label}: UNREACHABLE`);
      continue;
    }
    out();
    out(
      `${room.label}  ·  floor ${room.floor}  ·  ${formatDistance(route.distance)}  ·  ` +
        `${route.crossFloor ? 'via staircase' : 'same floor'}`,
    );
    out('-'.repeat(64));
    for (const step of route.instructions) out(`  ${step.index + 1}. ${step.text}`);
  }

  out();
  out('appointment lookups');
  out('='.repeat(64));
  for (const appointment of APPOINTMENTS) {
    const route = findRoute(appointment.departmentId)!;
    const doctor = doctorById(appointment.doctorId);
    out(
      `  ${appointment.id}  →  ${route.destination.label}, floor ${route.destination.floor}` +
        `  ·  ${doctor?.name ?? 'no doctor'}  ·  ${route.instructions.length} steps`,
    );
  }

  out();
  out('nearest exit, from each first-floor door');
  out('='.repeat(64));
  for (const room of DESTINATIONS.filter((r) => r.floor === 1)) {
    const exit = findNearestExit(room.doorNode)!;
    out(`  from ${room.label}  →  ${formatDistance(exit.distance)}, ${exit.instructions.length} steps`);
  }
  out();
});
