import {readFileSync, readdirSync} from 'node:fs';
export function simulationModules() {
  const dir = new URL('../elm/Sim/', import.meta.url);
  return new Map(readdirSync(dir).filter(name => name.endsWith('.elm')).map(name =>
    [name.slice(0, -4), readFileSync(new URL(name, dir), 'utf8')]));
}
