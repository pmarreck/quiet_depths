import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {publish, targets} from '../scripts/pages-publisher.mjs';

const commit='a'.repeat(40), old='b'.repeat(40), release='c'.repeat(40);
const hash=input=>execFileSync('git',['hash-object','--stdin'],{input,encoding:'utf8'}).trim();

function fixture(t){
  const site=mkdtempSync(join(tmpdir(),'pages-fixture-'));
  t.after(()=>rmSync(site,{recursive:true,force:true}));
  const info={commit,firstParentBase:commit,baseCommitCount:12,revision:'r12-aaaaaa',status:'verified'};
  writeFileSync(join(site,'build-provenance.json'),JSON.stringify(info));
  writeFileSync(join(site,'index.html'),'ready');
  mkdirSync(join(site,'pkg'));
  writeFileSync(join(site,'pkg/game.wasm'),Buffer.from([0,255,123]));
  const ledger={repository:'pmarreck/quiet_depths',commit_sha:commit,status:'success',
    targets:['checks.x86_64-linux.site','checks.x86_64-linux.elm'].map(target=>({target,status:'success'}))};
  const state={ledger,site,source:commit,published:old,updates:[],written:[],tree:[],current:[]};
  const treeId='d'.repeat(40);
  function api(path,body,method){
    if(!body){
      if(path==='git/ref/heads/yolo')return {object:{sha:state.source}};
      if(path==='git/matching-refs/heads/gh-pages')return state.published?[{ref:'refs/heads/gh-pages',object:{sha:state.published}}]:[];
      if(path==='git/trees/'+treeId+'?recursive=1')return {tree:state.tree,truncated:!!state.truncated};
      if(path==='git/trees/'+state.published+'?recursive=1')return {tree:state.current,truncated:false};
      assert.fail('unexpected read '+path);
    }
    state.written.push(path);
    if(path==='git/blobs')return {sha:hash(Buffer.from(body.content,body.encoding))};
    if(path==='git/trees'){
      assert.equal(body.base_tree,undefined,'drop files removed since the last build');
      state.tree=body.tree.map(({content,sha,...rest})=>({...rest,sha:sha??hash(content)}));
      if(state.damage)state.tree.pop();
      return {sha:treeId};
    }
    if(path==='git/commits'){
      assert.deepEqual(body.parents,state.published?[state.published]:[]);
      assert.equal(body.tree,treeId);
      if(state.advance)state.source=old;
      return {sha:release};
    }
    if(path==='git/refs/heads/gh-pages'){
      assert.equal(method,'PATCH');
      assert.equal(body.force,false);
    }else{
      assert.equal(path,'git/refs');
      assert.equal(body.ref,'refs/heads/gh-pages');
    }
    state.updates.push(body.sha);
    state.published=body.sha;
    state.current=state.tree;
    return {object:{sha:body.sha}};
  }
  state.run=(options={})=>publish({commit,api,check:()=>state.ledger,prepare:()=>({site,count:12,known:new Set()}),...options});
  return state;
}

test('publish only the exact green site and Elm checks, never a badge or an incomplete result',t=>{
  for(const mutate of [
    s=>{s.ledger=undefined;},s=>{s.ledger.repository='elsewhere/quiet_depths';},
    s=>{s.ledger.commit_sha=old;},s=>{s.ledger.status='stopped';},
    s=>{s.ledger.targets.pop();},s=>{s.ledger.targets[0].status='failed';},
    s=>{s.ledger.targets[1].status='skipped';},s=>{s.source=old;}
  ]){
    const state=fixture(t);
    mutate(state);
    assert.throws(state.run);
    assert.deepEqual(state.written,[]);
  }
  const manifest=readFileSync(new URL('../.mechatron-prime/targets',import.meta.url),'utf8');
  assert.deepEqual(manifest.split('\n').filter(line=>line&&!line.startsWith('#')),targets);
});

test('new and existing branches publish exact bytes including binary files, then do nothing on repeat',t=>{
  for(const parent of [null,old]){
    const s=fixture(t);
    s.published=parent;
    s.run({checkOnly:true});
    assert.deepEqual(s.written,[]);
    s.run();
    assert.deepEqual(s.updates,[release]);
    const byPath=Object.fromEntries(s.tree.map(item=>[item.path,item.sha]));
    assert.equal(byPath['.nojekyll'],hash(''));
    for(const path of ['index.html','build-provenance.json','pkg/game.wasm']){
      assert.equal(byPath[path],hash(readFileSync(join(s.site,path))));
    }
    s.written=[];
    s.run();
    assert.deepEqual(s.written,[]);
  }
});

test('a stale source, incomplete remote tree or unsafe release cannot move the Pages branch',t=>{
  for(const mutate of [
    s=>{s.advance=true;},s=>{s.truncated=true;},s=>{s.damage=true;},
    s=>{symlinkSync('index.html',join(s.site,'link'));},
    s=>{writeFileSync(join(s.site,'build-provenance.json'),JSON.stringify({commit:old,status:'verified'}));},
    s=>{mkdirSync(join(s.site,'.github'));writeFileSync(join(s.site,'.github','action'),'unexpected');}
  ]){
    const state=fixture(t);
    mutate(state);
    assert.throws(state.run);
    assert.deepEqual(state.updates,[]);
  }
});
