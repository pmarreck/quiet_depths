import {pageSource} from './page-source.mjs';
import {call,createGame} from './elm-sim.mjs';
import {droneStatus} from '../src/worker-readings.js';
import {readingsOf} from '../src/worker-readings.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Elm draws the phone's helm and drawers. The browser panel check works
// them at a phone's size.
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,flake,vitals,helm,footer,boat,pointer]=await Promise.all(['src/index.html','src/app.js','flake.nix','elm/MobileVitals.elm','elm/MobileHelm.elm','elm/MobileFooter.elm','elm/MobileBoatActions.elm','src/page-pointer.js'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the phone\'s Elm view formats the vital figures and their warning levels',()=>{
 assert.match(page,/<div id="mobile-vitals-root"><\/div>/);
 assert.doesNotMatch(page,/id="mobile-vitals"/);
 assert.ok(!app.includes("$('mobile-vitals')")&&flake.includes('elm/MobileVitals.elm'));
 assert.match(vitals,/div \[ id "mobile-vitals", class "mobile-vitals", attribute "aria-label" "Essential vehicle status" \]/);
 assert.match(vitals,/span \[\] \[ text \(f\.label \+\+ " "\), b \[ classList \[ \( "danger", f\.danger \) \] \] \[ text f\.value \] \]/);
 const s=createGame('recon',31);Object.assign(s,{hull:44.5,battery:19.6,oxygen:19.6,alert:41});s.difficulty.showSuspicion=true;
 const vitalsReading=(rov,below,link)=>call('mobileVitals.describe',{
   rov,below,link,hull:s.hull,battery:s.battery,oxygen:s.oxygen,droneHull:s.drone.hull,droneBattery:s.drone.battery,
   suspicion:s.difficulty.showSuspicion?{label:readingsOf(s).watch.suspicion,score:s.alert}:null,
 });
 const readingVitals=vitalsReading(false,9.6,droneStatus(s).distance);
 assert.deepEqual(readingVitals.figures,[{label:'H',value:'45',danger:true},{label:'Bat',value:'20',danger:true},{label:'O₂',value:'20',danger:true}]);assert.deepEqual(readingVitals.sounding,{text:'Keel 10m',danger:true});
 assert.equal(readingVitals.suspicion.danger,true);assert.match(readingVitals.suspicion.text,/ 41%$/);s.difficulty.showSuspicion=false;assert.equal(vitalsReading(false,20,droneStatus(s).distance).suspicion,null);
 s.drone.battery=14.6;const rov=vitalsReading(true,9.6,100.6);assert.deepEqual(rov.figures,[{label:'ROV',value:'15%',danger:true},{label:'Hull',value:String(Math.round(s.drone.hull)),danger:false},{label:'Link',value:'101/100m',danger:false}]);assert.deepEqual(rov.sounding,{text:'Bottom 10m',danger:true});assert.equal(rov.suspicion,null);
 assert.ok(!/innerHTML=rov\?/.test(app),'no figure is written into the page as markup');
});

test('the phone\'s fixed helm is drawn by its Elm view, its orders checked as commands when they arrive',()=>{
 assert.match(page,/<section id="mobile-fixed-helm-root"><\/section>/);
 assert.doesNotMatch(page,/id="mobile-fixed-helm"|id="mobile-speed"|data-order=|id="rov-stop"/);
 assert.ok(flake.includes('elm/MobileHelm.elm'));
 assert.ok(!/\$\('(mobile-heading|mobile-depth|mobile-speed|rov-stop)/.test(app),'the page no longer writes into the helm');
 assert.match(helm,/section \[ id "mobile-fixed-helm", class "mobile-fixed-helm", attribute "aria-label" "Fixed vehicle helm" \]/);
 assert.match(helm,/button \[ attribute "data-key" key, attribute "aria-label" aria, disabled \(not r\.stepsEnabled\), classList \[ \( "held", r\.stepsEnabled && List\.member key r\.held \) \] \]/);
 for(const [key,label] of [['KeyA','PORT'],['KeyD','STBD'],['Space','RISE'],['KeyC','DIVE']])assert.ok(helm.includes(`stepButton reading "${key}" "${label}"`),key);
 assert.match(helm,/on "input" \(D\.at \[ "target", "valueAsNumber" \] D\.float \|> D\.map Lever\)/);
 assert.match(helm,/on "pointerdown" \(D\.succeed \(Dragging True\)\)/,'a dragged lever snaps to its detents, a keyed one does not');
 // The page holds the steps (src/page-pointer.js, worked in tests/page-pointer.test.mjs): its listeners are
 // on the document, so the helm's buttons may be Elm's.
 assert.ok(pointer.includes("document.addEventListener('pointerdown', e => {\n    const button = keyButton(e.target);\n    if (!button || button.disabled) return;"));
 assert.ok(pointer.includes("button.setPointerCapture(e.pointerId); page.held.press('touch:' + e.pointerId, key);"));
 // Every held control is an Elm view's, which shows it enabled and held from its reading; the page sets none itself.
 assert.ok(!app.includes("all('[data-key]"),'the page no longer sets held controls directly');
 assert.doesNotMatch(page,/data-key=/,'no held control stays in the page');
 assert.ok(app.includes("if(o.kind==='speed'&&page.pilotEnabled())page.order('speed',o.value);"));
 assert.ok(app.includes("else if(o.kind==='rovStop'&&page.view==='drone'&&page.pilotEnabled())applyHelmKeys(page.state,page.context(),new Set(['rovStop']),0);"));
 assert.ok(app.includes("helmReading.send({vehicle:v,rov,rovTouch,engineHint:page.engineHint,enabled:canIssue(s,page.context())&&page.pilotEnabled(),held:[...page.keys]})"));
 const helmValue={heading:359.7,targetHeading:7,depth:12.4,targetDepth:90,speed:2.84,targetSpeed:3};
 const reading=call('mobileHelm.describe',{vehicle:helmValue,rov:false,rovTouch:false,engineHint:'Available',enabled:false,held:['KeyA']});
 assert.deepEqual(reading.heading,{actual:'000°',requested:'REQ 007°'});assert.deepEqual(reading.depth,{actual:'12 m',requested:'REQ 90 m'});assert.match(reading.speed.requested,/^THR .*%$/);assert.equal(reading.stepsEnabled,false);assert.deepEqual(reading.held,['KeyA']);
 const rov=call('mobileHelm.describe',{vehicle:helmValue,rov:true,rovTouch:true,engineHint:'Available',enabled:true,held:[]});assert.equal(rov.speed.requested,'REQ 3.0 kn');assert.equal(rov.slider.vertical,false);assert.equal(rov.rovStop,true);
});

test('the phone\'s drawer tabs, time rate and sub actions are drawn by Elm views, their orders checked when they arrive',()=>{
 assert.match(page,/<div id="mobile-footer-root"><\/div>/);
 assert.match(page,/<div id="mobile-boat-actions-root"><\/div>/);
 assert.doesNotMatch(page,/data-panel=|class="mobile-panels"|id="mobile-(engine|silent|stop|decoy|repair|diesel-mode|time)"/,'no tab or action stays in the page, nor the tab group no stylesheet showed');
 assert.ok(!/\$\('mobile-(engine|silent|stop|decoy|repair|diesel-mode|time)'\)|all\('\[data-panel\]'\)/.test(app),'the page no longer reaches into them');
 for(const name of ['MobileFooter','MobileBoatActions'])assert.ok(flake.includes(`elm/${name}.elm`),name);
 assert.match(footer,/div \[ class "mobile-footer-actions" \]/);
 assert.match(footer,/\[ \( Mission, "MISSION" \), \( Contacts, "CONTACTS" \), \( Boat, "SUB" \) \]/);
 assert.match(footer,/attribute "aria-expanded"\n\s+\(if model\.drawer == Just panel then/);
 assert.match(boat,/div \[ class "mobile-boat-actions" \]/);
 assert.match(boat,/label \[ class "diesel-routing", hidden \(not r\.diesel\) \]/);
 assert.match(footer,/Toggle panel ->\n\s+if model\.drawer == Just panel then\n\s+changeDrawer Nothing model\n\s+else\n\s+changeDrawer \(Just panel\) model/);
 assert.ok(app.includes("const command=ownKey(page.boatOrders,kind)?page.boatOrders[kind]:undefined;if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run(value);"));
 assert.ok(app.includes("decoy:{enabled:()=>page.state.decoys>0,"));
 assert.ok(app.includes("dieselMode:{enabled:()=>page.state.engine==='diesel',run:routeDieselPower}"));
 const enabled={engine:false,silent:true,stop:false,decoy:true,repair:false,diesel:true};
 const {engine,silent,dieselMode}=createGame('recon',31);
 assert.deepEqual(call('mobileBoatActions.describe',{engine,silent,dieselMode,dieselModes:[],enabled}).enabled,enabled);
 assert.ok(app.includes("enabled:{engine:able(page.boatOrders.engine)"));
 assert.ok(app.includes("mobileFooter.ports.mobileDrawerChanged.subscribe(panel=>{"),'the page projects Elm’s selection onto the drawer layout');
 assert.ok(app.includes("function openDrawer(next){mobileFooter.ports.mobileDrawerRequest.send(next);}"));
});

test('the phone\'s watch strip formats and renders its clock and depth limit in Elm',async()=>{
 const strip=await read('elm/WatchStrip.elm');
 assert.match(page,/<div id="watch-strip-root"><\/div>/);
 assert.doesNotMatch(page,/id="(?:watch-(time|elapsed|limit)|honeypot-countdown)"|class="watch-strip"/);
 assert.ok(!/\$\('(?:watch-(time|elapsed|limit)|honeypot-countdown)'\)/.test(app),'the page no longer writes the strip');
 assert.ok(flake.includes('elm/WatchStrip.elm'));
 assert.ok(app.includes("page.watchStrip.ports.watchReading.send({date:env.date,hour:env.hour,patrolSeconds:s.time,depthLimit:limit,\n  reliefSeconds:s.honeypot?.arrival==null?null:s.honeypot.arrival-s.time});"));
 assert.deepEqual([0,13.9999,23.9999,24].map(hour=>call('uiText.clock',hour)),['0000','1359','2359','0000']);
 assert.deepEqual(call('watchStrip.describe',{date:'1972-03-04',hour:13.9999,patrolSeconds:125.9,depthLimit:300}),
  {time:'1972-03-04 1359Z',elapsed:'02:05',limit:'300 m'});
 assert.deepEqual(call('watchStrip.describe',{date:'1972-03-04',hour:0,patrolSeconds:3725,depthLimit:298.75}),
  {time:'1972-03-04 0000Z',elapsed:'62:05',limit:'298.75 m'});
 const watch={date:'1972-03-04',hour:0,patrolSeconds:120,depthLimit:300};
 assert.equal(call('watchStrip.describe',{...watch,reliefSeconds:59.01}).relief,'Relief in 01:00');
 assert.equal(call('watchStrip.describe',{...watch,reliefSeconds:0}).relief,'Relief overhead');
 assert.match(strip,/div \[ class "watch-strip" \]/);
 assert.match(strip,/node "time" \[ id "watch-time", attribute "aria-label" "Ship date and time in UTC" \] \[ text r\.time \]/);
 assert.match(strip,/\[ text "Patrol ", node "time" \[ id "watch-elapsed" \] \[ text r\.elapsed \] \]/);
 assert.match(strip,/\[ text "Depth limit ", b \[ id "watch-limit" \] \[ text r\.limit \] \]/);
 assert.match(strip,/b \[ id "honeypot-countdown" \] \[ text relief \]/);
});
