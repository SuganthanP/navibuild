import type { NavGraph } from '@/types';

/**
 * Dijkstra over the walking graph.
 *
 * The graph is a few dozen nodes, so a linear scan for the next node costs
 * less than maintaining a heap and is far easier to read. A* would need a
 * heuristic that handles the floor change, and would buy nothing here.
 */
export function shortestPath(
  graph: NavGraph,
  from: string,
  to: string,
): { nodes: string[]; distance: number } | null {
  if (!graph.nodes[from] || !graph.nodes[to]) return null;
  if (from === to) return { nodes: [from], distance: 0 };

  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, string>();
  const settled = new Set<string>();

  for (;;) {
    let current: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist) {
      if (!settled.has(id) && d < best) { best = d; current = id; }
    }
    if (current === null) return null;
    if (current === to) break;
    settled.add(current);

    for (const edge of graph.adjacency[current] ?? []) {
      if (settled.has(edge.to)) continue;
      const candidate = best + edge.weight;
      if (candidate < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, candidate);
        prev.set(edge.to, current);
      }
    }
  }

  const nodes = [to];
  let cursor = to;
  while (cursor !== from) {
    const previous = prev.get(cursor);
    if (previous === undefined) return null;
    nodes.unshift(previous);
    cursor = previous;
  }
  return { nodes, distance: dist.get(to) ?? 0 };
}

/** Shortest path to whichever of several targets is nearest. */
export function nearestOf(
  graph: NavGraph,
  from: string,
  targets: string[],
): { nodes: string[]; distance: number } | null {
  let best: { nodes: string[]; distance: number } | null = null;
  for (const target of targets) {
    const path = shortestPath(graph, from, target);
    if (path && (best === null || path.distance < best.distance)) best = path;
  }
  return best;
}
