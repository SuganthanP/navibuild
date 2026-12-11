import type { FloorId, Point, Route } from '@/types';
import { pathOf, upright } from './geometry';

/**
 * The walked route on one floor, plus the markers that tell a visitor where
 * they are, where they are going, and where the floor changes.
 *
 * Drawn as two stacked polylines: a pale casing under a marching dashed
 * line. One stroke alone either disappears over dark wall lines or hides the
 * plan beneath it.
 */
export function RouteOverlay({
  route,
  floor,
  activePoint,
}: {
  route: Route;
  floor: FloorId;
  activePoint?: Point | null;
}) {
  const segment = route.segments.find((s) => s.floor === floor);
  if (!segment || segment.points.length < 2) return null;

  const first = segment.points[0] as Point;
  const last = segment.points.at(-1) as Point;
  const isFirstSegment = route.segments[0] === segment;
  const isLastSegment = route.segments.at(-1) === segment;

  return (
    <g>
      <polyline
        points={pathOf(segment.points)}
        fill="none"
        stroke="var(--color-teal-100)"
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points={pathOf(segment.points)}
        fill="none"
        stroke="var(--color-map-route)"
        strokeWidth={3.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="9 6"
        className="animate-route"
      />

      {/* Where this leg begins: the entrance, or the top of the stairs. */}
      <circle cx={first[0]} cy={first[1]} r={5.5} fill="var(--color-navy-900)" />
      <circle cx={first[0]} cy={first[1]} r={2.2} fill="#ffffff" />
      {isFirstSegment && (
        <g transform={upright([first[0], first[1] - 11])}>
          <text
            textAnchor="middle"
            fontSize={9}
            fontWeight={700}
            fill="var(--color-navy-900)"
            className="select-none"
          >
            You are here
          </text>
        </g>
      )}

      {isLastSegment ? (
        <g>
          <circle
            cx={last[0]}
            cy={last[1]}
            r={9}
            fill="var(--color-teal-500)"
            opacity={0.35}
            className="animate-destination"
          />
          <circle cx={last[0]} cy={last[1]} r={5} fill="var(--color-teal-700)" />
        </g>
      ) : (
        /* The leg ends at the staircase and continues on the other floor. */
        <g>
          <circle cx={last[0]} cy={last[1]} r={7.5} fill="var(--color-navy-900)" />
          <g transform={upright([last[0], last[1] - 1.5])}>
            <text
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={8}
              fontWeight={800}
              fill="#ffffff"
              className="select-none"
            >
              {route.destination.floor > floor ? '↑' : '↓'}
            </text>
          </g>
        </g>
      )}

      {activePoint && (
        <circle
          cx={activePoint[0]}
          cy={activePoint[1]}
          r={6.5}
          fill="none"
          stroke="var(--color-alert-500)"
          strokeWidth={2.4}
        />
      )}
    </g>
  );
}
