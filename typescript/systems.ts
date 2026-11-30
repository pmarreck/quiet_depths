// Boat and drone rules are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
import type {Boat} from './systems-types.ts';
export type {Boat, Drone} from './systems-types.ts';
export {SYSTEM_NAMES} from './equipment.ts';
export const droneDeployReason = (s: Boat): string => readingsOf(s).drone.deployReason;
