// The remaining TypeScript rules and presentation geometry mirrored in Elm.
import {readFileSync, readdirSync} from 'node:fs';
export function simulationModules() {
  const dir = new URL('../typescript/', import.meta.url);
  return new Map(readdirSync(dir).filter(n => n.endsWith('.ts')).flatMap(n => {
    const source = readFileSync(new URL(n, dir), 'utf8');
    return /^\/\/ Mirrored (?:geometry )?in elm\/Sim\//.test(source) ? [[n.slice(0, -3), source]] : [];
  }));
}
