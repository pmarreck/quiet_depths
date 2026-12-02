import type {CaptainService_Outcome} from './elm-ports.ts';

const given=['Barnaby','Bubbles','Dottie','Mabel','Monty','Nell','Otis','Pip'];
const surnames=['Barnacle','Bilgewater','Flounder','Haddock','Keelhaul','Puddles','Saltbottom','Wobblefin'];
export const captainPreference='quiet-depths-captain-v1';
export const outcomePrefix='quiet-depths-patrol-outcome-v1:';
export function captainName(value:unknown):string {
  return typeof value==='string'?Array.from(value.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/^(?:captain\b[.\s]*)+/i,'').replace(/\s+/g,' ').trim()).slice(0,48).join(''):'';
}
export function validSavedCaptain(value:unknown):boolean {
  return value===undefined||typeof value==='string'&&value.length>0&&value===captainName(value);
}
export function humorousName(seed:number) {
  return given[(seed>>>0)%given.length]+' '+surnames[Math.floor((seed>>>0)/given.length)%surnames.length];
}
export function patrolCaptain(s:{captain?:string;patrol:{seed:number}}){
  return captainName(s.captain)||humorousName(s.patrol.seed);
}
// Patrols predating the per-run ID have only their mission and seed for identity.
export function legacyPatrolId(s:{mission:string;patrol:{seed:number}}){
  let hash=2166136261;
  for(const ch of s.mission)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  return '0000000000000000'+(hash>>>0).toString(16).padStart(8,'0')+(s.patrol.seed>>>0).toString(16).padStart(8,'0');
}
export function transferFilename(name:string,mission?:string){
  const part=(s:string)=>s.normalize('NFC').replace(/[^\p{L}\p{N}\p{M}]+/gu,'_').replace(/^_+|_+$/g,'');
  return 'Captain_'+(part(name)||'Skipper')+(mission?'-'+(part(mission)||'Patrol')+'.qdsave.json':'.qdstate.json');
}
// A patrol ended early with part of its objective met is a partial success:
// not won, and kept apart from failures.
interface Outcome {captain:string;won:boolean;partial?:boolean}
export function validOutcome(row:unknown):row is Outcome {
  if(!row||typeof row!=='object')return false;
  const r=row as Partial<Outcome>;
  return !!r.captain&&r.captain===captainName(r.captain)&&typeof r.won==='boolean'&&
    (r.partial===undefined||typeof r.partial==='boolean'&&!(r.partial&&r.won));
}
export function recordOutcome(storage:Storage,s:{patrolId?:string;captain?:string;patrol:{seed:number};status:string}){
  if(!s.patrolId||s.status==='patrol')return;
  const key=outcomePrefix+s.patrolId;
  const captain=patrolCaptain(s);
  if(storage.getItem(key)===null)storage.setItem(key,JSON.stringify(s.status==='partial'?{captain,won:false,partial:true}:{captain,won:s.status==='won'}));
}
export function readCaptainOutcomes(storage:Storage):CaptainService_Outcome[]{
  const outcomes:CaptainService_Outcome[]=[];
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);if(!key?.startsWith(outcomePrefix))continue;
    let row;try{row=JSON.parse(storage.getItem(key)??'null');}catch{continue;}
    if(!validOutcome(row))continue;
    outcomes.push({captain:row.captain,won:row.won,partial:row.partial===true});
  }
  return outcomes;
}
