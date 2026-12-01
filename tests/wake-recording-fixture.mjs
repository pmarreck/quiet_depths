// Test scene fixtures use the canonical wake recorder, including its trail aging.
import {call} from './elm-sim.mjs';
export function recordWake(world,sea){world.wake=call('surfaceWake.recordWake',world,sea);}
