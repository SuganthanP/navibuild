import { DoorOpen, LifeBuoy, Phone, Siren } from 'lucide-react';
import type { ReactNode } from 'react';
import { ScreenFrame } from '@/components/ScreenFrame';
import { useKiosk } from '@/kiosk/KioskProvider';
import { roomById } from '@/data/layout';
import { findRoute } from '@/services/navigationService';
import { HELP_NUMBER, formatDistance } from '@/config';
import type { Room } from '@/types';

/**
 * What the Emergency Assistance button leads to.
 *
 * Three things a frightened or unwell visitor might actually want, each one
 * tap away and each routed like any other destination: the emergency
 * department, the way out, and a person to ask. No menus, no search.
 *
 * The kiosk cannot summon anyone — it is a screen on a wall — so it says so
 * plainly rather than implying help has been called.
 */
export function EmergencyScreen() {
  const { dispatch } = useKiosk();

  const go = (room: Room | undefined) => {
    if (room === undefined) return;
    dispatch({ type: 'selectDestination', roomId: room.id, floor: room.floor });
  };

  const emergency = roomById('r_g_01');
  const exit = roomById('r_g_exit');
  const reception = roomById('r_g_reception');

  return (
    <ScreenFrame
      title="Emergency assistance"
      subtitle="Choose what you need and the map will take you there"
    >
      <div className="flex h-full min-h-0 flex-col justify-center gap-6 overflow-y-auto">
        {/* Tiles keep their own height rather than stretching to the panel:
            a half-empty card the height of the screen reads as a loading
            state, not a button. */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Choice
            tone="alert"
            icon={<Siren className="size-10 lg:size-14" aria-hidden />}
            title="Emergency Department"
            detail={emergency === undefined ? '' : distanceOf(emergency)}
            onSelect={() => go(emergency)}
          />
          <Choice
            tone="plain"
            icon={<DoorOpen className="size-10 lg:size-14" aria-hidden />}
            title="Nearest Exit"
            detail={exit === undefined ? '' : distanceOf(exit)}
            onSelect={() => go(exit)}
          />
          <Choice
            tone="plain"
            icon={<LifeBuoy className="size-10 lg:size-14" aria-hidden />}
            title="Reception"
            detail={reception === undefined ? 'Ask a member of staff' : distanceOf(reception)}
            onSelect={() => go(reception)}
          />
        </div>

        <div className="flex items-center gap-5 rounded-card bg-alert-100 px-6 py-5">
          <Phone className="size-8 shrink-0 text-alert-700" aria-hidden />
          <p className="text-k-sm text-navy-900">
            {HELP_NUMBER === null ? (
              <>
                In an emergency, tell any member of hospital staff. This screen cannot
                call for help.
              </>
            ) : (
              <>
                In an emergency, call <strong>{HELP_NUMBER}</strong> from any hospital
                phone, or tell a member of staff. This screen cannot call for help.
              </>
            )}
          </p>
        </div>
      </div>
    </ScreenFrame>
  );
}

function distanceOf(room: Room): string {
  const route = findRoute(room.id);
  if (route === null) return '';
  if (route.distance === 0) return 'You are here';
  return `${formatDistance(route.distance)} from here`;
}

function Choice({
  tone,
  icon,
  title,
  detail,
  onSelect,
}: {
  tone: 'alert' | 'plain';
  icon: ReactNode;
  title: string;
  detail: string;
  onSelect: () => void;
}) {
  const alert = tone === 'alert';
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex min-h-40 flex-col items-start justify-center gap-3 rounded-card p-6 text-left shadow-card transition-[background-color,transform] duration-100 active:scale-[0.99] lg:min-h-52 lg:p-8 ${
        alert
          ? 'bg-alert-500 text-white active:bg-alert-700'
          : 'bg-white text-navy-900 ring-1 ring-navy-100 active:bg-sky-100'
      }`}
    >
      <span className={alert ? 'text-white' : 'text-teal-700'}>{icon}</span>
      <span className="text-k-lg font-bold">{title}</span>
      {detail !== '' && (
        <span className={`text-k-sm ${alert ? 'text-white/85' : 'text-navy-500'}`}>
          {detail}
        </span>
      )}
    </button>
  );
}
