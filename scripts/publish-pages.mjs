// Installed on the CI host as an immutable user service. Its private
// working directory contains a bare mirror and one receipt per release.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {publish,repository,targets} from './pages-publisher.mjs';

process.umask(0o077);
const roots=process.env.QD_CI_ROOTS;
assert.ok(roots,'Set QD_CI_ROOTS to the directory of yolo target roots');
const paths=()=>targets.map(name=>realpathSync(join(roots,name,'out')));
const [sitePath,elmPath]=paths();
const {commit}=JSON.parse(readFileSync(join(sitePath,'build-provenance.json')));
assert.match(commit,/^[a-f0-9]{40}$/);
const mode=process.argv[2];
assert.ok(['--publish','--check','--timer'].includes(mode),'expected --check, --publish or --timer');
const receipt=commit+'.published';
if(mode==='--timer'&&existsSync(receipt))process.exit(0);

const run=(bin,args,input)=>execFileSync(bin,args,{input,encoding:'utf8',
  stdio:['pipe','pipe','inherit'],maxBuffer:32*1024*1024}).trim();
function api(path,body,method='POST'){
  const args=['api','--hostname','github.com','repos/'+repository+'/'+path];
  if(body)assert.notEqual(mode,'--check','writes are disabled during a dry run');
  if(path==='git/commits'){
    const {login,id}=JSON.parse(run('gh',['api','--hostname','github.com','user','--jq','{login,id}']));
    const author={name:login,email:id+'+'+login+'@users.noreply.github.com'};
    body={...body,author,committer:author};
  }
  if(body)args.push('--method',method,'--input','-');
  return JSON.parse(run('gh',args,body?JSON.stringify(body):undefined));
}
function check(){
  assert.deepEqual(paths(),[sitePath,elmPath],'the CI outputs changed');
  const data=JSON.parse(run('mechatron-ci',['log','--project','quiet_depths','--commit',commit,'--json']));
  return data.results[0];
}
function prepare(){
  const dir=resolve('source.git');
  if(!existsSync(dir))run('git',['init','--bare','--initial-branch=yolo',dir]);
  const git=(...args)=>run('git',['--git-dir='+dir,...args]);
  git('fetch','--no-tags','https://github.com/'+repository+'.git','refs/heads/yolo:refs/heads/yolo');
  assert.equal(git('rev-parse','refs/heads/yolo'),commit);
  assert.equal(git('rev-parse','--is-shallow-repository'),'false');
  const count=git('rev-list','--count',commit);
  const source='git+'+pathToFileURL(dir).href+'?rev='+commit;
  const recipe=fileURLToPath(new URL('../nix/pages-release.nix',import.meta.url));
  const args=Object.entries({source,commit,count,sitePath,elmPath}).flatMap(([key,value])=>['--argstr',key,value]);
  const site=run('nix',['build','--file',recipe,'--no-link','--print-out-paths','--option','accept-flake-config','false',...args]);
  const known=new Set(git('ls-tree','-r',commit).split('\n').map(line=>line.split('\t')[0].split(' ')[2]));
  console.log('Verified release',commit,'at',site);
  return {site,count:Number(count),known};
}
if(mode==='--check'){
  // Exercise all local checks but send no write requests.
  publish({commit,check,prepare,api,checkOnly:true});
}else{
  const deployed=publish({commit,check,prepare,api});
  console.log('Published',commit,'as',deployed);
  if(!existsSync(receipt))writeFileSync(receipt,deployed+'\n',{flag:'wx'});
}
