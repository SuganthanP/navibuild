import { Building2, CalendarCheck, LifeBuoy, Layers } from 'lucide-react';
import { useKiosk } from '@/kiosk/KioskProvider';
import { TouchButton } from '@/components/TouchButton';
import { FLOORS } from '@/config';
import { ModelLinkButton } from '@/components/ModelLinkButton';

export function WelcomeScreen() {
  const { dispatch } = useKiosk();

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-white to-sky-100">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center lg:px-16">
        <h1 className="text-k-3xl font-black tracking-tight text-navy-900">NAVIBUILD</h1>
        <p className="mt-3 text-k-lg font-semibold tracking-[0.18em] text-teal-700 uppercase">
          Indoor Hospital Navigation System
        </p>
        <p className="mt-5 text-k-lg text-navy-500 lg:mt-8">
          Welcome! Let us help you find your destination.
        </p>

        <div className="mt-8 grid w-full max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 lg:mt-14 lg:gap-8">
          <TouchButton
            variant="primary"
            size="hero"
            className="flex-col"
            icon={<CalendarCheck className="size-10 lg:size-16" aria-hidden />}
            onClick={() => dispatch({ type: 'go', screen: 'appointment' })}
          >
            Find My Appointment
          </TouchButton>
          <TouchButton
            variant="secondary"
            size="hero"
            className="flex-col"
            icon={<Building2 className="size-10 lg:size-16" aria-hidden />}
            onClick={() => dispatch({ type: 'go', screen: 'departments' })}
          >
            Explore Hospital Departments
          </TouchButton>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-navy-100 bg-white px-4 py-4 lg:gap-5 lg:px-10 lg:py-6">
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
          onClick={() => dispatch({ type: 'go', screen: 'emergency' })}
        >
          Emergency Assistance
        </TouchButton>
        <span className="lg:ml-auto">
          <ModelLinkButton />
        </span>
      </div>
    </div>
  );
}
