import { Building2, CalendarCheck, LifeBuoy, Layers } from 'lucide-react';
import { useKiosk } from '@/kiosk/KioskProvider';
import { TouchButton } from '@/components/TouchButton';
import { FLOORS } from '@/config';
import { ModelLinkButton } from '@/components/ModelLinkButton';

export function WelcomeScreen() {
  const { dispatch } = useKiosk();

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-white to-sky-100">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-16 text-center">
        <h1 className="text-k-3xl font-black tracking-tight text-navy-900">NAVIBUILD</h1>
        <p className="mt-3 text-k-lg font-semibold tracking-[0.18em] text-teal-700 uppercase">
          Smart Hospital Indoor Navigation
        </p>
        <p className="mt-8 text-k-lg text-navy-500">
          Welcome! Let us help you find your destination.
        </p>

        <div className="mt-14 grid w-full max-w-5xl grid-cols-2 gap-8">
          <TouchButton
            variant="primary"
            size="hero"
            className="flex-col"
            icon={<CalendarCheck size={64} aria-hidden />}
            onClick={() => dispatch({ type: 'go', screen: 'appointment' })}
          >
            Find My Appointment
          </TouchButton>
          <TouchButton
            variant="secondary"
            size="hero"
            className="flex-col"
            icon={<Building2 size={64} aria-hidden />}
            onClick={() => dispatch({ type: 'go', screen: 'departments' })}
          >
            Explore Hospital Departments
          </TouchButton>
        </div>
      </div>

      <div className="flex items-center justify-center gap-5 border-t border-navy-100 bg-white px-10 py-6">
        {(Object.values(FLOORS)).map((floor) => (
          <TouchButton
            key={floor.id}
            variant="quiet"
            icon={<Layers size={28} aria-hidden />}
            onClick={() => dispatch({ type: 'browseFloor', floor: floor.id })}
          >
            {floor.name}
          </TouchButton>
        ))}
        <TouchButton
          variant="alert"
          icon={<LifeBuoy size={28} aria-hidden />}
          onClick={() => dispatch({ type: 'go', screen: 'departments' })}
        >
          Emergency Assistance
        </TouchButton>
        <span className="ml-auto">
          <ModelLinkButton />
        </span>
      </div>
    </div>
  );
}
