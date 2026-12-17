import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chartRelief} from '../src/chart-relief.js';
import {createTilePrefetch} from '../src/chart-tile-prefetch.js';
import {tileKey} from '../src/chart-tile-pixels.js';
import {renderMath} from '../src/render-math-elm.js';

function chartTileTrace(chartRelief) {
  const prior = Object.getOwnPropertyDescriptor(globalThis,'document');
  const trace = [];
  let allocated = 0;
  Object.defineProperty(globalThis,'document',{configurable:true,value:{
    createElement(name) {
      if (name !== 'canvas') throw new Error('Unexpected native element ' + name);
      const canvas = {id: ++allocated, pixels: '', style: {}};
      canvas.getContext = type => {
        if(type !== '2d') throw new Error('Unexpected native context ' + type);
        return {
          createImageData: (width,height) => ({data: new Uint8ClampedArray(width*height*4)}),
          putImageData: image => {canvas.pixels=createHash('sha256').update(image.data).digest('hex');},
        };
      };
      return canvas;
    },
  }});
  try {
    const layer={
      style:{setProperty(name,value){this[name]=value;}},
      children:[], replacements:0,
      replaceChildren(...children){this.children=children;this.replacements++;},
    };
    const cases=[
      [800,470,416,240,.045,1972],
      [800,470,416,240,.045,1972],
      [800,470,460,253,.046,1972],
      [393,658,204.34,332.24,.031,1972],
      [500,340,-192,192,.125,undefined],
      [412,287,-1200,770,.16,55],
      [412,287,-1204,768,.162,55],
      [412,287,-1204,768,2**-2.25,12345678],
      [220,325,17,22,.085,0],
      [220,325,17,22,.085,undefined],
      ...Array.from({length:8},(_,index)=>[220,325,17,22,.085,500+index]),
      [800,470,416,240,.045,1972],
    ];
    for(const [index, args] of cases.entries()){
      const [width,height,cx,cy,scale]=args;
      const previous=layer.children;
      const replacements=layer.replacements;
      chartRelief(layer,...args);
      if(index===1){
        assert.equal(layer.children,previous,'an unchanged viewport keeps its attached canvases');
        assert.equal(layer.replacements,replacements);
      }
      const layout=renderMath({operation:'chartTile',kind:'layout',width,height,cx,cy,scale,logScale:Math.log2(scale)});
      const [,left,top,ratio]=layer.style.transform.match(/^translate\(([^,]+)px, (.+)px\) scale\((.+)\)$/).map(Number);
      const extent=parseFloat(layer.style['--chart-tile-extent'])*ratio;
      assert.equal(layer.children.length,layout.tiles.length);
      assert.ok(Math.abs(extent-layout.extent)<1e-8);
      for(const [index,canvas] of layer.children.entries()){
        const place=layout.tiles[index];
        assert.ok(Math.abs(left+parseFloat(canvas.style.left)*ratio-place.left)<1e-8);
        assert.ok(Math.abs(top+parseFloat(canvas.style.top)*ratio-place.top)<1e-8);
        trace.push([canvas.id,canvas.width,canvas.height,canvas.pixels,[place.left,place.top,layout.extent,layout.extent]]);
      }
    }
    return {draws:trace.length,allocated,hash:createHash('sha256').update(JSON.stringify(trace)).digest('hex')};
  } finally {
    if(prior)Object.defineProperty(globalThis,'document',prior);
    else delete globalThis.document;
  }
}

test('the chart preserves packaged pixels, tile placements and cache eviction',()=>{
  assert.deepEqual(chartTileTrace(chartRelief),{"draws":224,"allocated":172,"hash":"9217c3387250ad10859426de286d5b62340b2a52bf5f63d345251841b42da761"});
});

test('the prefetch keeps one job in flight and ignores completed tiles past the viewport',()=>{
  const jobs=[];
  const worker={postMessage:tile=>jobs.push(tile)};
  const prefetch=createTilePrefetch(worker);
  const job=(column,seed)=>({column,row:2,scale:.125,seed});
  const previous=job(0,1972), skipped=job(1,1972), latest=job(2,1973), next=job(3,1973);
  prefetch.schedule([previous,skipped]);
  assert.deepEqual(jobs,[],'jobs wait while the worker loads CoreMath');
  worker.onmessage({data:null});
  prefetch.schedule([latest,next]);
  assert.deepEqual(jobs,[previous]);
  worker.onmessage({data:new Uint8ClampedArray([11])});
  assert.equal(prefetch.take(tileKey(previous)),undefined);
  assert.deepEqual(jobs,[previous,latest]);
  const pixels=new Uint8ClampedArray([223]);
  worker.onmessage({data:pixels});
  assert.equal(prefetch.take(tileKey(latest)),pixels);
  assert.equal(prefetch.take(tileKey(latest)),undefined);
  assert.deepEqual(jobs,[previous,latest,next]);
});

test('an ultrawide drag keeps visible chart cells and a zoom refines the right map', t => {
  const jobs = [];
  let worker, synchronous = 0, detached = 0;
  const attached = new Set();
  const layer = {
    style: {setProperty(name, value) { this[name] = value; }},
    replaceChildren(...nodes) { attached.clear(); for (const c of nodes) attached.add(c); },
    append(canvas) { attached.add(canvas); },
  };
  function install(name, value) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before);
      else delete globalThis[name];
    });
    Object.defineProperty(globalThis, name, {configurable:true, value});
  }
  install('Worker', class {
    constructor() { worker = this; }
    postMessage(job) { jobs.push(job); }
    terminate() { this.terminated = true; }
  });
  install('ImageData', class { constructor(data) { this.data = data; } });
  install('document', {createElement() {
    const canvas = {style: {}, remove() { detached++; attached.delete(canvas); }};
    canvas.getContext = () => ({
      createImageData(width, height) {
        synchronous++;
        return {data:new Uint8ClampedArray(width * height * 4)};
      },
      putImageData(image) { canvas.source = image.data[0]; },
      drawImage(source) { canvas.preview = source.source; },
    });
    return canvas;
  }});
  const draw = (offset, scale = .125, seed = 7) =>
    chartRelief(layer, 16 * 192, 7 * 192, offset, 0, scale, seed);
  const reply = value => worker.onmessage({data: new Uint8ClampedArray([value])});
  const fill = value => {
    for (let i = 0; i < 200 && jobs.length; i++) {
      jobs.shift();
      reply(value);
    }
    assert.equal(jobs.length, 0, 'the queue drains');
  };
  draw(0);
  assert.equal(attached.size, 112);
  assert.equal(synchronous, 2, 'only two overview tiles for this aligned view');
  worker.onmessage({data:null});
  fill(7);
  draw(0);
  const first = [...attached];
  assert.ok(first.every(c => c.source === 7));
  draw(-192);
  assert.equal(detached, 7, 'only the departing column leaves the DOM');
  assert.equal(first.filter(c => attached.has(c)).length, 105);
  assert.equal(synchronous, 2, 'the prepared border was ready');
  draw(0);
  assert.ok(first.every(c => attached.has(c)), 'the return pan reuses all 112 tiles');
  const oldTransform = layer.style.transform;
  const settled = (scale, seed = 7) => {
    for (let frame = 0; frame < 6; frame++) draw(0, scale, seed);
  };
  fill(7);
  draw(0, .18);
  draw(0, .25);
  assert.notEqual(layer.style.transform, oldTransform);
  assert.equal(jobs.length, 0, 'wheel bursts skip intermediate levels covered by displayed tiles');
  settled(.25);
  assert.ok(first.every(c => attached.has(c)), 'zoom transforms the detailed chart while tiles load');
  fill(25);
  draw(0, .25);
  assert.ok([...attached].every(c => c.source === 25));
  settled(.5);
  const stale = jobs.shift();
  assert.equal(stale.seed, 7);
  draw(0, .5, 8);
  reply(99);
  draw(0, .5, 8);
  assert.ok([...attached].every(c => c.source === undefined), 'previous patrol cannot replace previews');
  fill(8);
  draw(0, .5, 8);
  assert.ok([...attached].every(c => c.source === 8));
  for (let frame = 0; frame < 6; frame++) chartRelief(layer, 192, 192, 0, 0, 1, 8);
  worker.onerror({preventDefault() {}});
  const before = synchronous;
  chartRelief(layer, 192, 192, 0, 0, 1, 8);
  assert.equal(synchronous, before + 1, 'a failed worker cannot strand an unfinished zoom');
  assert.equal(attached.size, 1);
});
