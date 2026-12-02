import {call} from './elm-sim.mjs';
import {readingsOf} from '../src/worker-readings.js';

export function resourcesText(s, engine) {
  return call('statusLines.resourcesText', engine, {
    fuel: s.fuel, fuelTank: s.systems.fuelTank,
    battery: s.battery, batteryBank: s.systems.batteryBank,
    oxygen: s.oxygen, ahead: readingsOf(s).plantDisplay.availableSpeed,
  });
}

export function stationMessage(world, view, shown, mastKey) {
  return call('statusLines.stationMessage', {view, shown, mastKey, messages: readingsOf(world).viewMessages});
}
