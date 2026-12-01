// Paired renderer/input geometry, arithmetic and worker protocol contracts.
import {readFileSync, readdirSync} from 'node:fs';
export function simulationModules() {
  const dir = new URL('../typescript/', import.meta.url);
  return new Map(readdirSync(dir).filter(n => n.endsWith('.ts')).flatMap(n => {
    const source = readFileSync(new URL(n, dir), 'utf8');
    return /^\/\/ Mirrored (?:(?:geometry|protocol) )?in elm\/Sim\//.test(source) ? [[n.slice(0, -3), source]] : [];
  }));
}
