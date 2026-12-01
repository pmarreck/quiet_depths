import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {viewHeaderReading,viewHintsReading} from '../src/view-readings.js';
import {createGame} from './elm-sim.mjs';
import {stationHint} from '../src/panel-readings.js';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,header,hints]=await Promise.all([read('src/index.html'),pageSource(),read('elm/ViewHeader.elm'),read('elm/ViewHints.elm')]);
const HEADER=['view-label','view-subtitle','lamp-copy','view-tag','bow-readout','sight-bearings','sight-relative','sight-order','compass','look-heading'],HINTS=['view-hint','view-range'];

test('the view header and the line under the view are drawn only by their Elm views',()=>{
 assert.match(page,/<div id="view-header-root"><\/div>/);
 assert.match(page,/<div id="view-hints-root"><\/div>/);
 for(const id of [...HEADER,...HINTS])assert.doesNotMatch(page,new RegExp(`id="${id}"`),'index.html must not keep a static #'+id);
 for(const id of HEADER)assert.match(header,new RegExp(`id "${id}"`),'the header view renders #'+id);
 for(const id of HINTS)assert.match(hints,new RegExp(`id "${id}"`),'the hints view renders #'+id);
 for(const id of [...HEADER,...HINTS])assert.ok(!app.includes(`$('${id}')`),'app.js must not reach #'+id);
 assert.ok(!app.includes("'.compass span'"));
 assert.match(app,/globalThis\.Elm\.ViewHeader\.init\(\{node:\$\('view-header-root'\)\}\),viewHints=globalThis\.Elm\.ViewHints\.init\(\{node:\$\('view-hints-root'\)\}\);/);
 // The structure the stylesheets select: the header's parts, spans directly in the bow readout and the bottom line.
 assert.match(header,/div \[ class "sight-header" \]\n\s+\[ div \[ class "view-top" \]\n\s+\[ div \[\]\n\s+\[ span \[ class "live-dot" \] \[\]/);
 assert.match(header,/small \[ id "lamp-copy", hidden \(not r\.lampShown\) \]/);
 assert.match(header,/div \[ id "bow-readout", class "bow-readout", classList \[ \( "hidden", not r\.bowShown \) \] \]\n\s+\[ span \[ id "sight-bearings" \]/);
 assert.match(header,/div \[ class "compass", id "compass", classList \[ \( "hidden", not r\.compassShown \) \] \] \(List\.map \(\\m -> span \[\] \[ text m \]\) r\.marks\)/);
 assert.match(hints,/div \[ class "view-bottom" \] \[ span \[ id "view-hint" \] \[ text r\.hint \], span \[ id "view-range" \] \[ text r\.range \] \]/);
});

const context=(view,extra={})=>({view,active:true,optical:['scope','tower','gun','drone'].includes(view),paused:false,zoom:2,look:90,chart:{zoom:3,follow:true},archived:3,instrument:'bearings',...extra});
test('view readings preserve station wording, live tags, bearings and sonar imager hints',()=>{
 const world=createGame('recon',31),env={opticalRange:4500};
 assert.equal(viewHeaderReading(world,context('tower')).subtitle,'BINOCULARS · 2.0× · DRAG TO LOOK AROUND');
 assert.equal(viewHeaderReading(world,context('tower',{active:false})).subtitle,'SURFACE TO GO TOPSIDE');
 for(const [view,extra,tag] of [['scope',{},'LIVE FEED'],['scope',{paused:true},'FROZEN'],['scope',{active:false},'OFFLINE'],['chart',{},'SECTOR 07'],['orbit',{},'HEADING UP']])assert.equal(viewHeaderReading(world,context(view,extra)).tag,tag);
 const scope=viewHeaderReading(world,context('scope'));
 assert.equal(scope.bowShown,true);assert.equal(scope.compassShown,true);assert.deepEqual(scope.marks,['083','086','090','094','098']);assert.equal(scope.look,'090° TRUE');
 const drone=viewHeaderReading(world,context('drone'));assert.deepEqual(drone.marks,['060','075','090','105','120']);assert.equal(drone.bowShown,false);
 for(const [instrument,hint] of [['scribbler','Seafloor strip · newest returns at the top'],['painter','Forward sweep · elevation increases upward']])assert.deepEqual(viewHintsReading(world,env,context('sonar',{instrument})),{hint,range:''});
 assert.equal(viewHintsReading(world,env,context('sonar')).range,'VISIBILITY 4.5 KM');
 assert.equal(viewHintsReading(world,env,context('chart')).range,'ZOOM 3.0×');
 assert.equal(viewHintsReading(world,env,context('drone',{active:false})).range,'');
 assert.ok(app.includes("page.viewHeader.ports.headerReading.send(viewHeaderReading(s,viewContext));"));
 assert.ok(app.includes("page.viewHints.ports.hintsReading.send(viewHintsReading(s,env,viewContext));"));
 assert.ok(app.includes("archived:photoArchive(s).length,instrument:page.instrument}"));
});

// Each station's line under the view names what that station does; the
// photos station once fell through to the drone's NO DRONE SIGNAL.
test('the line under the view is worded for each station',()=>{
 assert.equal(stationHint('photos',false,0),'NO PHOTOGRAPHS ARCHIVED');
 assert.equal(stationHint('photos',false,3),'SELECT A PHOTOGRAPH TO ENLARGE · NEWEST FIRST');
 assert.deepEqual(['scope','drone'].map(v=>[stationHint(v,true,0),stationHint(v,false,0)]),[['DRAG TO ROTATE SCOPE · WHEEL TO ZOOM','NO OPTICAL SIGNAL'],['CAMERA FIXED TO ROV NOSE','NO DRONE SIGNAL']]);
 assert.deepEqual(['sonar','chart','tower','gun'].map(v=>stationHint(v,false,0)),['BOW AT TOP · CONTACT BEARINGS RELATIVE TO HULL','DRAG TO PAN · WHEEL TO ZOOM · CLICK TO PLOT','DRAG TO LOOK AROUND / DOWN · WHEEL FOR BINOCULARS','DRAG TO AIM · HOLD FIRE / J · WATERLINE HITS CAUSE FLOODING']);
 assert.equal(stationHint('orbit',true,0),'','the orbit camera hides the line');
 assert.equal(stationHint('constructor',true,0),'','only a station has a hint');
 const world=createGame('recon',31);
 for(const view of ['photos','scope','drone','sonar','chart','tower','gun','orbit','constructor'])assert.equal(viewHintsReading(world,{opticalRange:4000},context(view,{active:false})).hint,stationHint(view,false,3));
});
