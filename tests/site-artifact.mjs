import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {join,relative,resolve} from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {roughWakeCases,wakeCases,waveHeightCases} from './wake-cases.mjs';
import {auditTrigonometry} from './core-math-bindings.mjs';
import {auditPatrolArithmetic} from '../scripts/patrol-arithmetic.mjs';

// Exercise the installed site, including the cache requests made on first install.
const root=process.argv[2];
const read=name=>readFile(join(root,name),'utf8');
const info=JSON.parse(await read('build-provenance.json'));
const html=await read('index.html');
const head=html.slice(0,html.indexOf('</head>'));
const meta=new Map([...head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)"/g)].map(m=>[m[1],m[2]]));
const pages='https://pmarreck.github.io/quiet_depths/';
assert.equal(meta.get('og:url'),pages);
for(const key of ['og:title','og:description','og:image:alt'])assert.ok(meta.get(key),key);
assert.equal(meta.get('twitter:card'),'summary_large_image');
const preview=meta.get('og:image');
assert.equal(meta.get('twitter:image'),preview);
assert.ok(preview.startsWith(pages));
const cover=await readFile(join(root,preview.slice(pages.length)));
assert.equal(meta.get('og:image:type'),'image/jpeg');
assert.equal(cover.readUInt16BE(0),0xffd8,'preview must be a JPEG');
assert.equal(cover.readUInt16BE(cover.length-2),0xffd9,'preview must be complete');
const badges=[...html.matchAll(/<span id="briefing-build"(?: title="([^"]*)")?>([^<]*)<\/span>/g)].map(match=>[match[2],match[1]]);
assert.equal(info.releaseVersion,JSON.parse(await readFile(new URL('../package.json',import.meta.url))).version);
if(info.status==='verified'){
 assert.match(info.commit,/^[a-f0-9]{40}$/);
 assert.match(info.firstParentBase,/^[a-f0-9]{40}$/);
 assert.ok(Number.isSafeInteger(info.baseCommitCount)&&info.baseCommitCount>0);
 const expected='r'+info.baseCommitCount+'-'+info.commit.slice(0,6);
 assert.equal(info.revision,expected);
 assert.deepEqual(badges,[['r'+info.baseCommitCount,expected]],'the short briefing label and full tooltip must identify the same build');
}else{
 assert.ok(['dirty','unavailable'].includes(info.status));
 assert.equal(info.revision,null);
 assert.deepEqual(badges,[['Build number unavailable',undefined]]);
}

const files=(await readdir(root,{recursive:true,withFileTypes:true})).filter(f=>f.isFile())
 .map(f=>relative(root,join(f.parentPath,f.name)));
for(const unbound of ['Math.sin(x)', 'const {atan2: bearing} = Math', 'globalThis.Math["cos"](x)']){
 assert.throws(()=>auditTrigonometry('unlinked.js',unbound),/Math|CoreMath/);
}
const trigOperations=new Set();
for(const file of files.filter(file=>/\.(js|mjs)$/.test(file)&&!file.startsWith('vendor/'))){
 for(const operation of auditTrigonometry(file,await read(file))) trigOperations.add(operation);
}
const mathOrigin=JSON.parse(await read('core-math-provenance.json'));
const mathBytes=await readFile(join(root,'core-math.wasm'));
const mathDigest=createHash('sha256').update(mathBytes).digest('hex');
const mathLock=JSON.parse(await readFile(new URL('../flake.lock',import.meta.url),'utf8'));
const mathInput=mathLock.nodes[mathLock.nodes.root.inputs['core-math-wasm']].locked;
assert.equal(mathOrigin.commit,mathInput.rev,'the game ships the declared library revision');
assert.equal(mathOrigin.simd128,true,'the site uses the default SIMD batch package');
assert.equal(mathOrigin.sha256,mathDigest);
assert.equal(mathOrigin.provider,'core-math-wasm/sha256:'+mathDigest);
const mathModule=new WebAssembly.Module(mathBytes);
assert.deepEqual(WebAssembly.Module.imports(mathModule),[]);
// The batch preset alone still ships scalar arithmetic for every float width.
const arithmeticTypes=['f32','f64','i32','u32','i64','u64'];
const arithmeticNames=['add','sub','mul','div'].flatMap(op=>arithmeticTypes.map(type=>'cm_'+op+'_'+type));
const directExports=WebAssembly.Module.exports(mathModule)
  .filter(entry=>entry.kind==='function' && /^cm_(add|sub|mul|div)_/.test(entry.name))
  .map(entry=>entry.name);
assert.deepEqual(directExports.sort(),arithmeticNames.sort(),'the game needs only native arithmetic formats');
assert.equal(mathOrigin.batchPreset,'3d-essentials');
assert.equal(mathOrigin.directArithmetic,'stacks');
assert.ok(files.includes('licenses/core-math/CORE-MATH.txt'));
assert.match(await read('mission-picker.js'),/import\('\.\/game-math\.js'\)/);
const mathWorker=await read('sim-worker-core-math.js');
auditPatrolArithmetic(mathWorker);
for (const unlinked of ['x + y', 'x * (y - 0.1)', '(x / y) >= 0', 'x < y', 'x === y', 'x | 0', 'Math["floor"]', '$elm$core$Basics$sin(x)']) {
 assert.throws(() => auditPatrolArithmetic(mathWorker+`\nvar $author$project$Sim$GateProbe$run = (x,y) => ${unlinked};`),
  /Raw patrol arithmetic .*Sim\$GateProbe\$run/);
}
auditPatrolArithmetic(mathWorker+'\nvar $author$project$Sim$GateProbe$label = (x,y) => "Heading " + (x + y);');
assert.match(mathWorker,/import\('\.\/game-math\.js'\)\.then\(async \(\{gameMath:Math,mathUncertified,preparePatrolMath,preparePatrolExpressions,sampleOffshoreDepth,sampleChartTriple,sampleHullWaves,sampleWaveHeight,sampleWakeCuts,sampleHullAxes\}/);
assert.match(mathWorker,/\bpatrolMath\.project\(x, y, heading, speed, dt\)/);
assert.match(mathWorker,/\bpatrolMath\.projectContact\(x, y, vx, vy, age\)/);
assert.match(mathWorker,/F4\(patrolMath\.distance\)/);
assert.match(mathWorker,/F6\(patrolMath\.separation\)/);
assert.match(mathWorker,/patrolMath\.checkedRatio\(numerator, denominator\)/);
assert.match(mathWorker,/patrolMath\.compareNumbers\(x, y\)/);
assert.match(mathWorker,/patrolMath\.equalNumbers\(x, y\)/);
assert.match(mathWorker,/patrolMath\.sailLoad\(wind, speed, heading\)/);
assert.match(mathWorker,/\bpatrolMath\.diveTravel\(vertical, depth, throughWater, pitch, buoyancy, dt\)/);
assert.match(mathWorker,/\bpatrolMath\.propellerSample\(speed, depth, fraction, radius\)/);
for(const consumer of [mathWorker,await read('render-math-elm.js')]){
 assert.match(consumer,/sampleHullWaves\(geometry\.b, _Json_unwrap, x, y, angle, phase, speed, scale\)/);
 assert.match(consumer,/sampleWaveHeight\(geometry\.b, _Json_unwrap, x, y, phase, scale\)/);
 assert.match(consumer,/sampleWakeCuts\(geometry\.b, _Json_unwrap, triple\(origin\), triple\(angles\)/);
 assert.match(consumer,/sampleHullAxes\(heading, pitch, roll\)/);
}
assert.ok(files.includes('core-math/batch.mjs'));
assert.ok(!files.includes('sim-worker.js'),'the development-only native worker is outside the site artifact');
assert.ok(mathWorker.includes(mathOrigin.provider));

// Frozen scalar-renderer output for both recorder widths, covering the old
// chart, two shelf boundaries, offshore water, the mainland, an island and
// bottom outside the beam. Each line includes the ordinary wreck overlay.
const previousFetch=globalThis.fetch;
try {
 globalThis.fetch=(url,...options)=>url?.protocol==='file:'
  ?readFile(url).then(bytes=>new Response(bytes)):previousFetch(url,...options);
 const fromSite=name=>import(pathToFileURL(resolve(root,name)));
 const [{sampleLine},{wreckPlates},{chartContext,chartDepth,chartGrid,chartPixel,fillChartPixels,floorSample,renderMath},{exactJson},{gameMath,sinCos,sampleHullAxes}]=await Promise.all([
  fromSite('sonar-imager.js'),fromSite('wreck-plates.js'),fromSite('render-math-elm.js'),
  fromSite('exact-json.js'),fromSite('game-math.js'),
 ]);
 for(const operation of trigOperations){
  assert.equal(typeof gameMath[operation],'function',operation+' is callable');
  assert.notEqual(gameMath[operation],globalThis.Math[operation],operation+' uses a library kernel');
 }
 for(const angle of [-0,0,Number.MIN_VALUE,-Math.PI,Math.PI/2,Math.PI,2*Math.PI,0.43,-1.37,8.14]){
  assert.deepEqual(sinCos(angle),[gameMath.sin(angle),gameMath.cos(angle)],'paired float trig agrees with its scalar kernels');
 }
 for(const heading of [-360,-0,0,90,270,360,1e308]){
  for(const [pitch,roll] of [[-0,0],[0.2,-0.7],[-0.6,0.15]]){
   const angle=heading*gameMath.PI/180;
   assert.deepEqual(sampleHullAxes(heading,pitch,roll),[angle,pitch,roll].flatMap(a=>[gameMath.sin(a),gameMath.cos(a)]));
  }
 }

 const {tileSize}=renderMath({operation:'chartTile',kind:'constants'});
 for(const [seed,column,row,scale] of [[0,0,0,0.5],[1972,-2,-2,0.0625],[55,2,-2,0.0625]]){
  const chart=chartContext(seed!==0,seed), depthGrid=chartGrid(chart,column,row,scale);
  const spacing=6, stride=tileSize/spacing+1;
  for(let y=0;y<stride;y++)for(let x=0;x<stride;x++){
   const east=(column*tileSize+x*spacing)/scale, north=-(row*tileSize+y*spacing)/scale;
   assert.equal(depthGrid[y*stride+x],chartDepth(chart,east,north),'batched chart depth');
  }
  const grid=new Float32Array(depthGrid);
  const bytes=new Uint8ClampedArray(tileSize*tileSize*4);
  fillChartPixels(grid,bytes);
  const pixels=new DataView(bytes.buffer), get=index=>grid[index];
  for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
   const index=y*tileSize+x;
   assert.equal(pixels.getInt32(index*4,true),chartPixel(get,x,y),'batched chart tile pixel');
  }
 }

 // A changing set of visible marks must reuse the same Worth program,
 // including when the final call leaves old values in unused lanes.
 assert.match(await read('render-math-elm.js'),/createSurfaceSampler\(registerFrame,/);
 const {surfaceHeight,surfaceHeights}=await fromSite('surface-motion.js');
 const trail=[{x:700,y:420,heading:31,time:1,width:2.8,strength:.72}];
 for(const sea of [{waveScale:0,waveSpeed:1},{waveScale:1.4,waveSpeed:.8},
   {waveScale:3.7,waveSpeed:1.3,wavePhase:-.65,sampledAt:1.75,wake:trail}]){
  for(const size of [35,1,0,5,13,2,20,4]){
   const points=Array.from({length:size},(_,i)=>[700+2*(i%7)-6,420+2*Math.floor(i/7)-4]);
   if(size>1)points[1]=[-0,0];
   const expected=points.map(([x,y])=>surfaceHeight(x,y,2.25,sea));
   assert.deepEqual(surfaceHeights(points,2.25,sea),expected);
   assert.deepEqual(renderMath({operation:'surfaceGeometry',kind:'heights',points,time:2.25,sea}),expected);
  }
 }

 // Preserve the scalar hull poses across both phase sources, the five-wave
 // SIMD tail, the neighboring depths at the cutoff, and a passing wave group.
 const hullDigest=createHash('sha256');
 function recordHull(boat,sea,time){
  hullDigest.update(exactJson(renderMath({operation:'surfaceGeometry',kind:'motion',boat,sea,time})));
 }
 for(let i=0;i<384;i++){
  const boat={x:(i*711)%39000-19500,y:(i*181)%39000-19500,heading:(i*7.3)%360,depth:(i%211)/14.25,pitch:(i%91)/137-0.34};
  const sea={waveScale:0.05+(i%103)/54,waveSpeed:0.63+(i%91)/137,wavePhase:i%4===0?null:i*0.17,sampledAt:i*0.21-0.83};
  recordHull(boat,sea,i*0.21);
 }
 for(const depth of [-0,0,14.999999999999998,15,15.000000000000002]){
  const boat={x:-4300,y:8013,heading:360,depth,pitch:-0};
  const sea={waveScale:0.875,waveSpeed:1.127,wavePhase:7989813.57};
  recordHull(boat,sea,42000000);
 }
 assert.equal(hullDigest.digest('hex'),'0965d664a7f4f6a9132f5f67a9d93ebbd262390ea350375dd9412ca19d89ce6d');

 // The installed frame retains the scalar renderer's crossings, including
 // missing crossings, flat water, reverse travel, and both scope profiles.
 const wakes=wakeCases(384).map(renderMath);
 assert.equal(wakes.filter(point=>point!==null).length,295);
 assert.equal(createHash('sha256').update(exactJson(wakes)).digest('hex'),
  '76a0e9dc5ab424347b500e83ec05b6be6405bf6ca6d31e9268aadccd02b0bd9e');
 const roughWakes=roughWakeCases().map(renderMath);
 assert.equal(roughWakes.filter(point=>point!==null).length,87);
 assert.equal(createHash('sha256').update(exactJson(roughWakes)).digest('hex'),
  '84e66d0ffcd0b4850244969aa246ec475fa7e46512054ddc8e263a70cd98273b');
 const heights=waveHeightCases(384).map(renderMath);
 assert.equal(createHash('sha256').update(exactJson(heights)).digest('hex'),
  '4cb9b4cf6f025a864ea59b13ab01f91c3638a0742e02dd516207539729c9c67c');

 // Same single-depth and triangle outputs as the pre-batching renderer.
 const depthPositions=[[-7500,3100],[-4500,-4500],[-4480,-4452],[0,0],[4499.99,5599.99],[4500,5600],
  [4510,5600],[4600,5621],[-12183,912],[0,15800],[10120,8400],[5132,6001]];
 const terrainDigest=createHash('sha256');
 for(const seed of [null,0,1,144,51972]){
  const chart=chartContext(seed!==null,seed??0);
  for(const [x,north] of depthPositions){
   terrainDigest.update(exactJson([chartDepth(chart,x,north),floorSample(chart,x,north)]));
  }
 }
 assert.equal(terrainDigest.digest('hex'),'c59140d7ae3cf4903889d647bfa49e0e57a5eca076db293d3e78b41f110915c0');

 const positions=[
  [0,0,85,0], [4499,5599,120,32,1], [-4499,-4499,125,44,1], [11000,-1000,65,270,1],
  [0,15800,8,62,1], [-12183,912,18,38,1], [0,0,240,183,1],
 ];
 const expected={
  survey:'18f7fa5ccae19825513b16fcb2364b1be55bb435583e7618301622669091e4bb',
  detail:'1a89a1ffbbdf19066dee95a4d3f39f4cd8a6e558058db806bb92f7b0d396dd43',
 };
 for(const [profile,reference] of Object.entries(expected)){
  const digest=createHash('sha256');
  for(const [x,y,depth,heading,chartSeed] of positions){
   const world={x,y,depth,heading,time:0,environment:{chartSeed},patrol:{seed:1},ships:[
    {x:x+18,y:y-4,depth:0,sinkDepth:depth+27,hull:0,settled:true,kind:'merchant',heading:45},
   ]};
   digest.update(sampleLine(world,'scribbler',profile,7,wreckPlates));
  }
  assert.equal(digest.digest('hex'),reference,profile+' scribbler pixels match the scalar chart');
 }
}finally{
 globalThis.fetch=previousFetch;
}

const scope='https://example.invalid/game/';
const handlers=new Map();
const retiredCache='quiet-depths:'+scope+':previous';
const foreignCache='quiet-depths:https://example.invalid/other/:previous';
const activationEffects=[], matches=[], network=[];
const cachedResponse={}, fetchedResponse={};
let cacheName, cached=cachedResponse;
let requested,finishCache,activated=false,failInstall=false;
vm.runInNewContext(await read('service-worker.js'),{
 self:{registration:{scope},skipWaiting:async()=>{activated=true;},
  clients:{claim:async()=>{activationEffects.push('claim');}},addEventListener:(event,handler)=>handlers.set(event,handler)},
 URL,Request,fetch:async request=>{network.push(request);return fetchedResponse;},
 caches:{
  open:async name=>{
   cacheName??=name;
   assert.equal(name,cacheName,'one revision owns every cache operation');
   return {
    addAll:requests=>{
     requested=Array.from(requests);
     if(failInstall)throw Error('incomplete download');
     return new Promise(resolve=>{finishCache=resolve;});
    },
    match:async url=>{matches.push(url);return cached;},
   };
  },
  keys:async()=>[cacheName,retiredCache,foreignCache],
  delete:async name=>{activationEffects.push(name);return true;},
 }
});
let install;
handlers.get('install')({waitUntil:result=>{install=result;}});
await new Promise(resolve=>setImmediate(resolve));
assert.equal(activated,false);
finishCache();
await install;
assert.equal(activated,true,'a fully cached update can activate with an old tab open');
activated=false;failInstall=true;
handlers.get('install')({waitUntil:result=>{install=result;}});
await assert.rejects(install,/incomplete download/);
assert.equal(activated,false,'an incomplete update must leave the previous worker in control');
// The browser fetches the worker itself independently of the asset cache.
assert.deepEqual(requested.map(r=>r.url).sort(),[scope,...files.filter(f=>f!=='service-worker.js').map(f=>new URL(f,scope).href)].sort());
for(const request of requested){
 const file=decodeURIComponent(request.url.slice(scope.length))||'index.html';
 const bytes=await readFile(join(root,file));
 assert.equal(request.integrity,'sha256-'+createHash('sha256').update(bytes).digest('base64'),file);
}
let activation;
handlers.get('activate')({waitUntil:result=>{activation=result;}});
await activation;
assert.deepEqual(activationEffects,[retiredCache,'claim'],'claim clients after removing only older caches in this scope');

function fetchThroughWorker(request) {
 let response;
 handlers.get('fetch')({request,respondWith:result=>{response=result;}});
 return response;
}
const appUrl=scope+'app.js';
const versioned=new Request(appUrl+'?revision=new');
assert.equal(await fetchThroughWorker(versioned),cachedResponse);
assert.deepEqual(matches,[appUrl],'query strings do not change the installed asset key');
assert.deepEqual(network,[],'a cached asset needs no network');
cached=undefined;
assert.equal(await fetchThroughWorker(versioned),fetchedResponse);
assert.deepEqual(network,[versioned],'a cache miss forwards the original request');
assert.equal(fetchThroughWorker(new Request(scope+'missing.js')),undefined);
assert.equal(fetchThroughWorker(new Request('https://example.invalid/other/app.js')),undefined);
assert.equal(fetchThroughWorker(new Request(appUrl,{method:'POST'})),undefined);
assert.deepEqual(matches,[appUrl,appUrl],'only eligible installed assets read the cache');

for(const name of ['mission-picker.js','app.js','page-catalog.js','mission-catalog.js','render-math-elm.js','wreck-plates.js','manifest.webmanifest','LICENSE'])assert.ok(files.includes(name),name);
for(const name of ['page-catalog.js','mission-catalog.js'])assert.match(await read(name),/^\/\/ Generated from elm/i);
const browserSource = new URL('../src/', import.meta.url);
for (const entry of await readdir(browserSource)) {
 if (!entry.endsWith('.js')) continue;
 assert.ok(files.includes(entry), 'Pages must serve browser module ' + entry);
 if(entry==='game-math.js'){
  const runtime=await read(entry);
  assert.ok(runtime.includes(mathOrigin.provider));
  assert.match(runtime,/await crypto\.subtle\.digest\('SHA-256',bytes\)/);
  continue;
 }
 if(entry==='render-math-elm.js'){
  const renderer=await read(entry);
  assert.match(renderer,/^import \{gameMath as Math\}/);
  assert.match(renderer,/\$Sim\$Math\$exp = Math\.exp;/);
  continue;
 }
 assert.equal(await read(entry), await readFile(new URL(entry, browserSource), 'utf8'), entry + ' ships unchanged');
}
assert.ok(files.every(file => !/\.[cm]?tsx?$/i.test(file)), 'the site contains only browser-ready assets');
for(const file of files.filter(file=>!file.includes('/')&&file.endsWith('.js'))){
 assert.doesNotMatch(await read(file),/\bfrom\s*['"][^'"]*\.ts['"]/,'Pages must serve browser JavaScript for '+file);
}

const about=execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/serve.mjs',import.meta.url)),root,'--about'],{
 encoding:'utf8',env:{...process.env,PF:'unrelated-platform'}
}).trim();
const os={linux:'linux',darwin:'macos',win32:'mswin'}[process.platform],arch={x64:'amd64',arm64:'arm64'}[process.arch];
assert.equal(about,`Quiet Depths ${info.releaseVersion} | ${info.revision??'Build revision unavailable'} | Browser submarine game preview | PF=${os}-${arch}`);
