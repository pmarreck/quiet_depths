import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {elm, seeded} from './sim-harness.mjs';
const oracle = JSON.parse(readFileSync(new URL('./calendar-moon.json', import.meta.url), 'utf8')), moon = oracle.cases;
// A linear scan of the independently frozen phase table, rather than the
// simulation's binary search, also handles its two extrapolated end intervals.
function cycleAt(day) {
 const minute=day*1440,after=oracle.phases.findIndex(p=>p>minute);
 const hi=after<0?oracle.phases.length-1:Math.max(1,after),lo=hi-1;
 const phase=(lo+(minute-oracle.phases[lo])/(oracle.phases[hi]-oracle.phases[lo]))/4;
 return phase-Math.floor(phase);
}

test('calendar dates match the independent UTC date API across Gregorian century boundaries', async () => {
 const random = seeded(71), starts=[];
 for(const day of [0,58,59,60,358,359,365,366,730,10285,10286,10287,46810,46811,83334,83335,119857,119858,156382,156383,-26239,-26238,-1,-366,-730,-800000,800000])
  for(const hour of [0,12,23.99])for(const time of [0,1439,1440,2879.99,2880])starts.push([day,hour,time]);
 for(let i=0;i<3000;i++)starts.push([Math.floor(random()*366),random()*24,random()*2880*40]);
 const actual=await elm('patrolCalendar.patrolCalendar',starts),months=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
 for(let i=0;i<starts.length;i++){
  const [day,hour,time]=starts[i],index=Math.floor(day+hour/24+time/2880),date=new Date(Date.UTC(1972,0,1)+index*86400000),value=actual[i];
  assert.equal(value.day,index);
  assert.equal(value.date,String(date.getUTCDate()).padStart(2,'0')+' '+months[date.getUTCMonth()]+' '+date.getUTCFullYear());
  assert.equal(value.holiday,date.getUTCMonth()===0&&date.getUTCDate()===1?'new-year':date.getUTCMonth()===11&&date.getUTCDate()===25?'christmas':null);
  assert.ok(value.cycle>=0&&value.cycle<1);
  assert.ok(value.illumination>=0&&value.illumination<=1);
  const cycle=cycleAt(day+hour/24+time/2880);
  assert.ok(Math.abs(value.cycle-cycle)<1e-12);
  assert.ok(Math.abs(value.illumination-(1-Math.cos(2*Math.PI*cycle))/2)<1e-12);
 }
 assert.ok(actual.some(e=>e.date==='29 FEB 1972')&&actual.some(e=>e.date==='29 FEB 2000'));
 assert.ok(actual.some(e=>e.holiday==='christmas')&&actual.some(e=>e.holiday==='new-year'));
});

test('moon cycles preserve independent answers before, within and beyond the phase table',async()=>{
 const actual=await elm('patrolCalendar.moonCycle',moon.map(f=>[f.day]));
 for(let i=0;i<moon.length;i++)assert.ok(Math.abs(actual[i]-moon[i].cycle)<1e-12);
});

test('sailing-day selection stays within the leap year for signed, fractional and seeded inputs',async()=>{
 const seeds=oracle.sailing.map(([seed])=>seed);
 const actual=await elm('patrolCalendar.sailingDay',seeds.map(s=>[s]));
 assert.equal(seeds.length,2005);
 assert.deepEqual(actual,oracle.sailing.map(([,day])=>day));
 assert.equal(actual.length,seeds.length);
 for(const value of actual)assert.ok(Number.isInteger(value)&&value>=0&&value<366);
});

test('moon cycles match the frozen table with independent interval selection across 3010 days',async()=>{
 const random=seeded(71),days=[-30,-14.2,0,.5,59,59.99,365,391.3,395,500,...Array.from({length:3000},()=>random()*420-20)];
 const actual=await elm('patrolCalendar.moonCycle',days.map(day=>[day]));
 for(let i=0;i<days.length;i++)assert.ok(Math.abs(actual[i]-cycleAt(days[i]))<1e-12);
});
