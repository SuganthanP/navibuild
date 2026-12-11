import { useMemo, useState } from 'react';
import { DoorOpen, Footprints, LifeBuoy, Search, Stethoscope, X } from 'lucide-react';
import { ScreenFrame } from '@/components/ScreenFrame';
import { TouchButton } from '@/components/TouchButton';
import { OnScreenKeyboard } from '@/components/OnScreenKeyboard';
import { useKiosk } from '@/kiosk/KioskProvider';
import { DEPARTMENT_ROOMS, DESTINATIONS, roomById } from '@/data/layout';
import { DOCTORS } from '@/data/departments';
import { FLOORS, formatDistance } from '@/config';
import { findRoute } from '@/services/navigationService';
import type { FloorId, Room } from '@/types';

/** Doctors are searchable too — visitors often know the name, not the room. */
function searchText(room: Room): string {
  const doctors = DOCTORS.filter((d) => d.departmentId === room.id);
  return [room.label, FLOORS[room.floor].name, ...doctors.map((d) => d.name), ...(room.synonyms ?? [])]
    .join(' ')
    .toLowerCase();
}

export function DepartmentsScreen() {
  const { dispatch } = useKiosk();
  const [query, setQuery] = useState('');
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle === '') return DESTINATIONS;
    return DESTINATIONS.filter((room) => searchText(room).includes(needle));
  }, [query]);

  const go = (room: Room) =>
    dispatch({ type: 'selectDestination', roomId: room.id, floor: room.floor });

  /** Clinical rooms are listed by floor; everything else sits under "Getting around". */
  const byFloor = (floor: FloorId) =>
    matches.filter((room) => room.floor === floor && room.kind === 'department');
  const facilities = matches.filter((room) => room.kind !== 'department');

  return (
    <ScreenFrame
      title="Where do you need to go?"
      subtitle={
        query.trim() === ''
          ? `${DEPARTMENT_ROOMS.length} departments, plus reception and the way out`
          : `${matches.length} of ${DESTINATIONS.length} match "${query.trim()}"`
      }
    >
      <div className="flex h-full min-h-0 flex-col gap-5">
        <div className="flex items-center gap-3 rounded-card bg-white px-4 py-2 shadow-card ring-1 ring-navy-100 lg:gap-4 lg:px-7 lg:py-3">
          <Search size={32} className="shrink-0 text-navy-300" aria-hidden />
          <button
            type="button"
            onClick={() => setKeyboardOpen(true)}
            className="min-h-12 flex-1 text-left text-k-base"
          >
            {query === '' ? (
              <span className="text-navy-300">Search by room or doctor</span>
            ) : (
              <span className="font-semibold text-navy-900">{query}</span>
            )}
          </button>
          {query !== '' && (
            <TouchButton
              variant="quiet"
              className="min-h-12 px-6"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <X size={28} aria-hidden />
            </TouchButton>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-2">
          {matches.length === 0 ? (
            <p className="mt-16 text-center text-k-lg text-navy-300">
              Nothing matches that. Try a department, or a doctor's name.
            </p>
          ) : (
            (Object.values(FLOORS) as (typeof FLOORS)[FloorId][]).map((floor) => {
              const rooms = byFloor(floor.id);
              if (rooms.length === 0) return null;
              return (
                <section key={floor.id} className="mb-6">
                  <h2 className="mb-3 text-k-xs font-bold tracking-widest text-navy-500 uppercase">
                    {floor.name}
                  </h2>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 lg:gap-4">
                    {rooms.map((room) => (
                      <RoomTile key={room.id} room={room} onSelect={() => go(room)} />
                    ))}
                  </div>
                </section>
              );
            })
          )}

          {facilities.length > 0 && (
            <section>
              <h2 className="mb-3 text-k-xs font-bold tracking-widest text-navy-500 uppercase">
                Getting around
              </h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 lg:gap-4">
                {facilities.map((room) => (
                  <FacilityTile
                    key={room.id}
                    icon={
                      room.kind === 'emergency' ? (
                        <DoorOpen size={30} aria-hidden />
                      ) : (
                        <LifeBuoy size={30} aria-hidden />
                      )
                    }
                    label={room.label}
                    detail={FLOORS[room.floor].name}
                    onSelect={() => go(room)}
                  />
                ))}
                <FacilityTile
                  icon={<Footprints size={30} aria-hidden />}
                  label="Staircase"
                  detail="Ground to first floor"
                  onSelect={() => {
                    const stair = roomById('r_g_06');
                    if (stair) dispatch({ type: 'selectDestination', roomId: stair.id, floor: 0 });
                  }}
                />
              </div>
            </section>
          )}
        </div>
      </div>

      {keyboardOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-navy-900/50">
          <div className="max-h-[85dvh] overflow-y-auto rounded-t-card bg-sky-50 px-3 pt-4 pb-5 shadow-lift lg:px-10 lg:pt-7 lg:pb-9">
            <div className="mb-4 flex items-center gap-3 lg:mb-6 lg:gap-5">
              <Search size={30} className="text-navy-300" aria-hidden />
              <p className="flex-1 border-b-2 border-teal-500 pb-2 text-k-lg font-semibold text-navy-900">
                {query === '' ? <span className="text-navy-300">Type to search</span> : query}
              </p>
              <TouchButton variant="primary" onClick={() => setKeyboardOpen(false)}>
                Done
              </TouchButton>
            </div>
            <OnScreenKeyboard
              onKey={(character) => setQuery((current) => current + character)}
              onBackspace={() => setQuery((current) => current.slice(0, -1))}
              onClear={() => setQuery('')}
            />
          </div>
        </div>
      )}
    </ScreenFrame>
  );
}

function RoomTile({ room, onSelect }: { room: Room; onSelect: () => void }) {
  const doctor = DOCTORS.find((d) => d.departmentId === room.id);
  const route = findRoute(room.id);
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex min-h-28 flex-col items-start rounded-card bg-white p-4 lg:min-h-36 lg:p-5 text-left shadow-card ring-1 ring-navy-100 transition-[background-color,transform] duration-100 active:scale-[0.99] active:bg-sky-100"
    >
      <DoorOpen size={30} className="text-teal-700" aria-hidden />
      <span className="mt-2 text-k-lg font-bold text-navy-900">{room.label}</span>
      <span className="mt-1 flex items-center gap-2 text-k-sm text-navy-500">
        {doctor !== undefined && (
          <>
            <Stethoscope size={18} aria-hidden />
            {doctor.name}
          </>
        )}
      </span>
      <span className="mt-auto pt-2 text-k-sm font-semibold text-teal-700">
        {route === null ? 'No route' : formatDistance(route.distance)}
      </span>
    </button>
  );
}

function FacilityTile({
  icon,
  label,
  detail,
  onSelect,
}: {
  icon: React.ReactNode;
  label: string;
  detail: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex min-h-24 flex-col items-start rounded-card bg-sky-100 p-4 lg:min-h-28 lg:p-5 text-left ring-1 ring-navy-100 transition-[background-color,transform] duration-100 active:scale-[0.99] active:bg-sky-200"
    >
      <span className="text-navy-700">{icon}</span>
      <span className="mt-2 text-k-base font-bold text-navy-900">{label}</span>
      <span className="text-k-sm text-navy-500">{detail}</span>
    </button>
  );
}
