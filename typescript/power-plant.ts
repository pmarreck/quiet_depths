// Power-plant rules are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
import {surfaceKnots, electricKnots} from './environment-catalog.ts';
export {throttlePercent, throttleOrder} from './throttle.ts';
export const SURFACE_KNOTS = surfaceKnots;
export const ELECTRIC_KNOTS = electricKnots;
export const dieselModes = {charge:'Charge',drive:'Drive',assist:'Battery assist'} as const;
type DieselMode = keyof typeof dieselModes;
export function isDieselMode(value: unknown): value is DieselMode {
  return typeof value === 'string' && Object.hasOwn(dieselModes,value);
}
interface Plant {
  engine: string; depth: number; fuel: number; battery: number;
  systems: Record<string, number>;
}
export const generatorOutput = (s: Plant) => readingsOf(s).plant.generator;
export const batteryOutput = (s: Plant) => readingsOf(s).plant.battery;
export function propulsion(s: Plant & {dieselMode: DieselMode; targetSpeed: number; silent: boolean}) {
  return {...readingsOf(s).plant.propulsion};
}
export const dieselRoutingStatus = (s: Plant & {dieselMode: DieselMode}) => readingsOf(s).plant.routing;
