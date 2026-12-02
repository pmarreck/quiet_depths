import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chartRelief} from '../src/chart-relief.js';

function chartTileTrace(chartRelief) {
  const prior = Object.getOwnPropertyDescriptor(globalThis,'document');
  const trace = [];
  let allocated = 0;
  Object.defineProperty(globalThis,'document',{configurable:true,value:{
    createElement(name) {
      if (name !== 'canvas') throw new Error('Unexpected native element ' + name);
      const canvas = {id: ++allocated, pixels: ''};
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
    const ctx = {drawImage(canvas,...position) {trace.push([canvas.id,canvas.width,canvas.height,canvas.pixels,position]);}};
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
    for(const args of cases)chartRelief(ctx,...args);
    return {draws:trace.length,allocated,hash:createHash('sha256').update(JSON.stringify(trace)).digest('hex')};
  } finally {
    if(prior)Object.defineProperty(globalThis,'document',prior);
    else delete globalThis.document;
  }
}

test('the chart preserves packaged pixels, tile placements and cache eviction',()=>{
  assert.deepEqual(chartTileTrace(chartRelief),{"draws":224,"allocated":172,"hash":"9217c3387250ad10859426de286d5b62340b2a52bf5f63d345251841b42da761"});
});
