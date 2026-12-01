// Lamp and convoy rules are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
import type {Convoy, AlliedLamp} from './convoy-watch-types.ts';
import type {Transmission} from './signal-lamp-types.ts';
export function stationLamp(s: {alliedLamp?: AlliedLamp; convoy?: Convoy}): Transmission | null | undefined {
  const selected = readingsOf(s).lamp.selected;
  let message: Transmission | null | undefined;
  switch (selected) {
    case null: return s.convoy?.message === null ? null : undefined;
    case 'allied': message = s.alliedLamp?.message; break;
    case 'convoy': message = s.convoy?.message; break;
    default: { const unexpected: never = selected; throw new Error('Unknown lamp source: ' + unexpected); }
  }
  if (!message) throw new Error('The selected worker lamp has no message');
  return message;
}
export function signalHail(s: object): string {
  const text = readingsOf(s).lamp.hail;
  if (text === null) throw new Error('This worker lamp has no hail');
  return text;
}
