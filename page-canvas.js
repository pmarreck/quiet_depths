// The page's canvases: the sonar display (and its mini copy), the hydrophone trace, the chart,
// the periscope's reticle and the deck gun's sight. Moved from app.js unchanged but for the page
// state each reads, which now comes in a CanvasScene rather than from the page's globals.
import {SONAR_RANGES, hydrophoneTrace, sonarLayout, sonarRangeFraction} from './ui.js';
import {affiliation} from './fleet-action.js';
import {chartContacts,contactEstimate,sonarContact} from './contact-display-cache.js';
import {chartTransform, chartWorldAt, relativeBearing, scopeBearing, wrapHeading} from './controls.js';
import {chartRelief} from './chart-relief.js';
import {drawSonarGlass, signalOpacity} from './instrument-damage.js';
import {scopeWashed} from './environment.js';
import {electricalStatus,equipmentOutput,matchingBearing,reportRadius} from './worker-readings.js';
import {bearing, clamp, distance, rad} from './mechanics.js';
import {gameMath as Math, sinCos} from './game-math.js';
import {renderMath} from './render-math-elm.js';
import {navigationLayout} from './navigation-layout.js';

/** @param {number} angle */
const deg = angle => String(Math.round(wrapHeading(angle)) % 360).padStart(3, '0');

/** @param {CanvasRenderingContext2D} context @param {number} angle */
function rotateCanvas(context, angle) {
 const [sine, cosine] = sinCos(angle);
 context.transform(cosine, sine, -sine, cosine, 0, 0);
}

// A fix's velocity, or null for a fix without one (an old save's, which drew no motion line and
// read NaN knots before this module was typed).
/** @param {{vx?:number,vy?:number}} [fix] */
const velocity=fix=>fix&&fix.vx!==undefined&&fix.vy!==undefined?{vx:fix.vx,vy:fix.vy}:null;

// What the canvases read of the page: the patrol, the chart's camera, the scope's zoom, the
// contact selected, the sonar's instrument and range, the presentation clock and whether the
// player asked for reduced motion, and the imaging sonar's display and current paper.
/** @typedef {object} PageWorld */
/** @typedef {object} PageTorpedoTrack */
/**
 * @typedef {{
 *   state: PageWorld,
 *   recon: {area:{x:number,y:number,size:number}|null,active:boolean,phase:string,progress:number},
 *   reconPlacement: boolean,
 *   chart: Parameters<typeof chartTransform>[0],
 *   zoom: number,
 *   selected: string|null,
 *   instrument: 'bearings'|'scribbler'|'painter',
 *   sonarRange: number,
 *   presentationSeconds: number,
 *   reducedMotion: boolean,
 *   imagerDisplay: import('./sonar-imager.js').ImagerDisplay,
 *   paper: () => import('./sonar-imager.js').ImagerPaper,
 * }} CanvasScene
 */

/** @param {string} kind @param {object} fields */
const presentation=(kind,fields)=>renderMath({operation:'canvasPresentation',kind,...fields});
const reticles=presentation('reticles',{});
const greybank=presentation('greybank',{});

function drawNavigationAids(context,screenEast,screenNorth,scale,width,height) {
  const [east,north]=navigationLayout.lighthouse;
  const lightX=screenEast(east), lightY=screenNorth(north);
  context.fillStyle='#f1d07c';
  context.textAlign='right';
  context.fillRect(lightX-2,lightY-2,4,4);
  if(scale>.04)context.fillText('REEF LIGHT',lightX-6,lightY+3);
  if(scale<.045)return;
  for(const {name,point,kind} of navigationLayout.marks){
    const x=screenEast(point[0]), y=screenNorth(point[1]);
    if(x<0||width<x||y<0||height<y)continue;
    context.fillStyle=kind==='can'?'#61c58d':kind==='nun'?'#ef625a':'#eee3cd';
    if(kind==='can')context.fillRect(x-3,y-3,6,6);
    else{
      context.beginPath();
      if(kind==='nun'){
        context.moveTo(x,y-5);context.lineTo(x+4,y+3);context.lineTo(x-4,y+3);context.closePath();
      }else context.arc(x,y,3,0,2*Math.PI);
      context.fill();
    }
    if(scale>.09){
      context.textAlign='left';
      context.fillText(name,x+7,y+4);
    }
  }
}

/** @param {HTMLCanvasElement} c */
function canvasContext(c){const r=c.getBoundingClientRect(),d=Math.min(devicePixelRatio,2);if(c.width!==Math.round(r.width*d)||c.height!==Math.round(r.height*d)){c.width=Math.round(r.width*d);c.height=Math.round(r.height*d);}const ctx=c.getContext('2d');if(!ctx)throw new Error('This browser cannot draw a 2D canvas.');ctx.setTransform(d,0,0,d,0,0);return{ctx,w:r.width,h:r.height};}
/** @param {HTMLCanvasElement} canvas @param {boolean} mini @param {number} time @param {CanvasScene} scene */
export function drawSonar(canvas,mini,time,scene){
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
 const dial=presentation('sonarDial',{center:{x:cx,y:cy},radius:R,heading:state.heading,time,pingAge:state.pingAge});
 c.lineWidth=.7;c.strokeStyle='#547c6050';
 for(const radius of dial.rings){c.beginPath();c.arc(cx,cy,radius,0,Math.PI*2);c.stroke();}
 for(const mark of dial.marks){c.beginPath();c.moveTo(cx,cy);c.lineTo(mark.x,mark.y);c.stroke();}
 c.fillStyle='#9cb794';c.font=(mini?'12':'14')+'px IBM Plex Mono, monospace';c.textAlign='center';
 for(const mark of dial.marks)c.fillText(mark.label,mark.labelX,mark.labelY);
 c.fillStyle='#d7b77d';c.font='12px IBM Plex Mono,monospace';c.fillText('N',dial.northX,dial.northY);
 c.save();c.translate(cx,cy);rotateCanvas(c,dial.sweep);const sg=c.createConicGradient(-.5,0,0);sg.addColorStop(0,'#b0bc6d00');sg.addColorStop(.06,'#a0bc6d25');sg.addColorStop(.08,'#b8ce8020');sg.addColorStop(.081,'#b0bc6d00');sg.addColorStop(1,'#b0bc6d00');c.fillStyle=sg;c.beginPath();c.arc(0,0,R,0,Math.PI*2);c.fill();c.restore();
 if(dial.ping){c.strokeStyle=`rgba(192,209,136,${dial.ping.alpha})`;c.beginPath();c.arc(cx,cy,dial.ping.radius,0,Math.PI*2);c.stroke();}
 const labels=[];
 for(const q of state.contacts){
  const {bearing,range}=sonarContact(state,q);
  const fraction=sonarRangeFraction(range,scale);
  if(fraction===null)continue;
  const a=rad(relativeBearing(bearing,state.heading)),[east,north]=sinCos(a),r=fraction*R,x=cx+east*r,y=cy-north*r;
  c.strokeStyle=q.id===selected?'#efd19a':'#a3bd78';const alpha=signalOpacity(health,q.bearing*.12,presentationSeconds,reducedMotion);c.globalAlpha=Math.max(.25,1-q.age/220)*alpha;c.lineWidth=q.id===selected?1.5:1;
  if(range===null){c.beginPath();c.arc(cx,cy,r,a-Math.PI/2-.05,a-Math.PI/2+.05);c.stroke();c.setLineDash([2,5]);c.beginPath();c.moveTo(cx+east*R*.2,cy-north*R*.2);c.lineTo(x,y);c.stroke();c.setLineDash([]);}else{c.beginPath();c.moveTo(x,y-5);c.lineTo(x+5,y);c.lineTo(x,y+5);c.lineTo(x-5,y);c.closePath();c.stroke();}
  if(!mini)labels.push({q,x,y,range,alpha});c.globalAlpha=1;
 }
 for(const t of state.torpedoTracks){
  const f=sonarRangeFraction(distance(state,t),scale);if(f===null)continue;
  const [east,north]=sinCos(rad(relativeBearing(bearing(state,t),state.heading)));
  drawTorpedoMark(c,t,cx+east*R*f,cy-north*R*f,mini,state.heading,state.time);
 }
 /** @type {{x:number,y:number}[]} */
 const occupied=[];
 for(const {q,x,y,range,alpha} of labels.sort((a,b)=>a.y-b.y)){
  c.globalAlpha=alpha;
  if(shortLabels){let lx=clamp(x+9,15,w-35),ly=clamp(y-8,65,h-20);if(occupied.some(p=>Math.abs(p.x-lx)<25&&Math.abs(p.y-ly)<14))ly+=14;occupied.push({x:lx,y:ly});c.fillStyle=q.id===selected?'#efd19a':'#c2cfa5';c.textAlign='left';c.font='11px IBM Plex Mono,monospace';c.fillText(q.label,lx,ly);continue;}
  let ly=clamp(y-8,65,h-30),lx=clamp(x+15,20,w-190);while(occupied.some(p=>Math.abs(p.x-lx)<180&&Math.abs(p.y-ly)<38))ly+=38;occupied.push({x:lx,y:ly});
  c.strokeStyle='#86a17c66';c.beginPath();c.moveTo(x+5,y);c.lineTo(lx-4,ly);c.stroke();c.textAlign='left';c.font='14px IBM Plex Mono,monospace';c.fillStyle='#d4d6af';c.fillText((q.side||q.probableSide?affiliation(state,q)+' · ':'')+(q.identified?q.name:q.label),lx,ly);c.font='12px IBM Plex Mono,monospace';c.fillStyle='#a2b69a';c.fillText(range===null?'RANGE UNKNOWN':Math.round(q.confidence*100)+'% CONFIDENCE',lx,ly+17);
 }
 c.globalAlpha=1;c.fillStyle='#e2d19e';c.beginPath();c.moveTo(cx,cy-8);c.lineTo(cx-4,cy+5);c.lineTo(cx+4,cy+5);c.closePath();c.fill();
 drawSonarGlass(c,w,h,health);
}
/** @param {HTMLCanvasElement} canvas @param {number} time @param {CanvasScene} scene */
export function drawHydrophones(canvas,time,scene){
 const {state,presentationSeconds,reducedMotion}=scene;
 const {ctx:c,w,h}=canvasContext(canvas);
 if(w<2||h<2)return;
 c.clearRect(0,0,w,h);
 const angles=state.contacts.map(q=>relativeBearing(q.bearing,state.heading));
 c.beginPath();
 const levels=hydrophoneTrace(angles,w,h,time);
 for(const [index,y] of levels.entries()){
  const x=index*2;
  if(x===0)c.moveTo(x,y);else c.lineTo(x,y);
 }
 c.globalAlpha=signalOpacity(state.systems.sonar,0,presentationSeconds,reducedMotion);c.strokeStyle='#a5b678';c.lineWidth=1;c.stroke();c.globalAlpha=1;
}
// A torpedo track's mark, faded once its fix is 8 s older than `now`, the patrol's time.
/**
 * @param {CanvasRenderingContext2D} c @param {PageTorpedoTrack} t
 * @param {number} x @param {number} y @param {boolean} mini @param {number} up @param {number} now
 */
function drawTorpedoMark(c,t,x,y,mini,up,now){
 c.save();c.translate(x,y);c.globalAlpha=now-t.time>8?.55:1;c.fillStyle=c.strokeStyle='#ffe49a';
 if(t.course!==null){const [east,north]=sinCos(rad(t.course-up));c.beginPath();c.moveTo(0,0);c.lineTo(east*12,-north*12);c.stroke();}
 c.textAlign='left';c.font='bold 12px IBM Plex Mono,monospace';c.fillText(mini?'T':'T'+t.id,3,-3);c.restore();
}
/** @param {HTMLCanvasElement} canvas @param {HTMLElement} terrain @param {CanvasScene} scene */
export function drawChart(canvas,terrain,scene){
 const {state,chart,selected}=scene;
 if(electricalStatus(state).blackout){
  const {ctx:c,w,h}=canvasContext(canvas);
  const fix=state.blackoutFix;
  c.clearRect(0,0,w,h);
  terrain.hidden=!fix;
  if(!fix)return;
  const {cx,cy,scale}=chartTransform({...chart,follow:true},w,h,fix);
  chartRelief(terrain,w,h,cx,cy,scale,state.environment.chartSeed);
  const x=cx+fix.x*scale,y=cy-fix.y*scale;
  c.strokeStyle=c.fillStyle='#d6c4a1';c.lineWidth=1;c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.stroke();
  c.font='12px IBM Plex Mono,monospace';c.textAlign='left';
  c.fillText('LAST FIX · '+Math.floor(fix.time/60)+'m '+Math.floor(fix.time%60)+'s',x+12,y-8);
  return;
 }
 const {ctx:c,w,h}=canvasContext(canvas),p=chartTransform(chart,w,h,state),{scale:k,cx,cy}=p,sx=x=>cx+x*k,sy=y=>cy-y*k;
 c.clearRect(0,0,w,h);
 terrain.hidden=false;
 const tl=chartWorldAt(chart,0,0,w,h,state),br=chartWorldAt(chart,w,h,w,h,state);
 chartRelief(terrain,w,h,cx,cy,k,state.environment.chartSeed);
 c.strokeStyle='#759a8133';c.lineWidth=.6;
 const grid=presentation('chartGrid',{zoom:chart.zoom,topLeft:tl,bottomRight:br,center:{x:cx,y:cy},scale:k});
 c.beginPath();
 for(const x of grid.vertical){c.moveTo(x,0);c.lineTo(x,h);}
 c.stroke();c.beginPath();
 for(const y of grid.horizontal){c.moveTo(0,y);c.lineTo(w,y);}
 c.stroke();
 const [[islandX,islandY],airbase,navalBase]=greybank;
 c.textAlign='center';c.font='14px IBM Plex Mono,monospace';c.fillStyle='#b9c5a4';
 c.fillText('GREYBANK ISLAND',sx(islandX),sy(islandY)-11);
 c.font='12px IBM Plex Mono,monospace';
 for(const [[wx,wy],label,align] of [[airbase,'AIRBASE','right'],[navalBase,'NAVAL BASE','left']]){
  const x=sx(wx),y=sy(wy);
  c.fillRect(x-2,y-2,4,4);c.textAlign=align;
  c.fillText(label,x+(align==='left'?7:-7),y+4);
 }
 drawNavigationAids(c,sx,sy,k,w,h);
 c.textAlign='center';c.fillStyle='#9ab29f';c.fillText('REEF · 65–110 M',sx(1900),sy(700));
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
  const e=contactEstimate(state,q),sub=q.kind==='sub',area=q.sweepArea,v=velocity(q.fix);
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
   const [east,north]=sinCos(rad(q.bearing));
   c.moveTo(sx(state.x),sy(state.y));c.lineTo(sx(state.x+east*6500),sy(state.y+north*6500));c.stroke();
  }
  c.setLineDash([]);c.globalAlpha=1;
 }
 for(const note of state.soundBearings){
  const age=state.time-note.time;if(age>90)continue;
  const [east,north]=sinCos(rad(note.bearing));
  const x=sx(note.x),y=sy(note.y),dx=east,dy=-north,span=Math.max(w,h)*2;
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
 c.save();c.translate(sx(state.x),sy(state.y));rotateCanvas(c,rad(state.heading));c.fillStyle='#e5d3a4';c.beginPath();c.moveTo(0,-11);c.lineTo(6,8);c.lineTo(0,5);c.lineTo(-6,8);c.closePath();c.fill();c.restore();c.fillStyle='#ced9c1';c.textAlign='left';c.font='12px IBM Plex Mono,monospace';c.fillText('YOU · '+Math.round(state.depth)+' M',sx(state.x)+15,sy(state.y)+22);
 c.strokeStyle='#b3c6a6';c.beginPath();c.moveTo(w-55,95);c.lineTo(w-55,132);c.stroke();c.fillStyle='#b3c6a6';c.textAlign='center';c.font='14px IBM Plex Mono,monospace';c.fillText('N',w-55,87);c.fillText('▲',w-55,106);
 c.font='12px IBM Plex Mono,monospace';c.textAlign='right';c.fillText((grid.step<1000?grid.step+' M':(grid.step/1000)+' KM')+' GRID',w-25,h-116);
}

/**
 * @param {CanvasRenderingContext2D} c @param {(x:number)=>number} sx @param {(y:number)=>number} sy
 * @param {number} k @param {CanvasScene} scene
 */
function drawReconArea(c,sx,sy,k,scene){
 const {state,recon:rs,reconPlacement}=scene,area=rs.area;if(!area){if(reconPlacement){c.fillStyle='#e4cd9c';c.font='13px IBM Plex Mono,monospace';c.textAlign='left';c.fillText('TAP TO PLACE 10 KM RECON SQUARE',12,78);}return;}
 const {active}=rs;c.save();c.setLineDash(active?[9,5]:[5,7]);c.strokeStyle=rs.phase==='complete'?'#9ccea2':'#e2be7e';c.lineWidth=1.5;c.strokeRect(sx(area.x-area.size/2),sy(area.y+area.size/2),area.size*k,area.size*k);c.setLineDash([]);c.fillStyle='#d4cb9d';c.font='12px IBM Plex Mono,monospace';c.textAlign='left';c.fillText('RECON · '+(reconPlacement?'TAP TO MOVE':rs.phase.toUpperCase())+(active?' '+Math.round(rs.progress*100)+'%':''),12,78);if(active){c.beginPath();c.arc(20,96,5,state.time*3,state.time*3+Math.PI*1.4);c.stroke();}c.restore();
}
/** @param {CanvasRenderingContext2D} c @param {number} x @param {number} y @param {number[][]} lines */
function drawReticleLines(c,x,y,lines){
 for(const [dx,dy,endX,endY] of lines){c.moveTo(x+dx,y+dy);c.lineTo(x+endX,y+endY);}
}

/** @param {HTMLCanvasElement} canvas @param {CanvasScene} scene */
export function drawScope(canvas,scene){
 const {state,zoom}=scene;
 const look=scopeBearing(state);
 const {ctx:c,w,h}=canvasContext(canvas);c.clearRect(0,0,w,h);
 if(!presentation('scopeReady',{raised:!!state.scope,depth:state.depth}))return;
 const vignette=c.createRadialGradient(w/2,h*.48,Math.min(w,h)*.18,w/2,h*.48,Math.max(w,h)*.62);vignette.addColorStop(0,'#06101400');vignette.addColorStop(.65,'#06101405');vignette.addColorStop(1,'#030b11e0');c.fillStyle=vignette;c.fillRect(0,0,w,h);
 const cy=h*.5,cx=w/2;c.strokeStyle='#d5d8ba8c';c.lineWidth=.8;c.beginPath();drawReticleLines(c,cx,cy,reticles.scope.lines);
 c.stroke();c.strokeStyle='#d5d8ba55';c.beginPath();c.arc(cx,cy,reticles.scope.radius,0,Math.PI*2);c.stroke();c.fillStyle='#c8ccb3';c.font='14px IBM Plex Mono,monospace';c.textAlign='center';c.fillText('6',cx+124,cy+3);c.fillText('6',cx-124,cy+3);
 if(scopeWashed(state))return;
 const focused=presentation('scopeContact',{width:w,height:h,zoom,look,contacts:state.contacts});
 if(!focused)return;
 c.fillStyle='#d8d9b5';c.font='14px IBM Plex Mono,monospace';c.fillText(focused.name,focused.x,focused.y);
 c.fillStyle='#bdc7b0';c.font='12px IBM Plex Mono,monospace';
 c.fillText(focused.range+affiliation(state,state.contacts[focused.index]),focused.x,focused.y+19);
}
/** @param {HTMLCanvasElement} canvas */
export function drawGun(canvas){const {ctx:c,w,h}=canvasContext(canvas);c.clearRect(0,0,w,h);const x=w/2,y=h/2;c.strokeStyle='#e3d4ab';c.lineWidth=1;c.beginPath();c.arc(x,y,reticles.gun.radius,0,Math.PI*2);drawReticleLines(c,x,y,reticles.gun.lines);c.stroke();}
