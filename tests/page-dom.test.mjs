import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pageElement,maybeElement} from '../src/page-dom.js';

// Expectations come from the page markup, not the helper's declaration.
const controls={briefing:'dialog','settings-dialog':'dialog','result-dialog':'dialog','help-dialog':'dialog','end-mission-dialog':'dialog','photo-dialog':'dialog',
 world:'canvas','scope-overlay':'canvas',tactical:'canvas','hydrophone-trace':'canvas','mini-sonar':'canvas','patrol-seed':'input','transfer-input':'input','speed-presets':'fieldset'};
test('specialized lookups check live elements, optional presence and every required constructor',t=>{
 class Element{};class Dialog extends Element{};class Canvas extends Element{};class Input extends Element{};class Fieldset extends Element{};
 const constructors={dialog:Dialog,canvas:Canvas,input:Input,fieldset:Fieldset},elements=new Map();
 const replacements={HTMLDialogElement:Dialog,HTMLCanvasElement:Canvas,HTMLInputElement:Input,HTMLFieldSetElement:Fieldset,document:{getElementById:id=>elements.get(id)??null}};
 for(const [key,value]of Object.entries(replacements)){
  const prior=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value,configurable:true});
  t.after(()=>prior?Object.defineProperty(globalThis,key,prior):delete globalThis[key]);
 }
 const html=readFileSync(new URL('../src/index.html',import.meta.url),'utf8');
 const seed=readFileSync(new URL('../elm/SeedEntry.elm',import.meta.url),'utf8');
 for(const [id,tag]of Object.entries(controls)){
  if(id==='patrol-seed'){assert.match(seed,/input\s*\[/);assert.ok(seed.includes('id "patrol-seed"'));}
  else assert.match(html,new RegExp('<'+tag+'\\b[^>]*\\bid="'+id+'"'));
  assert.equal(maybeElement(id),null);assert.throws(()=>pageElement(id),/Missing page element/);
  const el=new constructors[tag]();elements.set(id,el);assert.equal(pageElement(id),el);assert.equal(maybeElement(id),el);
  elements.set(id,new Element());assert.throws(()=>pageElement(id),/Incorrect element type/);assert.throws(()=>maybeElement(id),/Incorrect element type/);
  const next=new constructors[tag]();elements.set(id,next);assert.equal(pageElement(id),next,'a replacement is looked up again');
 }
 const plain=new Element();elements.set('ordinary',plain);assert.equal(pageElement('ordinary'),plain);
 assert.equal(maybeElement('absent'),null);assert.throws(()=>pageElement('absent'),/Missing page element/);
});
