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
 const result=spawnSync('elm-review',['--offline','--rules','NoRawPartialOperations','--report=json'],{cwd:work,encoding:'utf8'});
 if(result.error)throw result.error;
 return result;
}
const positive=review();assert.equal(positive.status,0,positive.stderr||positive.stdout);
const cases=['sqrt x','Basics.sqrt x','NumericBasics.sqrt x','List.map sqrt [ x ] |> List.head |> Maybe.withDefault 0','x / 2','(/) x 2','x ^ 2','(^) x 2','asin x','acos x','logBase 2 x'];
const checked=readdirSync(join(work,'elm/Sim')).filter(name=>name.endsWith('.elm')).map(name=>({name,file:join(work,'elm/Sim',name)})).map(row=>({...row,original:readFileSync(row.file,'utf8')})).filter(row=>/^import Sim\.Finite\b/m.test(row.original));
assert.ok(checked.length>=2,'discover every checked-number consumer');
for(const row of checked){
 const modified=row.original.replace(/^import Sim\.Finite\b/m,'import Basics as NumericBasics\nimport Sim.Finite');
 assert.notEqual(modified,row.original);
 writeFileSync(row.file,modified+'\n\n'+cases.map((expression,i)=>'numericControl'+i+' : Float -> Float\nnumericControl'+i+' x =\n    '+expression+'\n').join('\n\n'));
}
const failed=review();assert.equal(failed.status,1,'raw partial-operation controls must be rejected');
const report=JSON.parse(failed.stdout);assert.equal(report.type,'review-errors',failed.stderr||failed.stdout);
const errors=report.errors.flatMap(row=>row.errors??[]).filter(row=>row.rule==='NoRawPartialOperations');
assert.equal(errors.length,cases.length*checked.length,failed.stdout);
for(const row of checked){
 const local=report.errors.find(file=>file.path.endsWith('/Sim/'+row.name))?.errors??[];
 const lines=readFileSync(row.file,'utf8').split('\n');
 for(const [i,expression]of cases.entries()){
  const line=lines.indexOf('numericControl'+i+' x =')+2;
  assert.ok(local.some(error=>error.rule==='NoRawPartialOperations'&&error.region.start.line===line),'missed '+row.name+': '+expression);
 }
 writeFileSync(row.file,row.original);
}
// Restore the qualified code and prove a rule that rejects everything fails.
assert.equal(review().status,0,'checked code must remain accepted after controls');
console.log('Numeric review contracts: '+checked.length+' checked modules accepted; '+cases.length*checked.length+' raw/qualified/aliased/higher-order/operator bypasses rejected.');
