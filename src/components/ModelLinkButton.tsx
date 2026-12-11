import { Bluetooth, BluetoothConnected, BluetoothOff, Loader, Radar } from 'lucide-react';
import { TouchButton } from './TouchButton';
import { useModelLink } from '@/hooks/useModelLink';

/**
 * Staff-facing control: pairs the kiosk with the physical model.
 *
 * Browsers only open the device chooser from a genuine tap, so this cannot
 * connect by itself on load — someone has to press it once per session.
 */
export function ModelLinkButton() {
  const { status, deviceName, message, attempts, connect, scanAll, disconnect } = useModelLink();

  if (status === 'unsupported') {
    return (
      <span className="flex items-center gap-3 rounded-tile bg-sky-100 px-6 py-4 text-k-sm text-navy-500">
        <BluetoothOff size={24} aria-hidden />
        Model link needs Chrome
      </span>
    );
  }

  if (status === 'connected') {
    return (
      <TouchButton
        variant="quiet"
        icon={<BluetoothConnected size={26} className="text-teal-700" aria-hidden />}
        onClick={disconnect}
        title={deviceName ?? undefined}
      >
        Model connected
      </TouchButton>
    );
  }

  return (
    <span className="flex items-center gap-3">
      <TouchButton
        variant="quiet"
        icon={
          status === 'connecting' ? (
            <Loader size={26} className="animate-spin" aria-hidden />
          ) : (
            <Bluetooth size={26} aria-hidden />
          )
        }
        onClick={connect}
        title={message ?? undefined}
      >
        {status === 'connecting' ? 'Connecting…' : 'Connect model'}
      </TouchButton>

      {/* Only offered once the filtered scan has already come up empty. */}
      {attempts > 0 && status !== 'connecting' && (
        <TouchButton
          variant="quiet"
          className="min-h-16 px-5"
          onClick={scanAll}
          title="List every Bluetooth LE device in range"
          aria-label="Scan all Bluetooth devices"
        >
          <Radar size={24} aria-hidden />
        </TouchButton>
      )}
    </span>
  );
}

/** Compact read-only indicator for screens that should not offer the control. */
export function ModelLinkDot() {
  const { status, lastCommand } = useModelLink();
  if (status === 'unsupported' || status === 'disconnected') return null;
  return (
    <span className="flex items-center gap-2 text-k-xs text-navy-500">
      <span
        className={`h-2.5 w-2.5 rounded-full ${
          status === 'connected' ? 'bg-teal-500' : 'bg-alert-500'
        }`}
      />
      {status === 'connected'
        ? `Model lit${lastCommand !== null && lastCommand !== '0' ? ` · section ${lastCommand}` : ''}`
        : 'Model offline'}
    </span>
  );
}
