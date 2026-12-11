/**
 * The 3D view borrows the kiosk's palette rather than inventing a second one,
 * so a room is the same colour whether you are looking at the plan or the
 * building. Values are duplicated here because WebGL materials cannot read
 * CSS custom properties.
 */
export const COLOURS = {
  slab: 0xe8eef5,
  slabEdge: 0xc3d2e2,
  wall: 0xf4f8fb,
  wallEdge: 0x9fb4cb,
  department: 0xdceaf6,
  departmentActive: 0xa9e8e0,
  corridor: 0xfafcfe,
  vertical: 0xe2dcf6,
  facility: 0xe9eef2,
  waiting: 0xfff4db,
  emergency: 0xfbe2e6,
  entrance: 0xd9f2e4,
  route: 0x10b5a8,
  routeGlow: 0x6fd8cf,
  marker: 0x0b2545,
  destination: 0x0e8880,
  stair: 0xd8d0f2,
  background: 0xf5fafd,
} as const;

export const KIND_COLOUR: Record<string, number> = {
  department: COLOURS.department,
  corridor: COLOURS.corridor,
  vertical: COLOURS.vertical,
  facility: COLOURS.facility,
  waiting: COLOURS.waiting,
  emergency: COLOURS.emergency,
  entrance: COLOURS.entrance,
};
