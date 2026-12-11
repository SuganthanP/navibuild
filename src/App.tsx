import { useKiosk } from '@/kiosk/KioskProvider';
import { useIdleTimeout } from '@/hooks/useIdleTimeout';
import { useFullscreenOnTouch } from '@/hooks/useFullscreenOnTouch';
import { useModelSync } from '@/hooks/useModelSync';
import { IdleOverlay } from '@/components/IdleOverlay';
import { WelcomeScreen } from '@/pages/WelcomeScreen';
import { AppointmentScreen } from '@/pages/AppointmentScreen';
import { DepartmentsScreen } from '@/pages/DepartmentsScreen';
import { EmergencyScreen } from '@/pages/EmergencyScreen';
import { MapScreen } from '@/pages/MapScreen';
import { NavigationScreen } from '@/pages/NavigationScreen';
import { CompleteScreen } from '@/pages/CompleteScreen';
import type { Screen } from '@/types';

const SCREENS: Record<Screen, () => React.JSX.Element> = {
  welcome: WelcomeScreen,
  appointment: AppointmentScreen,
  departments: DepartmentsScreen,
  emergency: EmergencyScreen,
  map: MapScreen,
  navigation: NavigationScreen,
  complete: CompleteScreen,
};

export default function App() {
  const { screen, destinationRoomId, dispatch } = useKiosk();

  useFullscreenOnTouch();
  useModelSync(screen, destinationRoomId);

  // No point counting down on the welcome screen — it is already the
  // state the timeout would return us to.
  const { warning, secondsLeft, reset } = useIdleTimeout(
    () => dispatch({ type: 'reset' }),
    screen !== 'welcome',
  );

  const Current = SCREENS[screen];

  return (
    <div className="h-full w-full overflow-hidden">
      <Current />
      {warning && <IdleOverlay secondsLeft={secondsLeft} onStay={reset} />}
    </div>
  );
}
