import type { ReactNode } from 'react';
import type { FloorPlan, Room } from '@/types';
import { STAIRS } from '@/data/layout';
import { pathOf, upright, viewBoxOf } from './geometry';

const FILL: Record<Room['kind'], string> = {
  department: 'var(--color-map-department)',
  facility: 'var(--color-map-facility)',
  corridor: 'var(--color-map-corridor)',
  waiting: 'var(--color-map-waiting)',
  vertical: 'var(--color-map-vertical)',
  emergency: 'var(--color-map-emergency)',
  entrance: 'var(--color-map-entrance)',
};

/**
 * The floor plan itself. Pure geometry from the CAD — this component invents
 * no positions, so a change to the model shows up here on the next extract.
 *
 * Stroke widths and type sizes are in model millimetres and scale with the
 * drawing, which is why they look like odd numbers: at the kiosk's size the
 * plan renders at roughly 2 px per mm.
 */
export function FloorSvg({
  plan,
  highlightRoomId,
  dimUnselected = false,
  onSelectRoom,
  children,
}: {
  plan: FloorPlan;
  highlightRoomId?: string | null;
  dimUnselected?: boolean;
  onSelectRoom?: (room: Room) => void;
  children?: ReactNode;
}) {
  const { viewBox, flip } = viewBoxOf(plan);
  const stairs = STAIRS[plan.meta.id];

  return (
    <svg
      viewBox={viewBox}
      className="h-full w-full"
      role="img"
      aria-label={`${plan.meta.name} plan`}
    >
      <g transform={flip}>
        {plan.rooms.map((room) => {
          const selected = room.id === highlightRoomId;
          const interactive = onSelectRoom !== undefined && room.kind === 'department';
          return (
            <polygon
              key={room.id}
              points={pathOf(room.polygon)}
              fill={selected ? 'var(--color-teal-100)' : FILL[room.kind]}
              stroke={selected ? 'var(--color-teal-700)' : 'var(--color-navy-300)'}
              strokeWidth={selected ? 2.2 : 0.7}
              opacity={dimUnselected && !selected && room.kind === 'department' ? 0.45 : 1}
              className={interactive ? 'cursor-pointer' : undefined}
              onClick={interactive ? () => onSelectRoom(room) : undefined}
            />
          );
        })}

        {stairs.map((stair) => (
          <StairTreads key={`${stair.footprint.minX}-${stair.footprint.minY}`} stair={stair} />
        ))}

        {plan.walls.map((wall, index) => (
          <line
            key={index}
            x1={wall.from[0]}
            y1={wall.from[1]}
            x2={wall.to[0]}
            y2={wall.to[1]}
            stroke="var(--color-map-wall)"
            strokeWidth={2.6}
            strokeLinecap="square"
          />
        ))}

        {plan.rooms
          .filter((room) => room.kind !== 'corridor')
          .map((room) => (
            <g key={`${room.id}-label`} transform={upright(room.centroid)}>
              <text
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={room.kind === 'department' ? 13 : 9}
                fontWeight={room.id === highlightRoomId ? 800 : 600}
                fill={
                  room.id === highlightRoomId
                    ? 'var(--color-teal-900)'
                    : 'var(--color-navy-700)'
                }
                className="pointer-events-none select-none"
              >
                {room.shortLabel ?? room.label}
              </text>
            </g>
          ))}

        {children}
      </g>
    </svg>
  );
}

function StairTreads({ stair }: { stair: (typeof STAIRS)[0][number] }) {
  const { minX, minY, maxX, maxY } = stair.footprint;
  const alongX = maxX - minX > maxY - minY;
  const lines = [];
  for (let i = 1; i < stair.treads; i++) {
    const t = i / stair.treads;
    lines.push(
      alongX ? (
        <line
          key={i}
          x1={minX + (maxX - minX) * t}
          y1={minY}
          x2={minX + (maxX - minX) * t}
          y2={maxY}
          stroke="var(--color-navy-300)"
          strokeWidth={0.8}
        />
      ) : (
        <line
          key={i}
          x1={minX}
          y1={minY + (maxY - minY) * t}
          x2={maxX}
          y2={minY + (maxY - minY) * t}
          stroke="var(--color-navy-300)"
          strokeWidth={0.8}
        />
      ),
    );
  }
  return (
    <g>
      <rect
        x={minX}
        y={minY}
        width={maxX - minX}
        height={maxY - minY}
        fill="var(--color-map-vertical)"
        stroke="var(--color-navy-300)"
        strokeWidth={0.9}
      />
      {lines}
    </g>
  );
}
