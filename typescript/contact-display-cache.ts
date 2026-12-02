// Index only validated worker data; queries never classify live page fields.
import type {WorkerReadings} from './worker-readings.ts';
type Group=WorkerReadings['contactDisplay'];
type Observed=Group['affiliations'][number];
type Estimate=Observed['estimate'];
type Exact=Group['chart']['exact'][number]['contact'];
export type Affiliation=Observed['label'];
type Contact={id:string;exact?:boolean};
type RawContacts={contacts:Contact[]};
type ExactContact=Exact & {exact:true; sweepArea?:undefined; probableSide?:undefined; courseEstimated?:undefined};
type Cache={
 labels:Map<string,Affiliation>;
 exactLabels:Map<string,Affiliation>;
 observed:Set<string>;
 exact:Group['chart']['exact'];
 tracks:Observed[];
 geometry:WeakMap<Contact,Observed>|null;
 exactEstimates:WeakMap<ExactContact,Estimate>;
};
const caches=new WeakMap<object,Cache>();
export function rememberContactDisplay(world:object,group:Group):void{
 caches.set(world,{
  labels:new Map(group.affiliations.map(row=>[row.id,row.label])),
  exactLabels:new Map(group.chart.exact.map(row=>[row.contact.id,row.affiliation])),
  observed:new Set(group.chart.observed),exact:group.chart.exact,tracks:group.affiliations,
  geometry:null,exactEstimates:new WeakMap(),
 });
}
function cached(world:object):Cache{const value=caches.get(world);if(!value)throw new Error('This patrol has no worker contact readings');return value;}
export function contactAffiliation(world:object,contact:{id:string;exact?:boolean}):Affiliation{
 const value=cached(world),label=(contact.exact?value.exactLabels:value.labels).get(contact.id);
 if(label===undefined)throw new Error('The worker has no affiliation for contact '+contact.id);return label;
}

function observedGeometry(world:RawContacts,contact:Contact):Observed{
 const value=cached(world);
 if(value.geometry===null){
  const contacts=world.contacts;
  if(contacts.length!==value.tracks.length)throw new Error('Contact readings do not match the patrol snapshot');
  const rows=new WeakMap<Contact,Observed>();
  for(const [index,current] of contacts.entries()){
   const track=value.tracks[index];
   if(current.id!==track.id)throw new Error('Contact readings are out of snapshot order');
   rows.set(current,track);
  }
  // Refresh merges the mirror just after validating the packet. Bind the
  // readings to those objects on first use, preserving repeated legacy ids.
  value.geometry=rows;
 }
 const track=value.geometry.get(contact);
 if(track===undefined)throw new Error('The worker has no geometry for contact '+contact.id);
 return track;
}

export function sonarContact(world:RawContacts,contact:Contact){
 return observedGeometry(world,contact).sonar;
}

export function contactEstimate(world:RawContacts,contact:Contact):Estimate{
 if(!contact.exact)return observedGeometry(world,contact).estimate;
 const estimate=cached(world).exactEstimates.get(contact as ExactContact);
 if(estimate===undefined)throw new Error('The worker has no chart estimate for contact '+contact.id);
 return estimate;
}

export function chartContacts<C extends {id:string;exact?:undefined}>(world:{difficulty?:{omniscientChart?:boolean};contacts:C[]}):((C&{exact?:undefined})|ExactContact)[]{
 if(!world.difficulty?.omniscientChart)return world.contacts;
 const value=cached(world),observed=world.contacts.filter(contact=>value.observed.has(contact.id));
 const exact=value.exact.map(({contact,estimate}):ExactContact=>{
  const onChart:ExactContact={...contact,label:'LIVE',identified:true,age:0,range:1,exact:true,
   side:contact.side,depthEstimate:contact.depthEstimate,fix:{...contact.fix}};
  value.exactEstimates.set(onChart,estimate);
  return onChart;
 });
 return [...observed,...exact];
}
