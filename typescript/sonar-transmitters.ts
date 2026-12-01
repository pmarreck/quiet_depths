// Mirrored geometry in elm/Sim/SonarTransmitters.elm: renderer profile dimensions stay paired; tests/sim-leaves.test.mjs holds them equal.
// The imaging sonars as the simulation sees them: which instruments are
// transmitting, how far each profile reaches, how much it exposes the boat to
// a listening enemy, and what falls inside each instrument's beam. Drawing
// the recorder paper is display work and lives in sonar-imager.ts.
import {readingsOf} from './worker-readings.ts';
export type Instrument = 'scribbler' | 'painter';
export type Profile = 'survey' | 'detail';
export const instruments:readonly Instrument[]=['scribbler','painter'];
export type Transmitters=Record<Instrument,Profile|null>;
export function transmissionNotice(s:{imagers:Transmitters}):string{
  const t=s.imagers,key=t.scribbler?(t.painter?'both':'scribbler'):(t.painter?'painter':'off');
  return readingsOf(s).transmission[key];
}
// Fictional instrument presets: listening range in meters and how readily a
// transmission gives the boat away.
export const transmitterProfiles = {
  survey: {range:1600, exposure:.24},
  detail: {range:650, exposure:.56},
} as const satisfies Record<Profile,{range:number;exposure:number}>;
