// Mirrored in elm/Sim/Equipment.elm until the simulation moves to Elm: change both; tests/sim-*.test.mjs hold them equal.
// Condition and repair limits are independent. A light hit may leave more
// working equipment intact than the crew could rebuild after a later hit.
export const SYSTEM_NAMES = {
  diesel: 'DIESEL GENERATOR', fuelTank: 'FUEL TANK / FEED', batteryBank: 'BATTERY BANK',
  tubes: 'BOW TUBES', engine: 'ELECTRIC DRIVE MOTOR', propeller: 'PROPELLER', oxygen: 'AIR / SCRUBBERS',
  ballast: 'BALLAST', planes: 'DIVE PLANES', rudder: 'RUDDER', sonar: 'SONAR',
  periscope: 'PERISCOPE', deckgun: 'DECK GUN', crew: 'REPAIR CREW',
} as const;

export const SYSTEM_KEYS = Object.keys(SYSTEM_NAMES) as (keyof typeof SYSTEM_NAMES)[];
export const BOAT_PARTS = ['hull', ...SYSTEM_KEYS] as const;
export const DRONE_HIT_FACTORS = {hull: 1, mobility: .8, buoyancy: .7, camera: .95} as const;
export const DRONE_PARTS = Object.keys(DRONE_HIT_FACTORS) as (keyof typeof DRONE_HIT_FACTORS)[];

export const operatingFraction = (condition: number) => condition >= 20 ? condition / 100 : 0;

export function conditionLabel(current: number, limit: number, offlineBelow20 = true) {
  if (current === 0) return 'DESTROYED';
  const flag = current < 20 && offlineBelow20 ? ' · OFFLINE' : '';
  const ceiling = limit < 100 ? ' · MAX REPAIR ' + (Math.floor(limit*100)/100) + '%' : '';
  return Math.floor(current) + '%' + flag + ceiling;
}
