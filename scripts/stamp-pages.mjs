import assert from 'node:assert/strict';
import {copyFile, mkdir, readdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {stamp} from './site-revision.mjs';

// Work on a fresh Nix output. The original, tested store path stays immutable.
const [site,output,commit,number]=process.argv.slice(2);
assert.match(commit,/^[a-f0-9]{40}$/);
const count=Number(number);
assert.ok(Number.isSafeInteger(count)&&count>0);
const prior=JSON.parse(await readFile(join(site,'build-provenance.json'),'utf8'));
assert.equal(prior.commit,commit);
assert.equal(prior.status,'unavailable');
assert.equal(prior.revision,null);
async function copy(folder){
  await mkdir(join(output,folder));
  for(const entry of await readdir(join(site,folder),{withFileTypes:true})){
    const path=join(folder,entry.name);
    if(entry.isDirectory())await copy(path);
    else{
      assert.ok(entry.isFile(),'Not a regular file: '+path);
      if(!['build-provenance.json','index.html','service-worker.js'].includes(path)){
        await copyFile(join(site,path),join(output,path));
      }
    }
  }
}
await copy('');
await stamp(output,{...prior,baseCommitCount:count,firstParentBase:commit,
  revision:'r'+count+'-'+commit.slice(0,6),status:'verified'},site);
