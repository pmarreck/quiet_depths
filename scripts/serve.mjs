import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createPreviewServer } from './preview-server.mjs';
const output = process.argv[2];
if (!output) throw new Error('A built site directory is required');
const root = resolve(output);
if(process.argv[3]==='--about'){
  const {releaseVersion,revision}=JSON.parse(await readFile(resolve(root,'build-provenance.json'),'utf8'));
  const os={linux:'linux',darwin:'macos',win32:'mswin'}[process.platform];
  const arch={x64:'amd64',arm64:'arm64'}[process.arch];
  if(!os||!arch)throw new Error('Unsupported preview platform');
  console.log(`Quiet Depths ${releaseVersion} | ${revision??'Build revision unavailable'} | Browser submarine game preview | PF=${os}-${arch}`);
  process.exit(0);
}
const server = createPreviewServer(root, process.env.QUIET_DEPTHS_PREVIEW_MOUNT);
server.listen(Number(process.env.PORT??4173),'127.0.0.1',()=>console.error('Preview at http://127.0.0.1:'+server.address().port));
