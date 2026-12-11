import type { FloorId } from '@/types';
import { FLOORS } from '@/config';

export function FloorTabs({
  active,
  onChange,
  routeFloors,
}: {
  active: FloorId;
  onChange: (floor: FloorId) => void;
  /** Floors the current route passes through, marked with a dot. */
  routeFloors?: FloorId[];
}) {
  return (
    <div
      role="tablist"
      aria-label="Floor"
      className="inline-flex gap-1 rounded-tile bg-sky-100 p-1.5 lg:gap-2 lg:p-2"
    >
      {Object.values(FLOORS).map((floor) => {
        const selected = floor.id === active;
        return (
          <button
            key={floor.id}
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(floor.id)}
            className={`flex min-h-12 items-center gap-2 whitespace-nowrap rounded-tile px-4 text-k-base font-semibold lg:min-h-16 lg:gap-3 lg:px-7 transition-colors duration-100 ${
              selected ? 'bg-white text-navy-900 shadow-card' : 'text-navy-500 active:bg-sky-200'
            }`}
          >
            <span data-short className="sm:hidden">
              {floor.shortName}
            </span>
            <span data-long className="hidden sm:inline">
              {floor.name}
            </span>
            {/* The dot is a nicety; on a phone it costs width the map needs,
                and the selected tab already says which floor is showing. */}
            {routeFloors?.includes(floor.id) && (
              <span
                data-long
                className="hidden h-2.5 w-2.5 rounded-full bg-teal-500 sm:block"
                aria-label="on your route"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
