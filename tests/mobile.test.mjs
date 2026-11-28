import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// The phone's helm and drawers drawn by Elm views. The page decides and
// words what they show; scripts/browser-panels-check.mjs works them in a
// browser at a phone's size.
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,flake,vitals,helm]=await Promise.all(['src/index.html','src/app.js','flake.nix','elm/MobileVitals.elm','elm/MobileHelm.elm'].map(read));

test('the phone\'s vital figures are drawn only by their Elm view, the page wording each',()=>{
 assert.match(page,/<div id="mobile-vitals-root"><\/div>/);
 assert.doesNotMatch(page,/id="mobile-vitals"/);
 assert.ok(!app.includes("$('mobile-vitals')")&&flake.includes('elm/MobileVitals.elm'));
 assert.match(vitals,/div \[ id "mobile-vitals", class "mobile-vitals", attribute "aria-label" "Essential vehicle status" \]/);
 assert.match(vitals,/span \[\] \[ text \(f\.label \+\+ " "\), b \[ classList \[ \( "danger", f\.danger \) \] \] \[ text f\.value \] \]/);
 assert.ok(app.includes("{label:'H',value:String(Math.round(s.hull)),danger:s.hull<45},{label:'Bat',value:String(Math.round(s.battery)),danger:s.battery<20},{label:'O₂',value:String(Math.round(s.oxygen)),danger:s.oxygen<20}],sounding:{text:'Keel '+Math.round(below)+'m',danger:below<10}"));
 assert.ok(app.includes("suspicion:s.difficulty.showSuspicion?{text:suspicionLabel(s.alert,s.ships)+' '+Math.round(s.alert)+'%',danger:s.alert>40}:null"));
 assert.ok(app.includes("{label:'ROV',value:Math.round(s.drone.battery)+'%',danger:s.drone.battery<15}"),'the ROV\'s own figures while it is driven');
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
 // The page holds the steps: its listeners are on the document, so the helm's buttons may be Elm's.
 assert.ok(app.includes("document.addEventListener('pointerdown',e=>{const button=e.target.closest?.('[data-key]');if(!button||button.disabled)return;"));
 assert.ok(app.includes("button.setPointerCapture(e.pointerId);held.press('touch:'+e.pointerId,button.dataset.key);"));
 assert.ok(app.includes("all('[data-key]:not(#mobile-fixed-helm [data-key])')"),'the page sets only the steps outside the helm itself');
 assert.ok(app.includes("if(o.kind==='speed'&&pilotEnabled())order('speed',o.detent?throttleDetent(o.value):o.value);"));
 assert.ok(app.includes("else if(o.kind==='rovStop'&&view==='drone'&&pilotEnabled())applyHelmKeys(state,context(),new Set(['rovStop']),0);"));
 assert.ok(app.includes("stepsEnabled:canIssue(s,context())&&pilotEnabled(),held:[...keys],rovStop:rovTouch"));
});
