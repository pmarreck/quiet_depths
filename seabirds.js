import {chartDepth} from './coast.js';
import {gameMath as Math, sinCos} from './game-math.js';
import {renderMath} from './render-math-elm.js';
import {hash01} from './surface-motion.js';

const distance = (a, b) => Math.hypot(a.x-b.x, a.y-b.y);
const interpolate = (a, b, t) => a+(b-a)*t;
const canFly = sea => sea.phase!=='Night' && sea.rain<=.02 && sea.storm<=.02 && sea.fog<=.16;
const flightInterval=175;

function bisectShore(from,dx,dy,water,land,dry) {
  for(let i=0;i<12;i++){
    const at=(water+land)/2;
    if(dry(from.x+dx*at,from.y+dy*at))land=at;
    else water=at;
  }
  return land;
}

// The chart's land masses bound the search distance. A radial sweep also
// looks for headlands between anchor bearings and then refines the best line.
function nearbyShore(from, seed) {
  const {greybank,coast}=renderMath({operation:'terrainGeometry',kind:'land',seed});
  const dry=(x,y)=>chartDepth(x,y,seed)<=-6;
  if(dry(from.x,from.y))return from;
  const anchors=[greybank];
  if(coast){
    for(const island of coast.islands){
      for(const offset of [0,-.42,.42]){
        anchors.push({x:island.x+offset*island.length*island.cos,y:island.y+offset*island.length*island.sin});
      }
    }
    for(const offset of [0,-1800,1800])anchors.push({x:from.x+offset,y:coast.mainland+4500});
  }
  let closest=greybank, range=distance(from,greybank);
  for(const anchor of anchors){
    if(!dry(anchor.x,anchor.y))continue;
    const dx=anchor.x-from.x,dy=anchor.y-from.y;
    const land=bisectShore(from,dx,dy,0,1,dry);
    const shore={x:from.x+dx*land,y:from.y+dy*land};
    const reach=distance(from,shore);
    if(reach<range){closest=shore;range=reach;}
  }

  let bestBearing=Math.atan2(closest.x-from.x,closest.y-from.y);
  const spacing=Math.max(65,range/64),sector=Math.PI/36;
  const sweep=bearing=>{
    const [dx,dy]=sinCos(bearing);
    for(let water=0;water<range;water+=spacing){
      const sample=Math.min(water+spacing,range);
      if(dry(from.x+dx*sample,from.y+dy*sample)){
        range=bisectShore(from,dx,dy,water,sample,dry);
        closest={x:from.x+dx*range,y:from.y+dy*range};
        bestBearing=bearing;
        return;
      }
    }
  };
  for(let i=0;i<72;i++)sweep(i*sector);
  for(const offset of [sector/2,sector/4,sector/8]){
    const center=bestBearing;
    sweep(center-offset);
    sweep(center+offset);
  }
  return closest;
}

function flightWindow(seed, slot) {
  const draw=index=>hash01(seed,34000+slot*7+index);
  const start=slot*flightInterval+6+draw(0)*(slot===0?15:95);
  return {slot,start,end:start+18+draw(1)*8,count:2+Math.floor(draw(2)*3),
    height:10+draw(3)*12,offshore:115+draw(4)*43,side:draw(5)<.5?-1:1,enabled:slot===0||draw(6)>.2};
}

function passingFlight(state, window) {
  const angle=state.heading*Math.PI/180;
  const [forwardX,forwardY]=sinCos(angle);
  const [dx,dy]=sinCos(angle+window.side*1.40);
  const halfPass=(window.end-window.start)*14/2;
  return {...window,dx,dy,
    x:state.x+forwardX*window.offshore-dx*halfPass,
    y:state.y+forwardY*window.offshore-dy*halfPass};
}

function flightPoint(flight,time) {
  const travel=(time-flight.start)*14;
  return {x:flight.x+travel*flight.dx,y:flight.y+travel*flight.dy};
}

function gullMeshes(T) {
  const body=new T.SphereGeometry(1,8,5);
  const wing=new T.BufferGeometry();
  wing.setAttribute('position',new T.Float32BufferAttribute([
    0,0,-.18, .43,.06,-.23, .85,.01,-.31, .65,0,.03, .27,0,.17, 0,0,.13,
  ],3));
  wing.setIndex([0,1,4,0,4,5,1,3,4,1,2,3]);
  wing.addGroup(0,9,0);
  wing.addGroup(9,3,1);
  wing.computeVertexNormals();
  const plumage=new T.MeshStandardMaterial({color:0xd6d8d2,roughness:1});
  const feathers=[0xa0a6a8,0x202a2f].map(color=>new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide}));
  return Array.from({length:4},()=>{
    const group=new T.Group(), torso=new T.Mesh(body,plumage);
    torso.scale.set(.13,.13,.36);
    const left=new T.Mesh(wing,feathers),right=new T.Mesh(wing,feathers);
    left.scale.x=-1;
    group.add(torso,left,right);
    return {group,left,right};
  });
}

export class Seabirds {
  constructor(T,scene) {
    this.group=new T.Group();
    this.group.name='seabirds';
    this.group.visible=false;
    this.birds=gullMeshes(T);
    this.group.add(...this.birds.map(bird=>bird.group));
    scene.add(this.group);
  }

  update(state,sea,time,underwater,replay=false) {
    const seed=state.patrol.seed,chartSeed=state.environment.chartSeed;
    if(seed!==this.seed || chartSeed!==this.chartSeed || state.mission!==this.mission || replay!==this.replay || time<this.time){
      this.seed=seed;
      this.chartSeed=chartSeed;
      this.mission=state.mission;
      this.replay=replay;
      this.flight=null;
      this.window=null;
    }
    const previous=this.time??time;
    this.time=time;
    this.group.visible=false;
    const fair=canFly(sea);
    if(!this.flight){
      if(!fair)return;
      const slot=Math.floor(time/flightInterval);
      if(this.window?.slot!==slot)this.window=flightWindow(seed,slot);
      const window=this.window;
      if(window.used || !window.enabled || time<window.start || time>=window.end)return;
      window.used=true;
      this.flight=passingFlight(state,window);
    }
    const flight=this.flight;
    if(!fair&&!flight.retreat){
      const start=Math.max(flight.start,Math.min(previous,flight.end));
      const from=flightPoint(flight,start),shore=nearbyShore(from,chartSeed);
      flight.retreat={from,shore,start,range:distance(from,shore)};
    }
    let point,dx,dy,height=flight.height;
    if(flight.retreat){
      const {from,shore,start,range}=flight.retreat;
      const traveled=(time-start)*20;
      if(traveled>=range){this.flight=null;return;}
      const at=traveled/range;
      point={x:interpolate(from.x,shore.x,at),y:interpolate(from.y,shore.y,at)};
      dx=(shore.x-from.x)/range;
      dy=(shore.y-from.y)/range;
      height+=Math.sin(at*Math.PI)*12;
    }else{
      if(time>=flight.end){this.flight=null;return;}
      point=flightPoint(flight,time);
      ({dx,dy}=flight);
    }
    if(underwater)return;
    this.group.visible=true;
    this.group.position.set(point.x,height,-point.y);
    this.group.rotation.y=-Math.atan2(dx,dy);
    for(const [i,{group,left,right}] of this.birds.entries()){
      group.visible=i<flight.count;
      if(!group.visible)continue;
      group.position.set((i%2===0?1:-1)*i*1.9,Math.sin(time*1.3+i)*.57,i*3.7);
      const glide=Math.max(0,Math.sin(time*2.1+i*1.6));
      const flap=.12+glide*Math.sin(time*17+i*2)*.67;
      left.rotation.z=-flap;
      right.rotation.z=flap;
    }
  }
}
