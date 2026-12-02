// Mirrored geometry in elm/Sim/Periscope.elm: change both; tests/sim-objectives.test.mjs holds them equal.
import {SUB_DESIGN as hull} from './page-catalog.js';

type Scope = {scope: boolean; scopeTravel?: number};
type Mast = {visible: boolean; position: {y: number}};
const stowedEye = hull.bridgeRoof - 0.2;

export function scopeExtension(s: Scope): number {
  return s.scopeTravel ?? Number(s.scope);
}

export function scopeEyeHeight(s: Scope): number {
  return stowedEye + scopeExtension(s) * (hull.scopeEye - stowedEye);
}

export function applyScopePose(mast: Mast, s: Scope & {systems: {periscope: number}}) {
  mast.position.y = scopeEyeHeight(s) - hull.scopeEye;
  mast.visible = scopeExtension(s) > 0 && s.systems.periscope > 0;
}
