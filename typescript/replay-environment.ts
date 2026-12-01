// Interpolate recorded readings for rendering between worker snapshots.
import {environmentReading, hasEnvironment, rememberEnvironment, carryEnvironment} from './environment-readings.ts';
import type {Environment} from './environment-readings.ts';
type Field = keyof Environment;
type Policy<T> = NonNullable<T> extends number ? 'linear' | 'hold' | 'hour' | 'cycle' | 'clock'
  : T extends {x: number; y: number; z: number} ? 'direction' : 'hold';
// A newly added environment field requires an explicit presentation policy.
const policies = {
  cloud: 'linear', rain: 'linear', storm: 'linear', waveScale: 'linear', waveSpeed: 'linear', wind: 'linear', visibility: 'linear',
  sampledAt: 'clock', wavePhase: 'clock', weather: 'hold', weatherId: 'hold', hour: 'hour', sunAltitude: 'linear',
  daylight: 'linear', twilight: 'linear', phase: 'hold', fog: 'linear', date: 'hold', holiday: 'hold', day: 'hold',
  cycle: 'cycle', illumination: 'linear', moonDirection: 'direction', clearLight: 'linear', moonLight: 'linear',
  sunDirection: 'direction', opticalRange: 'linear', subVisualRange: 'linear', lightRange: 'linear',
  navigationLights: 'hold', seaState: 'hold', flash: 'hold',
} satisfies {[K in Field]-?: Policy<Environment[K]>};
const blend = (a: number, b: number, f: number) => a + (b - a) * f;
const cyclic = (a: number, b: number, f: number, period: number) =>
  ((a + (((b - a + period * 1.5) % period) - period / 2) * f) % period + period) % period;

export function interpolateEnvironment(a: object, b: object, out: {time: number; wavePhase?: number}, f: number): void {
  // Data-only camera/geometry fixtures may omit this channel entirely.
  if (!hasEnvironment(a) && !hasEnvironment(b)) return;
  const left = environmentReading(a), right = environmentReading(b), result = {...left};
  for (const key of Object.keys(policies) as Field[]) {
    const policy = policies[key];
    if (policy === 'hold' || policy === 'clock') continue;
    if (policy === 'direction') {
      const name = key as 'sunDirection' | 'moonDirection', l = left[name], r = right[name];
      result[name] = {x: blend(l.x, r.x, f), y: blend(l.y, r.y, f), z: blend(l.z, r.z, f)};
    } else {
      const l = left[key] as number, r = right[key] as number;
      Reflect.set(result, key, policy === 'hour' ? cyclic(l, r, f, 24) : policy === 'cycle' ? cyclic(l, r, f, 1) : blend(l, r, f));
    }
  }
  rememberEnvironment(out, result);
  carryEnvironment(out, out);
}
