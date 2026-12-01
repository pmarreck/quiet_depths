// Equipment names and keys shared by page readers and the wire schema.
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
