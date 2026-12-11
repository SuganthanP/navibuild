import { DoorOpen, Footprints, LogIn, X } from 'lucide-react';
import { TouchButton } from './TouchButton';
import { startOptions } from '@/services/navigationService';
import { FLOORS } from '@/config';
import type { FloorId } from '@/types';

const ICON = {
  entrance: <LogIn size={28} aria-hidden />,
  stair: <Footprints size={28} aria-hidden />,
  room: <DoorOpen size={28} aria-hidden />,
};

/**
 * Lets someone already inside the building say where they are.
 *
 * The kiosk sits at the entrance, so that stays the default and the first
 * option. This is for the visitor who has walked back to the screen from
 * somewhere else and would otherwise be given directions from a door they
 * are nowhere near.
 */
export function StartPicker({
  current,
  excludeNodeId,
  onPick,
  onClose,
}: {
  current: string | null;
  /** The destination — standing in it is not a journey. */
  excludeNodeId?: string;
  onPick: (nodeId: string | null) => void;
  onClose: () => void;
}) {
  const options = startOptions().filter((option) => option.nodeId !== excludeNodeId);
  const entrance = options.find((option) => option.kind === 'entrance');
  const byFloor = (floor: FloorId) =>
    options.filter((option) => option.floor === floor && option.kind !== 'entrance');

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy-900/60 p-4 lg:p-10">
      <div className="max-h-full w-full max-w-4xl overflow-y-auto rounded-card bg-white p-5 shadow-lift lg:p-9">
        <div className="mb-7 flex items-start justify-between gap-6">
          <div>
            <h2 className="text-k-xl font-bold text-navy-900">Where are you now?</h2>
            <p className="mt-1 text-k-sm text-navy-500">
              Directions are measured from here.
            </p>
          </div>
          <TouchButton variant="quiet" onClick={onClose} aria-label="Close">
            <X size={28} aria-hidden />
          </TouchButton>
        </div>

        {entrance !== undefined && (
          <button
            type="button"
            onClick={() => onPick(null)}
            className={`mb-7 flex w-full items-center gap-5 rounded-card p-6 text-left ring-2 transition-colors duration-100 ${
              current === null
                ? 'bg-teal-500 text-white ring-teal-700'
                : 'bg-sky-100 text-navy-900 ring-transparent active:bg-sky-200'
            }`}
          >
            <span className={current === null ? 'text-white' : 'text-navy-700'}>
              {ICON.entrance}
            </span>
            <span>
              <span className="block text-k-lg font-bold">Main Entrance</span>
              <span
                className={`block text-k-sm ${current === null ? 'text-white/80' : 'text-navy-500'}`}
              >
                Where this kiosk is — the usual answer
              </span>
            </span>
          </button>
        )}

        {(Object.values(FLOORS) as { id: FloorId; name: string }[]).map((floor) => {
          const items = byFloor(floor.id);
          if (items.length === 0) return null;
          return (
            <section key={floor.id} className="mb-6">
              <h3 className="mb-3 text-k-xs font-bold tracking-widest text-navy-500 uppercase">
                {floor.name}
              </h3>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
                {items.map((option) => {
                  const selected = option.nodeId === current;
                  return (
                    <button
                      key={option.nodeId}
                      type="button"
                      onClick={() => onPick(option.nodeId)}
                      className={`flex min-h-24 flex-col items-start gap-2 rounded-tile p-5 text-left ring-1 transition-colors duration-100 ${
                        selected
                          ? 'bg-teal-500 text-white ring-teal-700'
                          : 'bg-white text-navy-900 ring-navy-100 active:bg-sky-100'
                      }`}
                    >
                      <span className={selected ? 'text-white' : 'text-teal-700'}>
                        {ICON[option.kind]}
                      </span>
                      <span className="text-k-base font-semibold">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
