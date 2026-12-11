import { useEffect, useState } from 'react';
import { ArrowRight, CircleAlert, MapPin, Stethoscope, Layers } from 'lucide-react';
import { ScreenFrame } from '@/components/ScreenFrame';
import { TouchButton } from '@/components/TouchButton';
import { NumericKeypad } from '@/components/NumericKeypad';
import { useKiosk } from '@/kiosk/KioskProvider';
import { appointmentById, doctorById } from '@/data/departments';
import { roomById } from '@/data/layout';
import { findRoute } from '@/services/navigationService';
import { FLOORS, formatDistance, formatWalkingTime } from '@/config';

/**
 * Appointment IDs all read NAV####, so the prefix is printed rather than
 * typed. Four digits is the whole interaction, and the lookup runs as soon
 * as the fourth lands — making the visitor press a separate Search button
 * for a fixed-length code is a step with nothing in it.
 */
const PREFIX = 'NAV';
const DIGITS = 4;

export function AppointmentScreen() {
  const { dispatch, lookupError } = useKiosk();
  const [digits, setDigits] = useState('');

  const appointment = digits.length === DIGITS ? appointmentById(PREFIX + digits) : undefined;
  const doctor = appointment ? doctorById(appointment.doctorId) : undefined;
  const room = appointment ? roomById(appointment.departmentId) : undefined;
  const route = appointment ? findRoute(appointment.departmentId) : null;

  useEffect(() => {
    if (digits.length < DIGITS) {
      dispatch({ type: 'clearLookupError' });
      return;
    }
    if (appointment === undefined) {
      dispatch({
        type: 'appointmentNotFound',
        message: `No appointment found for ${PREFIX}${digits}. Please check your slip, or ask at the desk.`,
      });
    } else {
      dispatch({ type: 'clearLookupError' });
    }
  }, [digits, appointment, dispatch]);

  const push = (digit: string) =>
    setDigits((current) => (current.length >= DIGITS ? current : current + digit));

  return (
    <ScreenFrame
      title="Find My Appointment"
      subtitle="Enter the appointment ID printed on your slip"
    >
      <div className="grid h-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-5 overflow-y-auto lg:grid-cols-[minmax(0,38%)_minmax(0,1fr)] lg:grid-rows-1 lg:gap-10 lg:overflow-hidden">
        <div className="flex flex-col gap-5">
          <div
            className="flex items-center justify-center gap-2 rounded-card bg-white px-6 py-5 shadow-card ring-1 ring-navy-100"
            aria-live="polite"
            aria-label={`Appointment ID ${PREFIX}${digits}`}
          >
            <span className="text-k-xl font-bold tracking-widest text-navy-300">{PREFIX}</span>
            {Array.from({ length: DIGITS }, (_, i) => (
              <span
                key={i}
                className={`w-13 border-b-4 pb-1 text-center text-k-xl font-bold tabular-nums ${
                  digits[i] === undefined
                    ? 'border-navy-100 text-navy-100'
                    : 'border-teal-500 text-navy-900'
                }`}
              >
                {digits[i] ?? '–'}
              </span>
            ))}
          </div>

          <NumericKeypad
            onDigit={push}
            onBackspace={() => setDigits((c) => c.slice(0, -1))}
            onClear={() => setDigits('')}
          />
        </div>

        <div className="min-h-0 overflow-hidden">
          {appointment !== undefined && room !== undefined ? (
            <div className="flex h-full min-h-0 flex-col overflow-y-auto rounded-card bg-white p-8 shadow-card ring-1 ring-navy-100">
              <p className="text-k-sm font-bold tracking-widest text-teal-700 uppercase">
                Appointment {appointment.id}
              </p>
              <p className="mt-3 text-k-2xl font-bold text-navy-900">{room.label}</p>

              <dl className="mt-6 space-y-4 text-k-base">
                <Row icon={<Stethoscope size={30} aria-hidden />} label="Doctor">
                  {doctor?.name ?? 'To be assigned'}
                  {doctor !== undefined && (
                    <span className="block text-k-sm text-navy-500">{doctor.qualification}</span>
                  )}
                </Row>
                <Row icon={<Layers size={30} aria-hidden />} label="Floor">
                  {FLOORS[room.floor].name}
                </Row>
                <Row icon={<MapPin size={30} aria-hidden />} label="Walking distance">
                  {route === null
                    ? 'Route unavailable'
                    : `${formatDistance(route.distance)} · ${formatWalkingTime(
                        route.distance,
                      )}${route.crossFloor ? ' · via the staircase' : ''}`}
                </Row>
              </dl>

              <p className="mt-6 text-k-sm text-navy-500">Scheduled {appointment.slot}</p>

              <div className="mt-auto pt-8">
                <TouchButton
                  variant="primary"
                  size="lg"
                  className="w-full"
                  icon={<ArrowRight size={32} aria-hidden />}
                  onClick={() =>
                    dispatch({
                      type: 'appointmentFound',
                      appointmentId: appointment.id,
                      roomId: appointment.departmentId,
                    })
                  }
                >
                  Start Navigation
                </TouchButton>
              </div>
            </div>
          ) : (
            <div className="grid h-full place-items-center rounded-card border-2 border-dashed border-navy-100 bg-white/60 p-10 text-center">
              {lookupError !== null ? (
                <div className="max-w-md">
                  <CircleAlert size={64} className="mx-auto text-alert-500" aria-hidden />
                  <p className="mt-6 text-k-lg font-semibold text-alert-500">{lookupError}</p>
                  <TouchButton className="mt-8" onClick={() => setDigits('')}>
                    Try again
                  </TouchButton>
                </div>
              ) : (
                <p className="max-w-md text-k-lg text-navy-300">
                  Your appointment details will appear here once you have entered all four digits.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </ScreenFrame>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-5">
      <span className="mt-1 text-teal-700">{icon}</span>
      <div>
        <dt className="text-k-sm text-navy-500">{label}</dt>
        <dd className="font-semibold text-navy-900">{children}</dd>
      </div>
    </div>
  );
}
