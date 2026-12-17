import {bindTwoFinger} from './view-gestures.js';
import {applyHelmKeys,canIssue,chartWorldAt,feedActive,orbitDrag,panChart,steerDrone,zoomChart} from './controls.js';
import {stationInput as decide} from './station-input.js';
import {gameMath as Math} from './game-math.js';

/** @typedef {Parameters<typeof steerDrone>[0]} Live */
/** @typedef {Parameters<typeof steerDrone>[1]} Context */
/** @typedef {{x:number,y:number}} Point */
/** @typedef {Parameters<typeof panChart>[0] & {reconArea:(Point & {size:number})|null}} PointerChart */
/** @typedef {{pointer:number|string,prior:Point,origin:Point,moved:boolean}} Drag */
/** @typedef {{moved:boolean,dx:number,dy:number}} DragStep */
/** @typedef {{kind:'orbit'|'chart'|'range'|'optical'|'scroll'|'zoom',value:number}} InputEffect */

/**
 * @typedef {Object} PointerPage
 * @property {HTMLElement} viewport
 * @property {()=>Live} world
 * @property {()=>Context} context
 * @property {()=>string} view
 * @property {()=>string} instrument
 * @property {()=>number} zoom
 * @property {()=>PointerChart} chart
 * @property {()=>{yaw:number,pitch:number}} orbit
 * @property {()=>number} sonarRange
 * @property {(range:number)=>void} setSonarRange
 * @property {()=>boolean} replaying
 * @property {()=>boolean} pilotEnabled
 * @property {()=>boolean} compact
 * @property {()=>boolean} hasScene
 * @property {()=>number} reconFootprint
 * @property {()=>boolean} placingRecon
 * @property {()=>void} endReconPlacement
 * @property {{press:(source:string,key:string)=>void,release:(source:string)=>void}} held
 * @property {(factor:number)=>void} changeZoom
 * @property {(factor:number)=>void} zoomOrbit
 * @property {()=>{height:number,scrollRows:(rows:number)=>void}} paper
 * @property {(name:string)=>void} openDrawer
 * @property {(text:string)=>void} toast
 * @property {()=>void} updateUI
 */


/** @param {EventTarget|null} target */
const isDragControl=target=>/** @type {Element} */ (target).closest('button,input,select,.photo-card,.order-sheet');
/** @param {EventTarget|null} target */
const keyButton=target=>/** @type {HTMLButtonElement|null|undefined} */ (/** @type {Element} */ (target).closest?.('[data-key]'));

/** @param {PointerPage} page */
export function pagePointer(page) {
  const vp=page.viewport;
  /** @type {Drag|null} */
  let drag=null;
  let sonarZoomDelta=0;
  const can=()=>canIssue(page.world(),page.context());
  const station=()=>({view:page.view(),instrument:page.instrument()});

  // Capture the pointer so a thumb sliding off a button keeps it held.
  document.addEventListener('pointerdown', e => {
    const button = keyButton(e.target);
    if (!button || button.disabled) return;
    e.preventDefault();e.stopPropagation();
    const key=button.dataset.key??'';
    const dt=decide('hold',{canIssue:can(),key,pilot:page.pilotEnabled()});
    if(dt===null)return;
    button.setPointerCapture(e.pointerId); page.held.press('touch:' + e.pointerId, key);
    applyHelmKeys(page.world(),page.context(),new Set([key]),dt);
    button.classList.add('held');page.updateUI();
  });
  for(const type of /** @type {const} */ (['pointerup','pointercancel','lostpointercapture'])){
    document.addEventListener(type,e=>{
      const button=keyButton(e.target);
      if(!button)return;
      page.held.release('touch:'+e.pointerId);button.classList.remove('held');
    });
  }

  /** @param {number} factor @param {number} x @param {number} y */
  function zoomStation(factor,x,y){
    /** @type {InputEffect|null} */
    const gesture=decide('zoom',{...station(),factor});
    if(!gesture)return;
    switch(gesture.kind){
      case 'orbit':page.zoomOrbit(gesture.value);break;
      case 'chart':{
        const r=vp.getBoundingClientRect();
        zoomChart(page.chart(),gesture.value,x-r.left,y-r.top,r.width,r.height,page.world());
        page.updateUI();
        break;
      }
      case 'range':{
        const next=decide('range',{delta:sonarZoomDelta,factor:gesture.value,current:page.sonarRange()});
        sonarZoomDelta=next.delta;
        if(next.range!==null){page.setSonarRange(next.range);page.updateUI();}
        break;
      }
      case 'optical':page.changeZoom(gesture.value);break;
    }
  }
  /** @param {number} pixels */
  function scrollPaper(pixels){
    const paper=page.paper(),height=vp.getBoundingClientRect().height;
    paper.scrollRows(decide('scroll',{pixels,paper:paper.height,height}));
    page.updateUI();
  }
  const viewGesture=bindTwoFinger(vp,()=>decide('pinchEnabled',{...station(),replaying:page.replaying()}),
    ()=>{drag=null;sonarZoomDelta=0;},gesture=>{
      const action=decide('pinchAction',{...station(),gesture:gesture.kind});
      if(action==='scroll')scrollPaper(gesture.scroll);
      else if(action==='zoom')zoomStation(gesture.factor,gesture.x,gesture.y);
    });
  /** @param {string} event @param {string} pointerType */
  const mayBegin=(event,pointerType)=>{
    const view=page.view();
    return decide('mayDrag',{event,pointerType,view,feed:feedActive(page.world(),view),canIssue:can(),
      pilot:page.pilotEnabled(),hasScene:page.hasScene(),compact:page.compact()});
  };
  /** @param {number|string} pointer @param {number} x @param {number} y */
  function beginViewDrag(pointer,x,y){
    const origin={x,y};
    drag={pointer,prior:origin,origin,moved:false};
  }
  /** @param {Drag} held @param {number} x @param {number} y @param {boolean} rov */
  function motion(held,x,y,rov){
    const point={x,y};
    /** @type {DragStep|null} */
    const step=decide('drag',{drag:held,point,rov});
    if(step){held.prior=point;held.moved=step.moved;}
    return step;
  }
  /** @param {Drag} held @param {number} x @param {number} y */
  function steerFromDrag(held,x,y){
    const step=motion(held,x,y,true);
    if(step)steerDrone(page.world(),page.context(),step.dx,step.dy);
  }

  vp.addEventListener('pointerdown',e=>{
    if(viewGesture()||drag||isDragControl(e.target)||!mayBegin('pointer',e.pointerType))return;
    e.preventDefault();
    beginViewDrag(e.pointerId,e.clientX,e.clientY);
    vp.setPointerCapture(e.pointerId);
  });
  vp.addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const view=page.view();
    if(view==='drone'){steerFromDrag(drag,e.clientX,e.clientY);return;}
    const step=motion(drag,e.clientX,e.clientY,false);
    if(!step)return;
    const {dx,dy,moved}=step;
    const boat=page.world(),action=decide('dragEffect',{view,moved,feed:feedActive(boat,view),canIssue:can()});
    switch(action){
      case 'orbit':orbitDrag(page.orbit(),dx,dy);break;
      case 'chart':{
        const r=vp.getBoundingClientRect();
        panChart(page.chart(),dx,dy,r.width,r.height,boat);
        break;
      }
      case 'optic':
      case 'gun':{
        const angles={scope:boat.scopeAngle,tower:boat.towerAngle,towerPitch:boat.towerPitch,gun:boat.gun.angle,elevation:boat.gun.elevation};
        const changed=decide('optics',{view,zoom:page.zoom(),shift:{x:dx,y:dy},angles});
        Object.assign(action==='gun'?boat.gun:boat,changed);
        break;
      }
    }
  });
  vp.addEventListener('pointerup',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    if(decide('chartTap',{view:page.view(),moved:drag.moved,canIssue:can()})){
      const r=vp.getBoundingClientRect(),boat=page.world();
      const point=chartWorldAt(page.chart(),e.clientX-r.left,e.clientY-r.top,r.width,r.height,boat);
      const recon=page.placingRecon();
      const order=decide('chartOrder',{recon,point,size:recon?page.reconFootprint():0,speed:boat.targetSpeed});
      if(order.kind==='recon'){
        page.chart().reconArea=order.area;
        page.endReconPlacement();page.openDrawer('recon');
      }else Object.assign(boat,order.boat);
      page.toast(order.message);
    }
    drag=null;page.updateUI();
  });
  for(const type of /** @type {const} */ (['pointercancel','lostpointercapture'])){
    vp.addEventListener(type,e=>{if(drag?.pointer===e.pointerId)drag=null;});
  }
  // Touch follows the initiating finger when the browser does not deliver a
  // captured pointer stream to the live viewport.
  vp.addEventListener('touchstart',e=>{
    if(drag||isDragControl(e.target)||!mayBegin('touch','touch'))return;
    const touch=e.changedTouches[0];
    e.preventDefault();beginViewDrag('touch:'+touch.identifier,touch.clientX,touch.clientY);
  },{passive:false});
  vp.addEventListener('touchmove',e=>{
    const held=drag;
    if(page.view()!=='drone'||!held)return;
    const touch=Array.from(e.changedTouches).find(candidate=>'touch:'+candidate.identifier===held.pointer);
    if(!touch)return;
    e.preventDefault();steerFromDrag(held,touch.clientX,touch.clientY);
  },{passive:false});
  for(const type of /** @type {const} */ (['touchend','touchcancel'])){
    vp.addEventListener(type,e=>{
      const held=drag;
      if(held&&Array.from(e.changedTouches).some(touch=>'touch:'+touch.identifier===held.pointer)){
        drag=null;page.updateUI();
      }
    });
  }
  vp.addEventListener('wheel',e=>{
    if(isDragControl(e.target))return;
    /** @type {InputEffect|null} */
    const order=decide('wheel',{...station(),delta:e.deltaY,units:e.deltaMode,height:vp.clientHeight});
    if(!order)return;
    e.preventDefault();
    if(order.kind==='scroll')scrollPaper(order.value);
    // The native exponential keeps the existing sonar detents at their exact boundaries.
    else zoomStation(Math.exp(order.value),e.clientX,e.clientY);
  },{passive:false});

  return {
    cancelDrag(){drag=null;},
    resetSonarZoom(){sonarZoomDelta=0;},
  };
}
