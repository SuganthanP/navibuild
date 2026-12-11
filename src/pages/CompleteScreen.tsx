import { CircleCheckBig, Layers, Stethoscope } from 'lucide-react';
import { TouchButton } from '@/components/TouchButton';
import { useKiosk } from '@/kiosk/KioskProvider';
import { roomById } from '@/data/layout';
import { DOCTORS } from '@/data/departments';
import { FLOORS } from '@/config';

export function CompleteScreen() {
  const { dispatch, destinationRoomId } = useKiosk();
  const room = destinationRoomId === null ? undefined : roomById(destinationRoomId);
  const doctor = DOCTORS.find((d) => d.departmentId === room?.id);

  return (
    <div className="grid h-full place-items-center bg-gradient-to-b from-white to-teal-100 px-16">
      <div className="w-full max-w-3xl text-center">
        <CircleCheckBig size={104} className="mx-auto text-teal-700" aria-hidden />
        <h1 className="mt-8 text-k-2xl font-bold text-navy-900">
          You have reached your destination!
        </h1>

        {room !== undefined && (
          <div className="mt-10 rounded-card bg-white/85 p-9 shadow-card ring-1 ring-teal-300/60">
            <p className="text-k-xl font-bold text-navy-900">{room.label}</p>
            <div className="mt-6 flex items-center justify-center gap-10 text-k-base text-navy-700">
              <span className="flex items-center gap-3">
                <Layers size={28} className="text-teal-700" aria-hidden />
                {FLOORS[room.floor].name}
              </span>
              {doctor !== undefined && (
                <span className="flex items-center gap-3">
                  <Stethoscope size={28} className="text-teal-700" aria-hidden />
                  {doctor.name}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="mt-12 flex justify-center gap-6">
          <TouchButton variant="primary" size="lg" onClick={() => dispatch({ type: 'reset' })}>
            Return to Home
          </TouchButton>
          <TouchButton size="lg" onClick={() => dispatch({ type: 'go', screen: 'departments' })}>
            Find Another Room
          </TouchButton>
        </div>
      </div>
    </div>
  );
}
