// The report the result dialog shows when a patrol ends: its title, the
// captain's line, what happened, a commendation, a disciplinary stamp, the
// debrief and the figures. The page draws it (elm/PatrolReport.elm); the
// wording is the page's, moved here so tests can read it.
import {partialSummary} from './early-end.ts';
import {sidesAfloat} from './fleet-action.ts';
import {patrolKills} from './service-record.ts';
import {disciplinaryFinding} from './patrol-reports.ts';
import type {World} from './patrol-world.ts';

export interface PatrolReport {
  title: string; captain: string; body: string; medal: string | null; stamp: {title: string; angle: number} | null;
  debrief: string[]; stats: {label: string; value: string}[];
}

// What a won patrol achieved, by mission.
export function patrolVictory(s: World): string{
 if(s.convoy)return 'The hunter is down. The surviving convoy can continue.';
 if(s.mission==='tiebreaker')return 'Your fleet earned a two-vessel lead. You brought your sub and crew home.';
 if(s.mission==='big-kahuna')return 'Solstice sank. You brought your sub and crew home.';
 if(s.mission==='sneaky-seamen')return 'Gate B reached. You crossed the patrol area and brought your crew through alive.';
 if(s.mission==='intercept')return 'The briefed freighter sank and your crew reached pickup.';
 if(s.mission==='seek-and-destroy')return 'All three military transports sank. The sub and crew made it home.';
 if(s.mission==='seek-and-destroy-sub')return 'You reached extraction alive. The sub and crew made it home.';
 if(!s.operation)return 'The intelligence is aboard. The crew is safe. Somewhere out there, the convoy sails on.';
 if(s.mission==='survey')return s.operation.find??'';
 return `${s.operation.rescued} survivors brought home. ${s.operation.dead} lost before recovery. The rescue crew is safely aboard.`;
}

// The report on a patrol that has ended; `captain` is the captain's line.
export function patrolReport(s: World, captain: string): PatrolReport {
 const win=s.status==='won',partial=s.status==='partial';
 let title=win?'Home, quietly.':s.status==='compromised'?'A costly mistake.':s.status==='expired'?'The window has closed.':'The sea falls silent.';
 let body=win?patrolVictory(s):s.cookoff?'A torpedo detonated aboard the submarine. The crew lost the sub.':s.imploded?'Your pressure hull collapsed at '+Math.round(s.depth)+' m.':s.status==='compromised'?'A neutral vessel was lost. Your patrol has been recalled. Identify a silhouette before trusting a seeker.':s.status==='expired'?(s.search?'The extended patrol window closed. Command recalled the sub.':'Command has recalled the patrol after 30 simulated minutes. Time compression is useful, but keep an eye on the clock.'):'Your sub could take no more. A quieter speed, a little more water under the keel, or one fewer look might change the next patrol.';
 if(s.status==='expired'&&s.unpoweredSince!==undefined&&(s.fuel===0||s.time-s.unpoweredSince>=120)){title='Power exhausted.';body='The sub could no longer power its systems. Command recalled the patrol.';}
 if(s.mission==='tiebreaker'&&s.status==='expired'&&sidesAfloat(s.ships).friendly<2){title='Fleet recalled.';body='Fewer than two friendly vessels survived to earn extraction clearance.';}
 if(s.convoy&&win)title='Convoy secured.';
 if(s.status==='convoy-lost'){title='Convoy broken.';body='Two more friendly ships went down after Plover.';}
 if(partial){title='Home, short of the goal.';body=partialSummary(s)+' The crew is safe. Recorded as a partial success.';}
 if(s.status==='withdrawn'){title='Home, empty-handed.';body='You ended the patrol at extraction before any part of the objective was met. The crew is safe.';}
 const kills=patrolKills(s),finding=disciplinaryFinding(s),entries=[...s.debrief];
 if(s.mission==='tiebreaker'){const {friendly,hostile}=sidesAfloat(s.ships);entries.push({time:s.time,text:'Fleet action ended with '+friendly+' friendly and '+hostile+' hostile vessels afloat, excluding your sub.'});}
 if(finding)entries.push({time:s.time,text:finding.title+'. '+finding.reason});
 const clock=(t: number)=>`${Math.floor(t/60)}m ${Math.floor(t%60)}s`;
 return {title,captain,body,
  medal:kills.submarines===0?null:kills.submarines>=2?'✦ Two-submarine patrol commendation':'✦ Submarine patrol commendation',
  stamp:finding?{title:finding.title,angle:finding.angle}:null,
  debrief:entries.map(event=>`${clock(event.time)} · ${event.text}`),
  stats:[{label:'PATROL',value:clock(s.time)},{label:'HULL',value:Math.round(s.hull)+'%'},{label:'PHOTOS',value:String(s.photos.length)},{label:'SUNK',value:`${kills.ships} ships · ${kills.submarines} subs`}]};
}
