/**
 * Link to the physical hospital model over Web Bluetooth.
 *
 * Web Bluetooth speaks BLE GATT only — it cannot open a Bluetooth Classic
 * serial port, which is what `BluetoothSerial` on the ESP32 provides. The
 * firmware in `firmware/navibuild_ble` therefore exposes the same command
 * set over the Nordic UART service, and this talks to that.
 *
 * Nothing here is allowed to throw into the kiosk. A hospital map that stops
 * giving directions because a model is unplugged would be a worse product
 * than one with dark LEDs.
 */

const NUS_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
/** Characteristic the kiosk writes to; "RX" is named from the ESP32's side. */
const NUS_RX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';

export type LinkStatus =
  | 'unsupported'
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export interface LinkState {
  status: LinkStatus;
  deviceName: string | null;
  /** Last command actually written, for the diagnostics line. */
  lastCommand: string | null;
  message: string | null;
  /** Connection attempts this session, used to offer the wider scan. */
  attempts: number;
}

type Listener = (state: LinkState) => void;

const supported =
  typeof navigator !== 'undefined' && 'bluetooth' in navigator && navigator.bluetooth !== undefined;

let state: LinkState = {
  status: supported ? 'disconnected' : 'unsupported',
  deviceName: null,
  lastCommand: null,
  attempts: 0,
  message: supported
    ? null
    : 'This browser has no Web Bluetooth. Use Chrome on Android, Windows, macOS or Linux.',
};

const listeners = new Set<Listener>();
let device: BluetoothDevice | null = null;
let characteristic: BluetoothRemoteGATTCharacteristic | null = null;

function update(patch: Partial<LinkState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener(state);
}

export const getLinkState = (): LinkState => state;

export function subscribeLink(listener: Listener): () => void {
  listeners.add(listener);
  listener(state);
  return () => listeners.delete(listener);
}

function handleDisconnect() {
  characteristic = null;
  update({
    status: 'disconnected',
    message: 'The model disconnected. Tap to reconnect.',
  });
}

/**
 * Must be called from a tap. Browsers only show the device chooser in
 * response to a real user gesture, so this cannot run on page load.
 *
 * `acceptAll` drops the filters and lists every BLE device in range. It is a
 * diagnostic: if the model appears there but not in the filtered list, the
 * firmware is advertising under an unexpected name or without the UART
 * service. If it appears in neither, it is not advertising over BLE at all —
 * which is what a Bluetooth Classic sketch looks like from a browser.
 */
export async function connectModel(
  { acceptAll = false }: { acceptAll?: boolean } = {},
): Promise<boolean> {
  if (!supported) return false;
  update({ status: 'connecting', message: null, attempts: state.attempts + 1 });

  try {
    device = await navigator.bluetooth.requestDevice(
      acceptAll
        ? { acceptAllDevices: true, optionalServices: [NUS_SERVICE] }
        : {
            filters: [{ namePrefix: 'NAVIBUILD' }, { services: [NUS_SERVICE] }],
            optionalServices: [NUS_SERVICE],
          },
    );

    device.addEventListener('gattserverdisconnected', handleDisconnect);

    const server = await device.gatt?.connect();
    if (server === undefined) throw new Error('No GATT server on that device.');

    let service;
    try {
      service = await server.getPrimaryService(NUS_SERVICE);
    } catch {
      throw new Error(
        `${device.name ?? 'That device'} has no UART service — it is probably not running the NAVIBUILD BLE firmware.`,
      );
    }
    characteristic = await service.getCharacteristic(NUS_RX);

    update({
      status: 'connected',
      deviceName: device.name ?? 'Hospital model',
      message: null,
    });
    return true;
  } catch (error) {
    characteristic = null;
    // A cancelled chooser is not a failure worth shouting about.
    const cancelled = error instanceof DOMException && error.name === 'NotFoundError';
    update({
      status: cancelled ? 'disconnected' : 'error',
      message: cancelled
        ? null
        : error instanceof Error
          ? error.message
          : 'Could not reach the model.',
    });
    return false;
  }
}

export function disconnectModel(): void {
  try {
    device?.removeEventListener('gattserverdisconnected', handleDisconnect);
    device?.gatt?.disconnect();
  } catch {
    /* already gone */
  }
  device = null;
  characteristic = null;
  update({ status: supported ? 'disconnected' : 'unsupported', deviceName: null, message: null });
}

/**
 * Write one command. Returns false when there is nothing to write to, which
 * callers are free to ignore — the kiosk works with no model attached.
 */
export async function sendCommand(command: string): Promise<boolean> {
  if (characteristic === null) return false;
  try {
    const payload = new TextEncoder().encode(`${command}\n`);
    // writeValueWithoutResponse is the fast path; some stacks only offer the
    // acknowledged write, so fall back rather than dropping the command.
    if (characteristic.properties.writeWithoutResponse) {
      await characteristic.writeValueWithoutResponse(payload);
    } else {
      await characteristic.writeValueWithResponse(payload);
    }
    update({ lastCommand: command, message: null });
    return true;
  } catch (error) {
    update({
      status: 'error',
      message: error instanceof Error ? error.message : 'Write failed.',
    });
    return false;
  }
}

export const isLinkSupported = supported;
