// The page's canvases: the sonar display (and its mini copy), the hydrophone trace, the chart,
// the periscope's reticle and the deck gun's sight. Moved from app.js unchanged but for the page
// state each reads, which now comes in a CanvasScene rather than from the page's globals.
import {SONAR_RANGES, hydrophoneStrength, sonarLayout, sonarRangeFraction} from './ui.ts';
import {affiliation} from './fleet-action.ts';
import {matchingBearing, reportRadius} from './signal-lamp.ts';
import {chartContacts, estimateAt} from './track-estimates.ts';
import {equipmentOutput} from './equipment.ts';
import {chartTransform, chartWorldAt, relativeBearing, scopeBearing, wrapHeading} from './controls.ts';
import {chartRelief} from './chart-relief.ts';
import {drawSonarGlass, signalOpacity} from './instrument-damage.ts';
import {scopeWashed} from './environment.ts';
import {sonarReading} from './contact-readings.ts';
import {electricalStatus} from './worker-readings.ts';
import {bearing, clamp, delta, distance, rad} from './mechanics.ts';
import type {ImagerDisplay, ImagerPaper} from './sonar-imager.ts';
import type {PageContact, PageWorld, PageTorpedoTrack} from './page-world.ts';

const deg = (angle: number) => String(Math.round(wrapHeading(angle)) % 360).padStart(3, '0');

// A fix's velocity, or null for a fix without one (an old save's, which drew no motion line and
// read NaN knots before this module was typed).
const velocity=(fix?: {vx?: number; vy?: number})=>fix&&fix.vx!==undefined&&fix.vy!==undefined?{vx:fix.vx,vy:fix.vy}:null;

// What the canvases read of the page: the patrol, the chart's camera, the scope's zoom, the
// contact selected, the sonar's instrument and range, the presentation clock and whether the
// player asked for reduced motion, and the imaging sonar's display and current paper.
export interface CanvasScene {
  state: PageWorld;
  // The reconnaissance square as the chart shows it (the one being placed, else the patrol's),
  // the recon's phase and progress (typescript/recon.ts `reconStatus`), and whether the player
  // is placing it.
  recon: {area: {x: number; y: number; size: number} | null | undefined; phase: string; progress: number};
  reconPlacement: boolean;
  chart: Parameters<typeof chartTransform>[0];
  zoom: number;
  selected: string | null;
  instrument: 'bearings' | 'scribbler' | 'painter';
  sonarRange: number;
  presentationSeconds: number;
  reducedMotion: boolean;
  imagerDisplay: ImagerDisplay;
  paper: () => ImagerPaper;
}

function canvasContext(c: HTMLCanvasElement){const r=c.getBoundingClientRect(),d=Math.min(devicePixelRatio,2);if(c.width!==Math.round(r.width*d)||c.height!==Math.round(r.height*d)){c.width=Math.round(r.width*d);c.height=Math.round(r.height*d);}const ctx=c.getContext('2d');if(!ctx)throw new Error('This browser cannot draw a 2D canvas.');ctx.setTransform(d,0,0,d,0,0);return{ctx,w:r.width,h:r.height};}
export function drawSonar(canvas: HTMLCanvasElement, mini: boolean, time: number, scene: CanvasScene){
 const {state,instrument,sonarRange,selected,presentationSeconds,reducedMotion}=scene;
 const {ctx:c,w,h}=canvasContext(canvas);if(!w||!h)return;const layout=sonarLayout(w,h,mini),{cx,cy,radius:R}=layout,shortLabels=w<600||h<420;
 const scale=mini?SONAR_RANGES[SONAR_RANGES.length-1]:sonarRange;
 const health=state.systems.sonar;
 if(!mini&&instrument!=='bearings'){
  scene.imagerDisplay.draw(c,w,h,scene.paper(),!!state.imagers[instrument]&&equipmentOutput(state,'sonar')>0,state.time);
  drawSonarGlass(c,w,h,health);return;
 }
 if(!equipmentOutput(state,'sonar')){c.fillStyle='#102321';c.fillRect(0,0,w,h);c.fillStyle='#db8075';c.font='14px IBM Plex Mono,monospace';c.textAlign='center';c.fillText(health===0?'ARRAY DESTROYED':'ARRAY OFFLINE · BELOW 20%',w/2,h/2);drawSonarGlass(c,w,h,health);return;}
 c.fillStyle=mini?'#102321':'#0e1f21';c.fillRect(0,0,w,h);const glow=c.createRadialGradient(cx,cy,0,cx,cy,R);glow.addColorStop(0,'#1c3930');glow.addColorStop(1,'#102320');c.fillStyle=glow;c.beginPath();c.arc(cx,cy,R,0,Math.PI*2);c.fill();
 c.lineWidth=.7;c.strokeStyle='#547c6050';for(let i=1;i<=4;i++){c.beginPath();c.arc(cx,cy,R*i/4,0,Math.PI*2);c.stroke();}for(let a=0;a<360;a+=30){c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+Math.sin(rad(a))*R,cy-Math.cos(rad(a))*R);c.stroke();}
 c.fillStyle='#9cb794';c.font=(mini?'12':'14')+'px IBM Plex Mono, monospace';c.textAlign='center';for(let a=0;a<360;a+=30)c.fillText(deg(a),cx+Math.sin(rad(a))*(R+19),cy-Math.cos(rad(a))*(R+19)+4);
 const north=rad(relativeBearing(0,state.heading));c.fillStyle='#d7b77d';c.font='12px IBM Plex Mono,monospace';c.fillText('N',cx+Math.sin(north)*(R-12),cy-Math.cos(north)*(R-12)+4);
 const sweep=(time*.18)%(Math.PI*2);c.save();c.translate(cx,cy);c.rotate(sweep);const sg=c.createConicGradient(-.5,0,0);sg.addColorStop(0,'#b0bc6d00');sg.addColorStop(.06,'#a0bc6d25');sg.addColorStop(.08,'#b8ce8020');sg.addColorStop(.081,'#b0bc6d00');sg.addColorStop(1,'#b0bc6d00');c.fillStyle=sg;c.beginPath();c.arc(0,0,R,0,Math.PI*2);c.fill();c.restore();
 if(state.pingAge<8){c.strokeStyle=`rgba(192,209,136,${.6*(1-state.pingAge/8)})`;c.beginPath();c.arc(cx,cy,R*state.pingAge/8,0,Math.PI*2);c.stroke();}
 const labels=[];
 for(const q of state.contacts){
  const {bearing,range}=sonarReading(state,q);
  const fraction=sonarRangeFraction(range,scale);
  if(fraction===null)continue;
  const a=rad(relativeBearing(bearing,state.heading)),r=fraction*R,x=cx+Math.sin(a)*r,y=cy-Math.cos(a)*r;
  c.strokeStyle=q.id===selected?'#efd19a':'#a3bd78';const alpha=signalOpacity(health,q.bearing*.12,presentationSeconds,reducedMotion);c.globalAlpha=Math.max(.25,1-q.age/220)*alpha;c.lineWidth=q.id===selected?1.5:1;
  if(range===null){c.beginPath();c.arc(cx,cy,r,a-Math.PI/2-.05,a-Math.PI/2+.05);c.stroke();c.setLineDash([2,5]);c.beginPath();c.moveTo(cx+Math.sin(a)*R*.2,cy-Math.cos(a)*R*.2);c.lineTo(x,y);c.stroke();c.setLineDash([]);}else{c.beginPath();c.moveTo(x,y-5);c.lineTo(x+5,y);c.lineTo(x,y+5);c.lineTo(x-5,y);c.closePath();c.stroke();}
  if(!mini)labels.push({q,x,y,range,alpha});c.globalAlpha=1;
 }
 for(const t of state.torpedoTracks){
  const f=sonarRangeFraction(distance(state,t),scale);if(f===null)continue;
  const a=rad(relativeBearing(bearing(state,t),state.heading));
  drawTorpedoMark(c,t,cx+Math.sin(a)*R*f,cy-Math.cos(a)*R*f,mini,state.heading,state.time);
 }
 const occupied: {x: number; y: number}[]=[];
 for(const {q,x,y,range,alpha} of labels.sort((a,b)=>a.y-b.y)){
  c.globalAlpha=alpha;
  if(shortLabels){let lx=clamp(x+9,15,w-35),ly=clamp(y-8,65,h-20);if(occupied.some(p=>Math.abs(p.x-lx)<25&&Math.abs(p.y-ly)<14))ly+=14;occupied.push({x:lx,y:ly});c.fillStyle=q.id===selected?'#efd19a':'#c2cfa5';c.textAlign='left';c.font='11px IBM Plex Mono,monospace';c.fillText(q.label,lx,ly);continue;}
  let ly=clamp(y-8,65,h-30),lx=clamp(x+15,20,w-190);while(occupied.some(p=>Math.abs(p.x-lx)<180&&Math.abs(p.y-ly)<38))ly+=38;occupied.push({x:lx,y:ly});
  c.strokeStyle='#86a17c66';c.beginPath();c.moveTo(x+5,y);c.lineTo(lx-4,ly);c.stroke();c.textAlign='left';c.font='14px IBM Plex Mono,monospace';c.fillStyle='#d4d6af';c.fillText((q.side||q.probableSide?affiliation(state,q)+' · ':'')+(q.identified?q.name:q.label),lx,ly);c.font='12px IBM Plex Mono,monospace';c.fillStyle='#a2b69a';c.fillText(range===null?'RANGE UNKNOWN':Math.round(q.confidence*100)+'% CONFIDENCE',lx,ly+17);
 }
 c.globalAlpha=1;c.fillStyle='#e2d19e';c.beginPath();c.moveTo(cx,cy-8);c.lineTo(cx-4,cy+5);c.lineTo(cx+4,cy+5);c.closePath();c.fill();
 drawSonarGlass(c,w,h,health);
}
export function drawHydrophones(canvas: HTMLCanvasElement, time: number, scene: CanvasScene){
 const {state,presentationSeconds,reducedMotion}=scene;
 const {ctx:c,w,h}=canvasContext(canvas);
 if(w<2||h<2)return;
 c.clearRect(0,0,w,h);
 const angles=state.contacts.map(q=>relativeBearing(q.bearing,state.heading));
 c.beginPath();
 for(let x=0;x<=w;x+=2){
  const noise=Math.sin(x*1.53+time*3)*Math.sin(x*.31+time*1.4);
  const y=h*(.78+.1*noise-.68*hydrophoneStrength(angles,x/w*360));
  if(x===0)c.moveTo(x,y);else c.lineTo(x,y);
 }
 c.globalAlpha=signalOpacity(state.systems.sonar,0,presentationSeconds,reducedMotion);c.strokeStyle='#a5b678';c.lineWidth=1;c.stroke();c.globalAlpha=1;
}
// A torpedo track's mark, faded once its fix is 8 s older than `now`, the patrol's time.
function drawTorpedoMark(c: CanvasRenderingContext2D,t: PageTorpedoTrack,x: number,y: number,mini: boolean,up: number,now: number){
 c.save();c.translate(x,y);c.globalAlpha=now-t.time>8?.55:1;c.fillStyle=c.strokeStyle='#ffe49a';
 if(t.course!==null){const a=rad(t.course-up);c.beginPath();c.moveTo(0,0);c.lineTo(Math.sin(a)*12,-Math.cos(a)*12);c.stroke();}
 c.textAlign='left';c.font='bold 12px IBM Plex Mono,monospace';c.fillText(mini?'T':'T'+t.id,3,-3);c.restore();
}
export function drawChart(canvas: HTMLCanvasElement, scene: CanvasScene){
 const {state,chart,selected}=scene;
 if(electricalStatus(state).blackout){
  const {ctx:c,w,h}=canvasContext(canvas);
  const fix=state.blackoutFix;
  c.clearRect(0,0,w,h);
  if(!fix)return;
  const {cx,cy,scale}=chartTransform({...chart,follow:true},w,h,fix);
  chartRelief(c,w,h,cx,cy,scale,state.environment.chartSeed);
  const x=cx+fix.x*scale,y=cy-fix.y*scale;
  c.strokeStyle=c.fillStyle='#d6c4a1';c.lineWidth=1;c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.stroke();
  c.font='12px IBM Plex Mono,monospace';c.textAlign='left';
  c.fillText('LAST FIX · '+Math.floor(fix.time/60)+'m '+Math.floor(fix.time%60)+'s',x+12,y-8);
  return;
 }
 const {ctx:c,w,h}=canvasContext(canvas),p=chartTransform(chart,w,h,state),{scale:k,cx,cy}=p,sx=(x: number)=>cx+x*k,sy=(y: number)=>cy-y*k;
 const tl=chartWorldAt(chart,0,0,w,h,state),br=chartWorldAt(chart,w,h,w,h,state);
 chartRelief(c,w,h,cx,cy,k,state.environment.chartSeed);
 c.strokeStyle='#759a8133';c.lineWidth=.6;const grid=chart.zoom<.6?5000:chart.zoom<6?1000:chart.zoom<24?250:chart.zoom<80?100:25;
 for(let x=Math.floor(tl.x/grid)*grid;x<br.x;x+=grid){c.beginPath();c.moveTo(sx(x),0);c.lineTo(sx(x),h);c.stroke();}for(let y=Math.floor(br.y/grid)*grid;y<tl.y;y+=grid){c.beginPath();c.moveTo(0,sy(y));c.lineTo(w,sy(y));c.stroke();}
 c.textAlign='center';c.font='14px IBM Plex Mono,monospace';c.fillStyle='#b9c5a4';c.fillText('GREYBANK ISLAND',sx(-3800),sy(4000));c.fillStyle='#9ab29f';c.font='12px IBM Plex Mono,monospace';c.fillText('REEF · 65–110 M',sx(1900),sy(700));
 if(state.search&&!state.search.located){
  const a=state.search;c.strokeStyle='#e6c58b';c.fillStyle='#d6ad650b';c.setLineDash([8,6]);c.beginPath();
  c.arc(sx(a.x),sy(a.y),a.radius*k,0,Math.PI*2);c.fill();c.stroke();c.setLineDash([]);
  c.fillStyle='#ebcd97';c.font='12px IBM Plex Mono,monospace';c.textAlign='center';c.fillText('LAST REPORTED SEARCH AREA',sx(a.x),sy(a.y)-a.radius*k-5);
 }
 if(state.mission==='tiebreaker'){
  for(const area of state.battle?.areas??[]){
   c.strokeStyle='#73cfc090';c.fillStyle='#73cfc00c';c.setLineDash([9,7]);c.beginPath();c.arc(sx(area.x),sy(area.y),area.radius*k,0,Math.PI*2);c.fill();c.stroke();c.setLineDash([]);
   c.fillStyle='#a6d6ce';c.font='12px IBM Plex Mono,monospace';c.textAlign='center';c.fillText(area.label.toUpperCase()+' · BRIEFING',sx(area.x),sy(area.y)-area.radius*k-4);
  }
 }
 if(!state.convoy&&(state.mission!=='tiebreaker'||state.phase==='extract')){
 c.strokeStyle='#90bb9f';c.setLineDash([3,4]);c.beginPath();c.arc(sx(state.home.x),sy(state.home.y),(state.departure?200:400)*k,0,Math.PI*2);c.stroke();c.setLineDash([]);c.fillStyle='#bdd5af';c.font='14px IBM Plex Mono,monospace';c.fillText(state.departure?'GATE B · ANY DEPTH':'EXTRACTION · SURFACE',sx(state.home.x),sy(state.home.y)+(state.departure?200:400)*k+23);
 }
 for(const t of state.torpedoTracks)drawTorpedoMark(c,t,sx(t.x),sy(t.y),false,0,state.time);
 if(state.departure){const x=sx(state.departure.x),y=sy(state.departure.y);c.beginPath();c.arc(x,y,5,0,2*Math.PI);c.stroke();c.fillText('GATE A',x,y-9);}
 for(const v of state.ships){
  if(!v.wreckMark)continue;
  const mark=v.wreckMark,x=sx(mark.x),y=sy(mark.y);
  c.strokeStyle='#e6d7b7';c.lineWidth=2;c.beginPath();c.moveTo(x,y-7);c.lineTo(x,y+8);c.moveTo(x-5,y-2);c.lineTo(x+5,y-2);c.stroke();
  c.textAlign='left';c.fillStyle='#e6d7b7';c.font='11px IBM Plex Mono,monospace';c.fillText(state.convoy&&v.id==='plover'?'PLOVER · KNOWN WRECK':mark.observed?'WRECK':'PROBABLE WRECK',x+8,y+3);
 }
 c.lineWidth=1;
 if(state.site&&(!state.search||state.search.located)){const site=state.site;c.strokeStyle='#e5c389';c.beginPath();c.arc(sx(site.x),sy(site.y),Math.max(7,75*k),0,Math.PI*2);c.stroke();c.fillStyle='#efcf98';c.font='14px IBM Plex Mono,monospace';c.textAlign='left';c.fillText(site.name,sx(site.x)+12,sy(site.y)-12);c.font='12px IBM Plex Mono,monospace';c.fillText('MISSION SITE · '+Math.round(site.depth)+' M',sx(site.x)+12,sy(site.y)+8);}
 if(['remote','return'].includes(state.drone.mode)){c.strokeStyle='#81dfcc';c.setLineDash([3,3]);c.beginPath();c.moveTo(sx(state.x),sy(state.y));c.lineTo(sx(state.drone.x),sy(state.drone.y));c.stroke();c.setLineDash([]);c.fillStyle='#81dfcc';c.fillRect(sx(state.drone.x)-3,sy(state.drone.y)-3,6,6);}
 for(const q of chartContacts(state)){
  const e=estimateAt(q,state.time),sub=q.kind==='sub',area=q.sweepArea,v=velocity(q.fix);
  if(area&&!q.range&&state.time-area.time<90){
   const half=area.size/2;c.fillStyle='#91adba21';c.fillRect(sx(area.x-half),sy(area.y+half),area.size*k,area.size*k);
   c.fillStyle='#a9bfbd';c.textAlign='center';c.font='11px IBM Plex Mono,monospace';c.fillText('REPEATED PINGS · APPROX.',sx(area.x),sy(area.y));
  }
  c.strokeStyle=q.id===selected?'#dfc99b':sub?'#94ccdc':'#acb997';
  c.globalAlpha=q.exact?1:clamp(1-q.age/900,.25,.9);
  c.setLineDash(q.exact?[]:[4,5]);
  c.beginPath();
  if(q.range&&e){
   if(!q.exact){c.ellipse(sx(e.x),sy(e.y),Math.min(30000,e.major)*k,Math.min(30000,e.minor)*k,rad(e.angle)-Math.PI/2,0,Math.PI*2);c.stroke();}
   c.setLineDash([]);c.fillStyle=sub?'#b0ddec':'#ded8af';
   if(sub){const x=sx(e.x),y=sy(e.y);c.beginPath();c.moveTo(x,y-5);c.lineTo(x+5,y);c.lineTo(x,y+5);c.lineTo(x-5,y);c.closePath();c.stroke();}
   else c.fillRect(sx(e.x)-2,sy(e.y)-2,4,4);
   if(v){c.beginPath();c.moveTo(sx(e.x),sy(e.y));c.lineTo(sx(e.x+v.vx*60),sy(e.y+v.vy*60));c.stroke();}
   c.textAlign='left';c.font='12px IBM Plex Mono,monospace';
   c.fillText(q.label+(q.side||q.probableSide?' · '+affiliation(state,q):'')+(q.identified?' · '+q.name:sub?' · SUBMARINE':''),sx(e.x)+9,sy(e.y)-9);
   c.font='11px IBM Plex Mono,monospace';
   const age=q.exact?'LIVE':e.hasFix?Math.round(e.age)+' s OLD':'ESTIMATE';
   const motion=v&&(q.exact||q.courseEstimated)?deg(e.angle)+'° · '+(Math.hypot(v.vx,v.vy)/.514444).toFixed(1)+' KN':'COURSE / SPEED ?';
   const depth=typeof q.depthEstimate==='number'&&Number.isFinite(q.depthEstimate)?(q.exact?'':'~')+Math.round(q.depthEstimate)+' M':'DEPTH ?';
   c.fillText(sub?(depth+' · '+motion+' · '+age):age,sx(e.x)+9,sy(e.y)+8);
  }else if(!q.exact){
   c.moveTo(sx(state.x),sy(state.y));c.lineTo(sx(state.x+Math.sin(rad(q.bearing))*6500),sy(state.y+Math.cos(rad(q.bearing))*6500));c.stroke();
  }
  c.setLineDash([]);c.globalAlpha=1;
 }
 for(const note of state.soundBearings){
  const age=state.time-note.time;if(age>90)continue;
  const x=sx(note.x),y=sy(note.y),a=rad(note.bearing),dx=Math.sin(a),dy=-Math.cos(a),span=Math.max(w,h)*2;
  c.save();c.globalAlpha=1-age/105;c.strokeStyle='#d5aa79';c.fillStyle=c.strokeStyle;c.setLineDash([3,6]);
  c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*span,y+dy*span);c.stroke();c.font='10px monospace';
  c.fillText((note.kind==='launch'?'LAUNCH ':'SPLASH ')+deg(note.bearing)+'°',x+dx*56,y+dy*56);c.restore();
 }
 if(state.convoy?.pin){
  const pin=state.convoy.pin,x=sx(pin.x),y=sy(pin.y),radius=reportRadius(state)*k;
  const id=matchingBearing(state),contact=state.contacts.find(q=>q.id===id);
  c.strokeStyle='#edcf84';c.fillStyle='#edd59310';c.setLineDash([6,5]);c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();c.stroke();c.setLineDash([]);
  c.beginPath();c.moveTo(x,y+4);c.lineTo(x,y-9);c.lineTo(x+9,y-6);c.lineTo(x,y-3);c.stroke();
  if(x>=0&&x<=w&&y>=0&&y<=h){
   const title=(contact?contact.label+' · ':'')+'POSSIBLE SUB · TELEGRAM '+pin.number;
   const note=(contact?'LAMP + PASSIVE':'CONVOY ESTIMATE')+' · '+Math.round(state.time-pin.time)+' s OLD';
   c.font='12px IBM Plex Mono,monospace';c.textAlign='left';
   const width=Math.max(c.measureText(title).width,c.measureText(note).width)+12;
   const left=clamp(x-width/2,3,Math.max(3,w-width-3)),offset=clamp(radius,32,68)+11;
   const base=y-offset>46?y-offset:y+offset+30;
   c.beginPath();c.moveTo(x,y-4);c.lineTo(x,base<y?base:base-31);c.stroke();
   c.fillStyle='#182e31';c.fillRect(left,base-31,width,31);
   c.fillStyle='#f3d995';c.fillText(title,left+6,base-18);c.fillText(note,left+6,base-4);
  }
 }
 drawReconArea(c,sx,sy,k,scene);

 if(state.route){c.setLineDash([4,5]);c.strokeStyle='#d7bd82';c.beginPath();c.moveTo(sx(state.x),sy(state.y));c.lineTo(sx(state.route.x),sy(state.route.y));c.stroke();c.setLineDash([]);c.beginPath();c.arc(sx(state.route.x),sy(state.route.y),6,0,Math.PI*2);c.stroke();}
 c.save();c.translate(sx(state.x),sy(state.y));c.rotate(rad(state.heading));c.fillStyle='#e5d3a4';c.beginPath();c.moveTo(0,-11);c.lineTo(6,8);c.lineTo(0,5);c.lineTo(-6,8);c.closePath();c.fill();c.restore();c.fillStyle='#ced9c1';c.textAlign='left';c.font='12px IBM Plex Mono,monospace';c.fillText('YOU · '+Math.round(state.depth)+' M',sx(state.x)+15,sy(state.y)+22);
 c.strokeStyle='#b3c6a6';c.beginPath();c.moveTo(w-55,95);c.lineTo(w-55,132);c.stroke();c.fillStyle='#b3c6a6';c.textAlign='center';c.font='14px IBM Plex Mono,monospace';c.fillText('N',w-55,87);c.fillText('▲',w-55,106);
 c.font='12px IBM Plex Mono,monospace';c.textAlign='right';c.fillText((grid<1000?grid+' M':(grid/1000)+' KM')+' GRID',w-25,h-116);
}

function drawReconArea(c: CanvasRenderingContext2D,sx: (x: number)=>number,sy: (y: number)=>number,k: number,scene: CanvasScene){
 const {state,recon:rs,reconPlacement}=scene,area=rs.area;if(!area){if(reconPlacement){c.fillStyle='#e4cd9c';c.font='13px IBM Plex Mono,monospace';c.textAlign='left';c.fillText('TAP TO PLACE 10 KM RECON SQUARE',12,78);}return;}
 const active=!['idle','complete','failed'].includes(rs.phase);c.save();c.setLineDash(active?[9,5]:[5,7]);c.strokeStyle=rs.phase==='complete'?'#9ccea2':'#e2be7e';c.lineWidth=1.5;c.strokeRect(sx(area.x-area.size/2),sy(area.y+area.size/2),area.size*k,area.size*k);c.setLineDash([]);c.fillStyle='#d4cb9d';c.font='12px IBM Plex Mono,monospace';c.textAlign='left';c.fillText('RECON · '+(reconPlacement?'TAP TO MOVE':rs.phase.toUpperCase())+(active?' '+Math.round(rs.progress*100)+'%':''),12,78);if(active){c.beginPath();c.arc(20,96,5,state.time*3,state.time*3+Math.PI*1.4);c.stroke();}c.restore();
}
export function drawScope(canvas: HTMLCanvasElement, scene: CanvasScene){
 const {state,zoom}=scene;
 const look=scopeBearing(state);
 const {ctx:c,w,h}=canvasContext(canvas);c.clearRect(0,0,w,h);if(!state.scope||state.depth>15)return;
 const vignette=c.createRadialGradient(w/2,h*.48,Math.min(w,h)*.18,w/2,h*.48,Math.max(w,h)*.62);vignette.addColorStop(0,'#06101400');vignette.addColorStop(.65,'#06101405');vignette.addColorStop(1,'#030b11e0');c.fillStyle=vignette;c.fillRect(0,0,w,h);
 const cy=h*.5,cx=w/2;c.strokeStyle='#d5d8ba8c';c.lineWidth=.8;c.beginPath();c.moveTo(cx-100,cy);c.lineTo(cx-17,cy);c.moveTo(cx+17,cy);c.lineTo(cx+100,cy);c.moveTo(cx,cy-53);c.lineTo(cx,cy-15);c.moveTo(cx,cy+15);c.lineTo(cx,cy+53);for(let x=-80;x<=80;x+=20){if(!x)continue;c.moveTo(cx+x,cy-4);c.lineTo(cx+x,cy+4);}c.stroke();c.strokeStyle='#d5d8ba55';c.beginPath();c.arc(cx,cy,13,0,Math.PI*2);c.stroke();c.fillStyle='#c8ccb3';c.font='14px IBM Plex Mono,monospace';c.textAlign='center';c.fillText('6',cx+124,cy+3);c.fillText('6',cx-124,cy+3);
 if(scopeWashed(state))return;
 const focused=state.contacts.filter((q): q is PageContact&{name: string}=>!!q.identified&&q.name!==undefined&&q.age<=3&&q.kind!=='sub'&&Math.abs(delta(q.bearing,look))<19/zoom).sort((a,b)=>Math.abs(delta(a.bearing,look))-Math.abs(delta(b.bearing,look))).slice(0,1);
 for(const q of focused){const d=delta(q.bearing,look);const x=clamp(cx+Math.tan(rad(d))/Math.tan(rad(19/zoom))*cx,105,w-105);c.fillStyle='#d8d9b5';c.font='14px IBM Plex Mono,monospace';c.fillText(q.name.toUpperCase(),x,h*.56);c.fillStyle='#bdc7b0';c.font='12px IBM Plex Mono,monospace';c.fillText((q.range/1000).toFixed(1)+' KM · '+affiliation(state,q),x,h*.56+19);}
}
export function drawGun(canvas: HTMLCanvasElement){const {ctx:c,w,h}=canvasContext(canvas);c.clearRect(0,0,w,h);const x=w/2,y=h/2;c.strokeStyle='#e3d4ab';c.lineWidth=1;c.beginPath();c.arc(x,y,11,0,Math.PI*2);c.moveTo(x-50,y);c.lineTo(x-15,y);c.moveTo(x+15,y);c.lineTo(x+50,y);c.moveTo(x,y-35);c.lineTo(x,y-15);c.moveTo(x,y+15);c.lineTo(x,y+35);c.stroke();}
