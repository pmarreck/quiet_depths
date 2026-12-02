import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {generatePortContracts} from '../scripts/elm-port-contracts.mjs';
import {checkPortSurface} from '../scripts/check-elm-port-surface.mjs';
const sample=`port module Sample exposing (main)
import Browser
import Shared as S
import Json.Encode as E
{- ignored {- nested comment -} still ignored -}
type alias Payload =
    { enabled : Bool, optional : Maybe (List String), raw : E.Value, nested : { value : Float } }
port receive : (Payload -> msg) -> Sub msg
port choose : { id : Int, selected : Bool } -> Cmd msg
main : Program S.Flags () ()
main = Browser.element
label = "{- is text, not a comment"
longLabel = """-- neither is this {- triple-quoted text"""
`;
const shared=`module Shared exposing (Flags)
type alias Flags =
    { seed : Int }
`;
const generate=(source=sample)=>generatePortContracts(['Sample'],name=>{
 if(name==='Sample')return source;if(name==='Shared')return shared;throw Error('Unknown fixture module '+name);
});

const readContract = output => import('data:text/javascript;base64,' + Buffer.from(output).toString('base64'));

test('port contracts preserve records, imported flags, opaque JSON and nullable lists',async()=>{
 const output=generate();
 assert.equal(generate(sample.replace('Maybe (List String)','Maybe{- first -}(List{- nested {- comment -} -}String)')),output,'comments separate type tokens');
 const {ELM_BROWSER_TYPES:types,ELM_BROWSER_CONTRACTS:contracts}=await readContract(output);
 const number={kind:'number'}, boolean={kind:'boolean'};
 assert.deepEqual(types.Sample_Payload,{kind:'record',fields:{
  enabled:boolean,
  optional:{kind:'nullable',item:{kind:'list',item:{kind:'string'}}},
  raw:{kind:'json'},
  nested:{kind:'record',fields:{value:number}},
 }});
 assert.deepEqual(types.Shared_Flags,{kind:'record',fields:{seed:number}});
 assert.deepEqual(contracts.Sample,{
  flags:{kind:'alias',name:'Shared_Flags'},optionalFlags:false,ports:{
   receive:{kind:'alias',name:'Sample_Payload'},
   choose:{kind:'record',fields:{id:number,selected:boolean}},
  },
 });
});
test('unit and scalar flags and both port directions remain distinct',async()=>{
 const unit=await readContract(generate(sample.replace('Program S.Flags','Program ()')));
 assert.deepEqual(unit.ELM_BROWSER_CONTRACTS.Sample.flags,{kind:'unit'});
 assert.equal(unit.ELM_BROWSER_CONTRACTS.Sample.optionalFlags,true);
 assert.deepEqual(unit.ELM_BROWSER_PORTS.Sample,{incoming:['receive'],outgoing:['choose']});
 const scalar=await readContract(generate(sample.replace('Program S.Flags','Program Float')));
 assert.deepEqual(scalar.ELM_BROWSER_CONTRACTS.Sample.flags,{kind:'number'});
 assert.equal(scalar.ELM_BROWSER_CONTRACTS.Sample.optionalFlags,false);
});
test('unsupported, unresolved and recursive types fail instead of widening a port',()=>{
 for(const type of ['Missing','Dict String String','{ row | field : Int }','List String String'])assert.throws(()=>generate(sample.replace('Maybe (List String)',type)));
 assert.throws(()=>generate(sample.replace('{ enabled : Bool, optional : Maybe (List String), raw : E.Value, nested : { value : Float } }','Payload')),/Recursive/);
 assert.throws(()=>generate(sample.replace('-> Cmd msg','-> Task msg')),/Unsupported Elm port/);
 assert.throws(()=>generate(sample+'\n{- unclosed'),/Unclosed Elm comment/);
});
test('tracked browser contracts are exactly regenerated from current Elm declarations',()=>{
 const base=new URL('../elm/',import.meta.url),names=readdirSync(base).filter(n=>n.endsWith('.elm')).map(n=>n.slice(0,-4));
 const output=generatePortContracts(names,name=>readFileSync(new URL(name.replaceAll('.','/')+'.elm',base),'utf8'));
 assert.equal(readFileSync(new URL('../src/elm-ports.js',import.meta.url),'utf8'),output);
});

const bundle=`this.Elm={Sample:{init:function(){}}};
function _Platform_incomingPort(){};function _Platform_outgoingPort(){};
var $author$project$Sample$receive = _Platform_incomingPort('receive',null);
var $author$project$Sample$choose = _Platform_outgoingPort('choose',null);
`;
const names=['Sample'],ports={Sample:{incoming:['receive'],outgoing:['choose']}};
test('the independent compiled surface accepts matching exports and port registrations',()=>{
 assert.doesNotThrow(()=>checkPortSurface(bundle,names,ports));
});
test('missing modules, missing initializers and unlisted modules fail the compiled-surface check',()=>{
 for(const altered of [bundle.replace('Sample:{init:function(){}}',''),bundle.replace('init:function(){}','init:1'),bundle.replace('this.Elm={','this.Elm={Extra:{init:function(){}},')])assert.throws(()=>checkPortSurface(altered,names,ports));
});
test('missing, extra, renamed and reversed ports fail the independent surface check',()=>{
 for(const altered of [bundle.replace(/var .*\$choose = .*;\n/,''),bundle+"var $author$project$Sample$extra = _Platform_outgoingPort('extra',null);",bundle.replace("'receive'","'renamed'"),bundle.replace("_Platform_incomingPort('receive'","_Platform_outgoingPort('receive'")])assert.throws(()=>checkPortSurface(altered,names,ports));
});
