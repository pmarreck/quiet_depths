// Derive browser flag and port contracts from Elm, rejecting unsupported syntax.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

function withoutComments(source){
 let out='',i=0,depth=0;
 while(i<source.length){
  if(!depth&&source[i]==='"'){
   const delimiter=source.startsWith('"""',i)?'"""':'"';out+=delimiter;i+=delimiter.length;
   let closed=false;
   while(i<source.length){
    if(source[i]==='\\'){out+=source.slice(i,i+2);i+=2;continue;}
    if(source.startsWith(delimiter,i)){out+=delimiter;i+=delimiter.length;closed=true;break;}
    out+=source[i++];
   }
   if(!closed)throw Error('Unclosed Elm string');
   continue;
  }
  if(source.startsWith('{-',i)){if(!depth)out+=' ';depth++;i+=2;continue;}
  if(depth){
   if(source.startsWith('-}',i)){depth--;i+=2;}
   else{if(source[i]==='\n')out+='\n';i++;}
   continue;
  }
  if(source.startsWith('--',i)){while(i<source.length&&source[i]!=='\n')i++;continue;}
  out+=source[i++];
 }
 if(depth)throw Error('Unclosed Elm comment');
 return out;
}
function tokens(source){
 const grammar=/->|[A-Za-z_][\w.]*|[{}():,|]/g;
 const cleaned=source.replace(grammar,'').replace(/\s/g,'');
 if(cleaned)throw Error('Unsupported Elm type text: '+cleaned);
 return source.match(grammar)??[];
}

export function generatePortContracts(names,readModule){
 const cache=new Map(),definitions=new Map(),active=new Set();
 function moduleInfo(name){
  if(cache.has(name))return cache.get(name);
  const source=withoutComments(readModule(name)),aliases=new Map(),imports=new Map(),exposed=new Map();
  for(const m of source.matchAll(/^type alias (\w+)\s*=\s*([\s\S]*?)(?=^\S|(?![\s\S]))/gm))aliases.set(m[1],m[2].trim());
  for(const m of source.matchAll(/^import ([\w.]+)(?: as (\w+))?(?: exposing \(([^\n]+)\))?/gm)){
   imports.set(m[2]??m[1],m[1]);
   for(const key of (m[3]??'').split(',').map(s=>s.trim()))if(key)exposed.set(key,m[1]);
  }
  const value={name,source,aliases,imports,exposed};cache.set(name,value);return value;
 }
 function aliasType(mod,name){
  const key=mod.name.replaceAll('.','_')+'_'+name;
  if(definitions.has(key))return {kind:'alias',name:key};
  if(active.has(key))throw Error('Recursive Elm port alias: '+key);
  const body=mod.aliases.get(name);
  if(!body)throw Error('Unknown Elm port type: '+mod.name+'.'+name);
  active.add(key);const value=convert(body,mod);definitions.set(key,value);active.delete(key);
  return {kind:'alias',name:key};
 }
 function parser(source,mod){
  const words=tokens(source);let at=0;
  const take=()=>words[at++],need=word=>{if(take()!==word)throw Error(mod.name+': expected '+word+' in '+source);};
  function atom(){
   const word=take();
   if(!word)throw Error(mod.name+': missing Elm type');
   if(word==='{'){
    const fields=[];
    while(words[at]!=='}'){
     const field=take();
     if(!/^[a-z]\w*$/.test(field))throw Error('Invalid Elm port field: '+field);
     need(':');fields.push([field,atom()]);
     if(words[at]===',')take();else if(words[at]!=='}')throw Error('Unsupported Elm record: '+source);
    }
    need('}');return {kind:'record',fields:Object.fromEntries(fields)};
   }
   if(word==='('){
    if(words[at]===')'){take();return {kind:'unit'};}
    const fields=[atom()];while(words[at]===','){take();fields.push(atom());}need(')');
    return fields.length===1?fields[0]:{kind:'tuple',fields};
   }
   if(word==='List')return {kind:'list',item:atom()};
   if(word==='Maybe')return {kind:'nullable',item:atom()};
   if(word==='String'||word==='Char')return {kind:'string'};
   if(word==='Bool')return {kind:'boolean'};
   if(word==='Int'||word==='Float')return {kind:'number'};
   let owner=mod,name=word;
   if(word.includes('.')){
    const parts=word.split('.');name=parts.pop();
    const alias=parts.join('.'),full=mod.imports.get(alias)??alias;
    if(['Json.Decode','Json.Encode'].includes(full)&&name==='Value')return {kind:'json'};
    owner=moduleInfo(full);
   }else if(!mod.aliases.has(name)&&mod.exposed.has(name))owner=moduleInfo(mod.exposed.get(name));
   return aliasType(owner,name);
  }
  return {atom,done(){if(at!==words.length)throw Error(mod.name+': unsupported trailing type tokens: '+words.slice(at).join(' '));}};
 }
 function convert(source,mod){const p=parser(source,mod),value=p.atom();p.done();return value;}
 const modules=new Map(),moduleNames=[],portNames={};
 for(const name of [...names].sort()){
  const mod=moduleInfo(name);
  if(!/^port module /m.test(mod.source)||!mod.source.includes('Browser.element'))continue;
  const flag=mod.source.match(/^main\s*:\s*Program\s+(.+)$/m);
  if(!flag)throw Error('Missing Elm main signature: '+mod.name);
  const flags=parser(flag[1],mod).atom(),ports={};
  const directions={incoming:[],outgoing:[]};
  const declarations=[...mod.source.matchAll(/^port (\w+)\s*:\s*([^\n]+)$/gm)];
  if(declarations.length!==[...mod.source.matchAll(/^port (?!module\b)/gm)].length)throw Error('Unsupported multiline port declaration: '+mod.name);
  for(const port of declarations){
   let type=port[2].match(/^\((.+)\s*->\s*msg\)\s*->\s*Sub msg$/);
   if(type){ports[port[1]]=convert(type[1],mod);directions.incoming.push(port[1]);}
   else{
    type=port[2].match(/^(.+)\s*->\s*Cmd msg$/);
    if(!type)throw Error('Unsupported Elm port: '+mod.name+'.'+port[1]);
    ports[port[1]]=convert(type[1],mod);directions.outgoing.push(port[1]);
   }
  }
  if(!Object.keys(ports).length)throw Error('Missing browser ports: '+mod.name);
  moduleNames.push(mod.name);portNames[mod.name]=directions;
  modules.set(mod.name,{flags,optionalFlags:flags.kind==='unit',ports});
 }
 if(!moduleNames.length)throw Error('No Elm browser modules found');
 const table=(name,entries)=>'export const '+name+' = {\n'+[...entries].map(([key,value])=>'  '+JSON.stringify(key)+': '+JSON.stringify(value)+',').join('\n')+'\n};\n';
 return '// Generated by scripts/elm-port-contracts.mjs from Elm browser declarations. Do not edit.\n'
  +'export const ELM_BROWSER_MODULES = '+JSON.stringify(moduleNames)+';\n'
  +table('ELM_BROWSER_PORTS',Object.entries(portNames))
  +table('ELM_BROWSER_TYPES',definitions)
  +table('ELM_BROWSER_CONTRACTS',modules);
}

if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
 const names=readdirSync(resolve(root,'elm')).filter(n=>n.endsWith('.elm')).map(n=>n.slice(0,-4));
 const output=generatePortContracts(names,name=>readFileSync(resolve(root,'elm',name.replaceAll('.','/')+'.elm'),'utf8'));
 const target=resolve(root,'src/elm-ports.js'),mode=process.argv[2];
 if(mode==='--write')writeFileSync(target,output);
 else if(mode==='--check'){
  if(readFileSync(target,'utf8')!==output)throw Error('Elm port contracts changed; run node scripts/elm-port-contracts.mjs --write');
  console.log('Elm port contracts match their source declarations');
 }else if(mode===undefined)process.stdout.write(output);
 else throw Error('usage: node scripts/elm-port-contracts.mjs [--check|--write]');
}
