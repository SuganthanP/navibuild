import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleCheckBig, Footprints, MapPin, Stethoscope, Navigation } from 'lucide-react';
import { ScreenFrame } from '@/components/ScreenFrame';
import { TouchButton } from '@/components/TouchButton';
import { FloorTabs } from '@/components/FloorTabs';
import { FloorSvg } from '@/maps/FloorSvg';
import { RouteOverlay } from '@/maps/RouteOverlay';
import { Building3D } from '@/maps/Building3D';
import { ViewToggle } from '@/components/ViewToggle';
import type { MapView } from '@/components/ViewToggle';
import { useKiosk } from '@/kiosk/KioskProvider';
import { BUILDING, roomById } from '@/data/layout';
import { DOCTORS } from '@/data/departments';
import { findRoute, startLabel, START_NODE } from '@/services/navigationService';
import { StartPicker } from '@/components/StartPicker';
import { ModelLinkDot } from '@/components/ModelLinkButton';
import { FLOORS, formatDistance, formatWalkingTime } from '@/config';

/**
 * Map beside the written directions.
 *
 * The two are linked: tapping a step moves the marker and, when the step is
 * on the other floor, switches the plan to follow it. A visitor reading
 * step 7 should not have to work out which floor they are looking at.
 */
export function NavigationScreen() {
  const { dispatch, destinationRoomId, activeFloor, appointmentId, startNodeId } = useKiosk();
  const [step, setStep] = useState(0);
  const [view, setView] = useState<MapView>('3d');
  const [pickingStart, setPickingStart] = useState(false);

  const route = useMemo(
    () =>
      destinationRoomId === null
        ? null
        : findRoute(destinationRoomId, startNodeId ?? START_NODE),
    [destinationRoomId, startNodeId],
  );
  const room = destinationRoomId === null ? undefined : roomById(destinationRoomId);
  const doctor = DOCTORS.find((d) => d.departmentId === room?.id);

  const current = route?.instructions[step];

  /**
   * A stair instruction belongs to the floor it departs from, but someone
   * reading "take the staircase up" wants to see where they come out. So the
   * map jumps ahead to the arrival floor for that one step.
   */
  const displayFloor = useMemo(() => {
    if (current === undefined) return undefined;
    const climbing = current.turn === 'stair-up' || current.turn === 'stair-down';
    if (!climbing) return current.floor;
    return route?.instructions[step + 1]?.floor ?? current.floor;
  }, [current, route, step]);

  // Follow the directions onto the right floor as the visitor steps through.
  useEffect(() => {
    if (displayFloor !== undefined && displayFloor !== activeFloor) {
      dispatch({ type: 'setFloor', floor: displayFloor });
    }
  }, [displayFloor, activeFloor, dispatch]);

  useEffect(() => setStep(0), [destinationRoomId, startNodeId]);

  // Keep the active step visible when the list is longer than the panel.
  const activeRef = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [step]);

  if (route !== null && room !== undefined && route.instructions.length === 0) {
    return (
      <ScreenFrame title={room.label} subtitle="You are already here">
        <div className="grid h-full place-items-center text-center">
          <div>
            <MapPin size={72} className="mx-auto text-teal-700" aria-hidden />
            <p className="mt-6 text-k-xl font-bold text-navy-900">
              {room.label} is right where you are standing.
            </p>
            <TouchButton
              variant="primary"
              size="lg"
              className="mt-8"
              onClick={() => dispatch({ type: 'reset' })}
            >
              Return to Home
            </TouchButton>
          </div>
        </div>
      </ScreenFrame>
    );
  }

  if (route === null || room === undefined) {
    return (
      <ScreenFrame title="Directions">
        <p className="text-k-lg text-navy-500">
          No destination chosen yet. Go back and pick a room.
        </p>
      </ScreenFrame>
    );
  }

  const plan = BUILDING.floors[activeFloor];

  return (
    <ScreenFrame
      title={room.label}
      subtitle={[
        FLOORS[room.floor].name,
        doctor?.name,
        `${formatDistance(route.distance)} · ${formatWalkingTime(route.distance)}`,
        appointmentId ?? undefined,
      ]
        .filter(Boolean)
        .join('  ·  ')}
      footer={
        <div className="flex items-center justify-between gap-3 lg:gap-6">
          <TouchButton
            variant="quiet"
            className="min-w-0"
            icon={<Navigation size={22} aria-hidden className="shrink-0" />}
            onClick={() => setPickingStart(true)}
          >
            <span className="truncate">
              <span className="hidden sm:inline">Starting from </span>
              {startLabel(startNodeId)}
            </span>
          </TouchButton>
          {/* Hidden below lg: at tablet width this sentence wrapped to one
              word per line and pushed the controls apart. The same fact is
              already on the floor tabs, which dot every floor on the route. */}
          <div className="hidden flex-1 flex-col items-end gap-1 lg:flex">
            <p className="text-k-xs text-navy-500">
              {route.crossFloor
                ? 'This route uses the staircase between floors.'
                : 'This route stays on one floor.'}
            </p>
            <ModelLinkDot />
          </div>
          <TouchButton
            variant="primary"
            size="lg"
            icon={<CircleCheckBig size={30} aria-hidden />}
            onClick={() => dispatch({ type: 'arrive' })}
          >
            I have arrived
          </TouchButton>
        </div>
      }
    >
      <div className="grid h-full min-h-0 grid-rows-[minmax(0,1.1fr)_minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,32%)] lg:grid-rows-1 lg:gap-8">
        <div className="flex min-h-0 flex-col gap-3 lg:gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FloorTabs
              active={activeFloor}
              onChange={(floor) => dispatch({ type: 'setFloor', floor })}
              routeFloors={route.segments.map((s) => s.floor)}
            />
            <ViewToggle view={view} onChange={setView} />
          </div>
          <div className="min-h-0 flex-1 rounded-card bg-white p-2 shadow-card ring-1 ring-navy-100">
            {view === '3d' ? (
              <Building3D floor={activeFloor} route={route} highlightRoomId={room.id} />
            ) : (
              <FloorSvg plan={plan} highlightRoomId={room.id} dimUnselected>
                <RouteOverlay
                  route={route}
                  floor={activeFloor}
                  activePoint={
                    current !== undefined &&
                    current.floor === activeFloor &&
                    current.turn !== 'stair-up' &&
                    current.turn !== 'stair-down'
                      ? current.at
                      : null
                  }
                />
              </FloorSvg>
            )}
          </div>
        </div>

        <ol className="min-h-0 space-y-3 overflow-y-auto pr-2">
          {route.instructions.map((instruction, index) => {
            const active = index === step;
            return (
              <li key={instruction.index} ref={active ? activeRef : null}>
                <button
                  type="button"
                  onClick={() => setStep(index)}
                  className={`flex w-full items-start gap-4 rounded-tile p-4 text-left transition-colors duration-100 ${
                    active
                      ? 'bg-teal-500 text-white shadow-card'
                      : 'bg-white text-navy-900 ring-1 ring-navy-100 active:bg-sky-100'
                  }`}
                >
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-k-sm font-bold ${
                      active ? 'bg-white/25 text-white' : 'bg-sky-100 text-navy-700'
                    }`}
                  >
                    {instruction.turn === 'stair-up' || instruction.turn === 'stair-down' ? (
                      <Footprints size={20} aria-hidden />
                    ) : instruction.turn === 'arrive' ? (
                      <MapPin size={20} aria-hidden />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span className="pt-1 text-k-sm leading-snug">{instruction.text}</span>
                </button>
              </li>
            );
          })}

          {doctor !== undefined && (
            <li className="flex items-center gap-4 rounded-tile bg-sky-100 p-4">
              <Stethoscope size={26} className="shrink-0 text-navy-700" aria-hidden />
              <span className="text-k-sm text-navy-700">
                {doctor.name} · {doctor.qualification}
              </span>
            </li>
          )}
        </ol>
      </div>

      {pickingStart && (
        <StartPicker
          current={startNodeId}
          excludeNodeId={room.doorNode}
          onPick={(nodeId) => {
            dispatch({ type: 'setStart', nodeId });
            setPickingStart(false);
          }}
          onClose={() => setPickingStart(false)}
        />
      )}
    </ScreenFrame>
  );
}
