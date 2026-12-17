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
// In the private copy, try to spend an existing entry twice, move one
// to a different function and replace one quotient with another.
const probe=join(dir,'NumericReviewProbe.elm');
const probeSource=`module Sim.NumericReviewProbe exposing (kept, moved, old, changed)

kept x = x / 2
old x = x / 4
moved x = x
changed x = x / 8
`;
writeFileSync(probe,probeSource,{flag:'wx'});
const withProbe=originalLedger.replace(/\]\s*$/,`, ( "NumericReviewProbe", "kept", "x / 2" )
        , ( "NumericReviewProbe", "old", "x / 4" )
        , ( "NumericReviewProbe", "changed", "x / 8" )
        ]\n`);
assert.notEqual(withProbe,originalLedger);
writeFileSync(ledger,withProbe);
writeFileSync(probe,probeSource.replace('x / 2','x / 2 + x / 2')
 .replace('old x = x / 4','old x = x').replace('moved x = x','moved x = x / 4')
 .replace('changed x = x / 8','changed x = x / 9'));
const excess=review();
assert.equal(excess.status,1,excess.stderr);
const findings=JSON.parse(excess.stdout).errors.find(row=>row.path.endsWith('/NumericReviewProbe.elm'))?.errors??[];
assert.deepEqual(findings.filter(e=>e.message==='Use the checked partial-operation API').map(e=>e.region.start.line).sort(),[3,5,6],excess.stdout);
assert.equal(findings.filter(e=>e.message.startsWith('Retire unused partial operations')).length,1,excess.stdout);
writeFileSync(probe,probeSource);
// Restore the qualified code and prove a rule that rejects everything fails.
assert.equal(review().status,0,'checked code must remain accepted after controls');
console.log('Numeric review contracts: '+checked.length+' simulation modules, '+count+' bypasses rejected. Duplicate, moved, changed and stale entries rejected.');
