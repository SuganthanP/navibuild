import { useCallback, useState } from 'react';
import { ScreenFrame } from '@/components/ScreenFrame';
import { FloorTabs } from '@/components/FloorTabs';
import { FloorSvg } from '@/maps/FloorSvg';
import { Building3D } from '@/maps/Building3D';
import { ViewToggle } from '@/components/ViewToggle';
import type { MapView } from '@/components/ViewToggle';
import { roomById } from '@/data/layout';
import { useKiosk } from '@/kiosk/KioskProvider';
import { BUILDING } from '@/data/layout';
import { FLOORS } from '@/config';

/** Browse mode: no route, tap any room to be taken there. */
export function MapScreen() {
  const { dispatch, activeFloor } = useKiosk();
  const [view, setView] = useState<MapView>('3d');
  const plan = BUILDING.floors[activeFloor];

  // Stable identity, or the scene would re-register the handler every render.
  const selectById = useCallback(
    (roomId: string) => {
      const room = roomById(roomId);
      if (room && room.kind === 'department') {
        dispatch({ type: 'selectDestination', roomId: room.id, floor: room.floor });
      }
    },
    [dispatch],
  );

  return (
    <ScreenFrame
      title="Hospital Map"
      subtitle={`${FLOORS[activeFloor].name} · tap a room for directions`}
    >
      <div className="flex h-full min-h-0 flex-col gap-3 lg:gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FloorTabs
            active={activeFloor}
            onChange={(floor) => dispatch({ type: 'setFloor', floor })}
          />
          <ViewToggle view={view} onChange={setView} />
        </div>
        <div className="min-h-0 flex-1 rounded-card bg-white p-2 shadow-card ring-1 ring-navy-100">
          {view === '3d' ? (
            <Building3D floor={activeFloor} onSelectRoom={selectById} />
          ) : (
            <FloorSvg
              plan={plan}
              onSelectRoom={(room) =>
                dispatch({ type: 'selectDestination', roomId: room.id, floor: room.floor })
              }
            />
          )}
        </div>
      </div>
    </ScreenFrame>
  );
}
