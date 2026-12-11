# NAVIBUILD — Smart Hospital Indoor Navigation

Touchscreen kiosk web app for indoor wayfinding in a two-floor hospital.
The floor plans are derived from the project's own CAD model
(`Hospital_Navibuild_450.step`), not redrawn by hand.

## Running it

Requires Node 20 or newer (built against Node 22).

```bash
npm install
npm run dev
```

The dev server binds to all interfaces, so the kiosk tablet can reach it over
the same Wi-Fi network at `http://<your-pc-ip>:5173`. On Windows the first run
usually raises a Defender firewall prompt — allow Node on private networks, or
the tablet will see nothing.

```bash
npm run build     # type-check, then production bundle into dist/
npm run preview   # serve dist/ for a realistic kiosk test
npm test          # unit tests
```

## Kiosk setup

Target resolution is 1280 × 800, landscape. Open the app in Chrome on the
tablet and use "Add to Home screen" — launching from that shortcut runs it
without browser chrome. The first touch of each session also requests
fullscreen where the browser supports it.

A session resets to the welcome screen after 90 seconds of inactivity, with a
10-second warning first so that a visitor who is reading directions is not cut
off mid-sentence.

## Units and scale

All geometry is in **model millimetres**, straight from the STEP file, and
`MODEL_SCALE` in `src/config.ts` turns those into real-world distances.

It is set to **1:50**, which is the only scale at which the model's own
proportions describe a hospital: 4.15 m floor to floor, consulting rooms
4.8 x 7.2 m, a 5 m concourse and a 23 x 13 m wing. At 1:30 the ceilings would
be 2.5 m; at 1:75, 6.2 m. The longest route in the building comes to 32 m,
walked in under a minute.

Change that one number and every distance and instruction in the kiosk
rescales — nothing else reads raw coordinates.

## The physical model

The kiosk lights the matching LED block on the MDF model when it shows
directions, and clears it when the session ends.

**The firmware had to change.** Web Bluetooth — the only way a browser can
reach hardware — speaks BLE GATT and cannot open a Bluetooth Classic serial
port, so a `BluetoothSerial` sketch can never be reached from a web page.
`firmware/navibuild_ble/navibuild_ble.ino` is the same controller over BLE:
identical commands, colours, brightness and 30-second auto-clear, different
transport. Flash that and the kiosk can talk to it.

**Web Bluetooth needs a secure origin.** `http://192.168.x.x:5173` is not
one, so the Connect button will do nothing over plain HTTP on the tablet.
Use:

```bash
npm run dev:secure
```

which serves HTTPS with a self-signed certificate. The tablet will warn once
about the certificate — accept it and Web Bluetooth becomes available. The
alternative is adding the origin to
`chrome://flags/#unsafely-treat-insecure-origin-as-secure` on the tablet.

**Pairing** is a tap on *Connect model* on the welcome screen. Browsers only
open the device chooser from a real user gesture, so this cannot happen
automatically on load; it is a once-per-session action for staff.

While the welcome screen sits untouched for six seconds, the model runs an
attract chase: the eight blocks light in turn along the walking path. Any
touch stops it and clears the strip, and it starts again once the screen has
been left alone. It cycles rather than blinking all eight together because
the firmware lights exactly one block at a time — each command clears the
strip before painting its own twelve LEDs, and there is no all-on command.

The wiring lives in `src/data/ledMap.ts` — room id to command character. The
strip is laid along the walking path rather than in room-number order, so the
blocks run Neuro, Eye, ENT, Emergency across the ground floor, then Cardio,
Ortho, Gyno, Radio above. Each room owns twelve consecutive LEDs: block 1 is
0-11, block 8 is 84-95, 96 in total.

Only one block is lit at a time, so the draw stays near 0.7 A at the
firmware's brightness even on a 96-LED strip.

Browser support: Chrome on Android, Windows, macOS and Linux. Safari and
Firefox have no Web Bluetooth, and the kiosk shows "Model link needs Chrome"
rather than failing.

## Choosing a start point

Routes are measured from the main entrance, where the kiosk stands — right
for almost every visitor. Someone already inside the building can tap
**Starting from** on the directions screen and say where they actually are:
the entrance, either staircase landing, or any room door. The destination is
excluded from the list, and the route, the map and the written directions all
follow the new start.

## The 3D view

The map defaults to a three-dimensional model of the building, extruded from
the same extracted data as the plan — wall plates at their real thickness and
height, the staircase rebuilt step by step, and room floors coloured as they
are on the plan. Drag to orbit, pinch or scroll to zoom.

The focused storey is drawn solid and the other is ghosted, so a cross-floor
route can be seen climbing the stairs rather than disappearing on one floor
and reappearing on the next. A marker walks the route on a loop.

`Plan` on the view toggle returns to the flat SVG. Both read the same layout
JSON; neither is a redrawing of the other.

## Layout

```
src/
  components/   Reusable kiosk UI (buttons, cards, screen chrome)
  pages/        One file per screen
  maps/         SVG floor plan and the three.js building
    three/      Scene, geometry builders, palette, coordinate mapping
  data/         Hospital records and extracted layout JSON
  services/     Routing graph, pathfinding, instruction generation
  hooks/        Idle timeout, fullscreen
  types/        Domain types
  config.ts     Scale, floor metadata, timeouts, turn thresholds
tools/
  extract-layout/   STEP → layout JSON (re-run when the CAD changes)
firmware/
  navibuild_ble/    ESP32 BLE LED controller for the physical model
```

UI, hospital data, layout geometry and the routing algorithm are kept separate
so that a change to the building does not touch the interface, and vice versa.

## Build status

| Phase | Scope | State |
|---|---|---|
| 1 | Scaffold, theme, type system, kiosk shell, idle timeout | done |
| 2 | CAD extraction → floor plan JSON | done |
| 3 | Routing graph, pathfinding, instruction generation | done |
| 4 | Appointment, departments, search, arrival screens | done |
| 5 | Interactive map and directions screens | done |
| 6 | Full test pass and documentation | pending |

Rooms are numbered placeholders. The CAD carries its room names as engraved
3D lettering rather than text, so nothing can be read back from the model —
edit `ROOM_LABELS` in `src/data/layout/index.ts` to name them.

## Regenerating the plan from CAD

```bash
node tools/extract-layout/extract.mjs path/to/Hospital_Navibuild_450.step \
  --out src/data/layout --plan docs/floor-plan.svg
```

Sections the model at both storey heights, recovers rooms by flood fill,
infers doorways from the signage plates, and writes one JSON file per floor
plus a numbered plan to label against. Nothing reads the STEP file at runtime.

## Inspecting routes without the UI

```bash
npm run routes
```

Prints every route with full turn-by-turn text, the appointment lookups and
nearest-exit distances.

## Prototype data

All patient, doctor and appointment records are fictional and local to the
repository. The app contacts no external service.
