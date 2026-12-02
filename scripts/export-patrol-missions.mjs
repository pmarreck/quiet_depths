// Run the optimized Elm exporter at build time so patrol ticks never wait on a port.
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const context = {setTimeout, clearTimeout};
runInNewContext(await readFile(process.argv[2], 'utf8'), context);
const app = context.Elm.ExportPatrolMissions.init({flags:null});
const {missions, patrol, encounters} = await new Promise(resolve => app.ports.catalog.subscribe(resolve));
console.log('// Generated from elm/PatrolMission.elm by the Nix build.');
const type = value => JSON.stringify(value).replaceAll('*/', '*\\u002f');
console.log('/** @type {readonly ' + type(missions) + '} */');
console.log('export const missions = [');
for (const mission of missions) console.log('  ' + JSON.stringify(mission) + ',');
console.log('];');
console.log('/** @type {Readonly<' + type(patrol) + '>} */');
console.log('export const patrol = ' + JSON.stringify(patrol) + ';');
console.log('/** @type {Readonly<' + type(encounters) + '>} */');
console.log('export const encounters = ' + JSON.stringify(encounters) + ';');
