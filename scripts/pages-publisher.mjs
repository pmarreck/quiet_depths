// The publisher reads static bytes only. No program from an incoming build
// runs with access to the publishing account.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

export const repository='pmarreck/quiet_depths';
export const targets=['checks.x86_64-linux.site','checks.x86_64-linux.elm'];
const branch='refs/heads/gh-pages';

function green(result,commit){
  assert.equal(result?.repository,repository,'no matching CI result');
  assert.equal(result.commit_sha,commit,'wrong CI revision');
  assert.equal(result.status,'success','CI has not passed');
  for(const name of targets){
    assert.equal(result.targets.find(t=>t.target===name)?.status,'success',name);
  }
  assert.ok(result.targets.every(t=>t.status==='success'),'a CI target did not pass');
}

function files(site,count,commit){
  const revision='r'+count+'-'+commit.slice(0,6);
  const result=new Map();
  function add(path,bytes){
    const sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    result.set(path,{sha,bytes});
  }
  function visit(folder){
    for(const e of readdirSync(join(site,folder),{withFileTypes:true})){
      assert.ok(!e.name.startsWith('.')&&!e.name.includes('\\'),'unexpected path '+e.name);
      const path=join(folder,e.name);
      if(e.isDirectory())visit(path);
      else{
        assert.ok(e.isFile(),'not a regular file: '+path);
        add(path,readFileSync(join(site,path)));
      }
    }
  }
  visit('');
  assert.ok(result.has('index.html'));
  const info=JSON.parse(result.get('build-provenance.json').bytes);
  assert.equal(info.status,'verified');
  assert.equal(info.commit,commit);
  assert.equal(info.firstParentBase,commit);
  assert.ok(Number.isSafeInteger(count)&&count>0);
  assert.equal(info.baseCommitCount,count);
  assert.equal(info.revision,revision);
  add('.nojekyll',Buffer.alloc(0));
  return {result,revision};
}

function remoteFiles(api,sha){
  const response=api('git/trees/'+sha+'?recursive=1');
  assert.equal(response.truncated,false,'incomplete GitHub tree');
  return response.tree.filter(e=>e.type!=='tree');
}

function matches(files,tree){
  return tree.length===files.size&&tree.every(e=>e.type==='blob'&&e.mode==='100644'&&files.get(e.path)?.sha===e.sha);
}

// No base tree. Files removed in this release must disappear from Pages.
// Reuse blobs already present on GitHub, including the game's media files.
function upload(api,files,known){
  const entries=[];
  for(const [path,{sha,bytes}] of files){
    const entry={path,mode:'100644',type:'blob'};
    if(!known.has(sha)){
      const text=bytes.toString('utf8');
      if(bytes.length<256*1024&&Buffer.from(text).equals(bytes)){
        entries.push({...entry,content:text});
        continue;
      }
      const blob=api('git/blobs',{encoding:'base64',content:bytes.toString('base64')});
      assert.equal(blob.sha,sha,'uploaded bytes differ for '+path);
      known.add(sha);
    }
    entries.push({...entry,sha});
  }
  const {sha}=api('git/trees',{tree:entries});
  assert.ok(matches(files,remoteFiles(api,sha)),'uploaded tree differs from the verified site');
  return sha;
}

export function publish({commit,api,check,prepare,checkOnly=false}){
  assert.match(commit,/^[a-f0-9]{40}$/);
  function current(){
    green(check(),commit);
    assert.equal(api('git/ref/heads/yolo').object.sha,commit,'source is no longer the yolo tip');
  }
  const tip=()=>api('git/matching-refs/heads/gh-pages').find(ref=>ref.ref===branch)?.object.sha;
  current();
  const {site,count,known}=prepare();
  const {result,revision}=files(site,count,commit);
  const parent=tip();
  const prior=parent?remoteFiles(api,parent):[];
  if(checkOnly)return;
  if(matches(result,prior))return parent;
  for(const item of prior)known.add(item.sha);
  const tree=upload(api,result,known);
  const next=api('git/commits',{message:'Publish '+revision+' from '+commit,tree,parents:parent?[parent]:[]});
  assert.equal(tip(),parent,'publication raced another release');
  current();
  if(parent)api('git/refs/heads/gh-pages',{sha:next.sha,force:false},'PATCH');
  else api('git/refs',{ref:branch,sha:next.sha});
  assert.equal(tip(),next.sha,'Pages branch did not advance');
  return next.sha;
}
