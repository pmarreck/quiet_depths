// Qualify the actual elm-review rule in an owned copy, including alias and
// higher-order/operator bypasses. Uses the existing pinned review tool/cache.
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const project=fileURLToPath(new URL('../',import.meta.url)),parent=process.argv[2];
assert.ok(parent,'Provide a disposable review-workspace parent');
const work=mkdtempSync(join(resolve(parent),'numeric-review-'));
for(const name of ['elm.json','elm','review'])cpSync(join(project,name),join(work,name),{recursive:true});
function review(){
 const result=spawnSync('elm-review',['--offline','--rules','NoRawPartialOperations','--report=json'],{cwd:work,encoding:'utf8',maxBuffer:8*1024*1024});
 if(result.error)throw result.error;
 return result;
}
const positive=review();assert.equal(positive.status,0,positive.stderr||positive.stdout);
const cases=['sqrt x','Basics.sqrt x','NumericBasics.sqrt x','List.map sqrt [ x ] |> List.head |> Maybe.withDefault 0','x / 2','(/) x 2','x ^ 2','(^) x 2','asin x','acos x','logBase 2 x'];
const dir=join(work,'elm/Sim');
const files=readdirSync(dir,{recursive:true}).filter(name=>name.endsWith('.elm'));
const checked=files.map(name=>{
 const file=join(dir,name),original=readFileSync(file,'utf8');
 return {name,file,original,expressions:/^import Sim\.Finite\b/m.test(original)?cases:['x / 2']};
});
assert.ok(checked.filter(row=>row.expressions===cases).length>=2,'discover every checked-number consumer');
const count=checked.reduce((total,row)=>total+row.expressions.length,0);
const ledger=join(work,'review/src/RemainingPartialOperations.elm');
const originalLedger=readFileSync(ledger,'utf8');
for(const [,name] of originalLedger.matchAll(/^\s*[\[,] \( "(\w+)",/gm)){
 assert.ok(files.includes(name+'.elm'),'remove obsolete entries for '+name);
 assert.ok(name==='Finite'||name==='Math','only arithmetic primitives can use raw operations in '+name);
}
for(const row of checked){
 const modified=row.original.replace(/^import Sim\.Finite\b/m,'import Basics as NumericBasics\nimport Sim.Finite');
 if(row.expressions===cases)assert.notEqual(modified,row.original);
 writeFileSync(row.file,modified+'\n\n'+row.expressions.map((expression,i)=>'numericControl'+i+' : Float -> Float\nnumericControl'+i+' x =\n    '+expression+'\n').join('\n\n'));
}
const failed=review();assert.equal(failed.status,1,'raw partial-operation controls must be rejected');
const report=JSON.parse(failed.stdout);assert.equal(report.type,'review-errors',failed.stderr||failed.stdout);
const errors=report.errors.flatMap(row=>row.errors??[]).filter(row=>row.rule==='NoRawPartialOperations');
assert.equal(errors.length,count,failed.stdout);
for(const row of checked){
 const local=report.errors.find(file=>file.path.endsWith('/Sim/'+row.name))?.errors??[];
 const lines=readFileSync(row.file,'utf8').split('\n');
 for(const [i,expression]of row.expressions.entries()){
  const line=lines.indexOf('numericControl'+i+' x =')+2;
  assert.ok(local.some(error=>error.rule==='NoRawPartialOperations'&&error.region.start.line===line),'missed '+row.name+': '+expression);
 }
 writeFileSync(row.file,row.original);
}
// An exact entry must still fail for a newly added simulation caller.
const probe=join(dir,'NumericReviewProbe.elm');
writeFileSync(probe,'module Sim.NumericReviewProbe exposing (raw)\n\nraw x = x / 2\n',{flag:'wx'});
// The same review also checks duplicate, moved, changed and stale
// expressions inside a module that owns arithmetic primitives.
const math=join(dir,'Math.elm'),originalMath=readFileSync(math,'utf8');
const base=originalMath.split('\n').length;
const probeSource=originalMath+`\n
kept x = x / 2
old x = x / 4
moved x = x
changed x = x / 8
`;
const withProbe=originalLedger.replace(/\]\s*$/,`, ( "NumericReviewProbe", "raw", "x / 2" )
        , ( "Math", "kept", "x / 2" )
        , ( "Math", "old", "x / 4" )
        , ( "Math", "changed", "x / 8" )
        ]\n`);
assert.notEqual(withProbe,originalLedger);
writeFileSync(ledger,withProbe);
writeFileSync(math,probeSource.replace('kept x = x / 2','kept x = x / 2 + x / 2')
 .replace('old x = x / 4','old x = x').replace('moved x = x','moved x = x / 4')
 .replace('changed x = x / 8','changed x = x / 9'));
const excess=review();
assert.equal(excess.status,1,excess.stderr);
const diagnostics=JSON.parse(excess.stdout).errors;
const issues=file=>diagnostics.find(row=>row.path.endsWith('/Sim/'+file+'.elm'))?.errors??[];
const lines=rows=>rows.filter(e=>e.message==='Use the checked partial-operation API').map(e=>e.region.start.line).sort((a,b)=>a-b);
assert.deepEqual(lines(issues('NumericReviewProbe')),[3],excess.stdout);
const findings=issues('Math');
assert.deepEqual(lines(findings),[base+2,base+4,base+5],excess.stdout);
assert.equal(findings.filter(e=>e.message.startsWith('Retire unused partial operations')).length,1,excess.stdout);
writeFileSync(math,probeSource);
writeFileSync(probe,'module Sim.NumericReviewProbe exposing (raw)\n\nraw x = x * 0.5\n');
writeFileSync(ledger,withProbe.replace(/, \( "NumericReviewProbe"[^\n]+/,''));
// Restore the qualified code and prove a rule that rejects everything fails.
assert.equal(review().status,0,'checked code must remain accepted after controls');
console.log('Numeric review contracts: '+checked.length+' simulation modules, '+count+' bypasses rejected. Caller exemptions, duplicate, moved, changed and stale entries rejected.');
