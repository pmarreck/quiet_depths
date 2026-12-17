import { mkdir, readdir, cp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { wreckPlateModule } from './wreck-plates.mjs';
import { stamp } from './site-revision.mjs';

const output = process.argv[2];
if (!output) throw new Error('A fresh output directory is required');
const provenance = JSON.parse(process.argv[3]);

for (const name of await readdir('src')) {
  if (!name.endsWith('.js')) continue;
  const file = 'src/' + name;
  const result = spawnSync(process.execPath, ['--check',file], {stdio:'inherit'});
  if (result.status !== 0) process.exit(result.status || 1);
}
await mkdir(output);
await cp('src', output, { recursive: true });
await cp('vendor', join(output, 'vendor'), { recursive: true });
await writeFile(join(output, 'wreck-plates.js'), wreckPlateModule(), {flag:'wx'});
await stamp(output,provenance);
console.log('Built static game');
