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
