// Compile the positive program and every program that must be rejected.
// All compiler files and package-cache writes stay in a unique owned workspace.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,mkdirSync,mkdtempSync,statSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import vm from 'node:vm';

const project=fileURLToPath(new URL('../',import.meta.url)),parent=process.argv[2];
if(!parent||!statSync(parent).isDirectory())throw new Error('Provide an existing disposable compiler-workspace parent.');
const work=mkdtempSync(join(resolve(parent),'number-types-')),config=JSON.parse(readFileSync(join(project,'elm.json'),'utf8'));
function copyTree(source,target,ancestors=new Set()){
 const actual=realpathSync(source),info=statSync(actual);
 if(info.isDirectory()){
  if(ancestors.has(actual))throw new Error('Cyclic compiler input: '+source);
  mkdirSync(target,{recursive:true,mode:0o700});const next=new Set([...ancestors,actual]);
  for(const name of readdirSync(actual))copyTree(join(actual,name),join(target,name),next);
 }else if(info.isFile())writeFileSync(target,readFileSync(actual),{flag:'wx',mode:0o600});
 else throw new Error('Unsupported compiler input: '+source);
}
const sourceCache=join(process.env.ELM_HOME??join(homedir(),'.elm'),config['elm-version'],'packages');
const packageHome=join(work,'cache'),packages=join(packageHome,config['elm-version'],'packages');
mkdirSync(packages,{recursive:true,mode:0o700});
copyTree(join(sourceCache,'registry.dat'),join(packages,'registry.dat'));
for(const [name,version]of Object.entries({...config.dependencies.direct,...config.dependencies.indirect}))copyTree(join(sourceCache,name,version),join(packages,name,version));
const fixtures=join(project,'tests/number-types'),negative=[
 {file:'PendingDivisor.elm',title:'TYPE MISMATCH',words:['NonZero','Pending']},
 {file:'ForgedDivisor.elm',title:'NAMING ERROR',words:['NonZero']},
 {file:'UnsettledQuotient.elm',title:'TYPE MISMATCH',words:['Finite','Pending']},
 {file:'UncheckedRoot.elm',title:'TYPE MISMATCH',words:['NonNegative','Finite']},
 {file:'ForgedRoot.elm',title:'NAMING ERROR',words:['NonNegative']},
 {file:'UncheckedDivision.elm',title:'TYPE MISMATCH',words:['NonZero','Finite']},
 {file:'UnsettledDivision.elm',title:'TYPE MISMATCH',words:['Settled','Float']},
 {file:'UncheckedArcsine.elm',title:'TYPE MISMATCH',words:['Unit','Finite']},
 {file:'UncheckedClock.elm',title:'TYPE MISMATCH',words:['Clock','Float']},
 {file:'SwappedTime.elm',title:'TYPE MISMATCH',words:['Instant','Elapsed']},
 {file:'SwappedReading.elm',title:'TYPE MISMATCH',words:['Signed','Fraction']},
 {file:'UncheckedPower.elm',title:'TYPE MISMATCH',words:['NonNegative','Finite']},
 {file:'UnsettledPower.elm',title:'TYPE MISMATCH',words:['Settled','Finite']},
];
assert.deepEqual(readdirSync(fixtures).sort(),['Positive.elm',...negative.map(r=>r.file)].sort(),'every compiler fixture must be checked');
function compile(file){
 const cwd=join(work,file.slice(0,-4));mkdirSync(cwd,{mode:0o700});copyTree(join(project,'elm'),join(cwd,'src'));
 writeFileSync(join(cwd,'src/Main.elm'),readFileSync(join(fixtures,file)));
 writeFileSync(join(cwd,'elm.json'),JSON.stringify({...config,'source-directories':['src']}));
 const result=spawnSync('elm',['make','src/Main.elm','--optimize','--report=json','--output=program.js'],{cwd,env:{...process.env,ELM_HOME:packageHome},encoding:'utf8'});
 if(result.error)throw result.error;
 return {...result,cwd};
}
const positive=compile('Positive.elm');assert.equal(positive.status,0,positive.stderr||positive.stdout);
const scheduled=new Map();let nextTimer=0;
const scope={setTimeout:fn=>{const id=++nextTimer;scheduled.set(id,fn);return id;},clearTimeout:id=>scheduled.delete(id)};
vm.runInNewContext(readFileSync(join(positive.cwd,'program.js'),'utf8'),scope);
const app=scope.Elm.Main.init({flags:null}),answers=[];app.ports.result.subscribe(value=>answers.push(value));app.ports.check.send(null);
while(scheduled.size){const [id,fn]=scheduled.entries().next().value;scheduled.delete(id);fn();}
assert.equal(answers.length,1,'the positive program must answer once');const report=answers[0];assert.equal(report.zeroRejected,true);
assert.deepEqual(JSON.parse(JSON.stringify(report.quotients)),[{kind:'within',value:3},{kind:'within',value:-3},{kind:'within',value:0},{kind:'zero'},{kind:'beyond'}]);
assert.equal(Object.is(report.quotients[2].value,-0),false,'zero numerators stay canonical');
assert.deepEqual(Array.from(report.fades),[0,0,0,0,2.225073858507202e-308,-.5],'motion ends exactly at the normal floor');
assert.equal(report.geometry.length,6000);const seen=new Set(),counts={box:{hit:0,miss:0},sphere:{hit:0,miss:0}};
for(const row of report.geometry){
 assert.ok(Object.hasOwn(counts,row.kind));assert.ok(Number.isInteger(row.id)&&row.id>=0&&row.id<3000);
 const key=row.kind+':'+row.id;assert.equal(seen.has(key),false,'duplicate geometry case '+key);seen.add(key);
 assert.ok(row.expected===null||Number.isFinite(row.expected));assert.ok(row.actual===null||Number.isFinite(row.actual));
 assert.ok(Object.is(row.actual,row.expected),key+' differs: '+String(row.expected)+' / '+String(row.actual));
 counts[row.kind][row.actual===null?'miss':'hit']++;
}
for(const kind of ['box','sphere'])assert.equal(report.geometry.find(row=>row.kind===kind&&row.id===0)?.actual,0,kind+': a stationary point inside the body is a hit');
for(const [kind,count]of Object.entries(counts))assert.ok(count.hit>100&&count.miss>100,kind+' must cover hits and misses');
const minimum=2.2250738585072014e-308,rootInputs=[0,0,.25,1,4,9,minimum,minimum,1e308];
assert.deepEqual(JSON.parse(JSON.stringify(report.divisions)),[{kind:'within',value:3},{kind:'within',value:-3},{kind:'within',value:0},...Array.from({length:4},()=>({kind:'invalid'})),{kind:'beyond'},{kind:'within',value:minimum},{kind:'within',value:-minimum},{kind:'indeterminate'}]);
assert.deepEqual([...report.hits],[null,'new','earlier','new','earlier','earlier']);
const within=value=>({kind:'within',value}),beyond={kind:'beyond'};
assert.deepEqual(JSON.parse(JSON.stringify(report.powers)),[
 within(1),within(0),beyond,within(3),within(.5),beyond,within(2**-1022),within(2**-1022),{kind:'invalid'},
]);
assert.equal(report.roots.length,rootInputs.length);
for(let i=0;i<rootInputs.length;i++)assert.ok(Object.is(report.roots[i],Math.sqrt(rootInputs[i])),'root boundary '+i);
assert.deepEqual(JSON.parse(JSON.stringify(report.rejectedRoots)),Array(8).fill(true));
const arcsines = [null, Math.asin(-1), Math.asin(-0.5), 0, Math.asin(0.5), Math.asin(1), null];
assert.equal(report.arcsines.length, arcsines.length);
for (const [i, expected] of arcsines.entries()) assert.ok(Object.is(report.arcsines[i], expected), 'arcsine boundary ' + i);
assert.equal(report.scatter.length,4096);
for(let i=0;i<report.scatter.length;i++){
 const row=report.scatter[i];assert.equal(row.id,i);
 for(const key of ['x','y','rng'])assert.ok(Number.isFinite(row.actual[key])&&Object.is(row.actual[key],row.expected[key]),'scatter '+i+' '+key);
}
for(const fixture of negative){
 const failed=compile(fixture.file);assert.equal(failed.status,1,fixture.file+' must be rejected');
 const error=JSON.parse(failed.stderr);assert.equal(error.type,'compile-errors',fixture.file+' must fail during type checking');
 const problems=error.errors.flatMap(row=>row.problems);assert.ok(problems.some(p=>p.title===fixture.title&&fixture.words.every(word=>JSON.stringify(p.message).includes(word))),fixture.file+': wrong diagnostic: '+failed.stderr);
}
console.log('Number type contracts: '+negative.length+' compiler rejections, checked zero/range/root results, 6,000 exact geometry answers and 4,096 exact scatter results; '+JSON.stringify(counts));
