// Index only validated worker data; queries never classify live page fields.
import type {WorkerReadings} from './worker-readings.ts';
type Group=WorkerReadings['contactDisplay'];
export type Affiliation=Group['affiliations'][number]['label'];
type Cache={labels:Map<string,Affiliation>;exactLabels:Map<string,Affiliation>;observed:Set<string>;exact:Group['chart']['exact']};
const caches=new WeakMap<object,Cache>();
export function rememberContactDisplay(world:object,group:Group):void{
 caches.set(world,{labels:new Map<string,Affiliation>(group.affiliations.map(row=>[row.id,row.label])),exactLabels:new Map<string,Affiliation>(group.chart.exact.map(row=>[row.contact.id,row.affiliation])),observed:new Set(group.chart.observed),exact:group.chart.exact});
}
function cached(world:object):Cache{const value=caches.get(world);if(!value)throw new Error('This patrol has no worker contact readings');return value;}
export function contactAffiliation(world:object,contact:{id:string;exact?:boolean}):Affiliation{
 const value=cached(world),label=(contact.exact?value.exactLabels:value.labels).get(contact.id);
 if(label===undefined)throw new Error('The worker has no affiliation for contact '+contact.id);return label;
}
export function observedChartContacts<C extends {id:string}>(world:object,contacts:C[]):C[]{const ids=cached(world).observed;return contacts.filter(c=>ids.has(c.id));}
export function exactChartContacts(world:object){return cached(world).exact.map(({contact})=>({...contact,side:contact.side,depthEstimate:contact.depthEstimate,fix:{...contact.fix}}));}
