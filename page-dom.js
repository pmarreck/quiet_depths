// Look up live elements when needed. Elm can replace them between updates.
const special={
 briefing:()=>HTMLDialogElement,'settings-dialog':()=>HTMLDialogElement,'result-dialog':()=>HTMLDialogElement,'patrol-interrupted':()=>HTMLDialogElement,
 'help-dialog':()=>HTMLDialogElement,'end-mission-dialog':()=>HTMLDialogElement,'photo-dialog':()=>HTMLDialogElement,
 world:()=>HTMLCanvasElement,'scope-overlay':()=>HTMLCanvasElement,tactical:()=>HTMLCanvasElement,
 'hydrophone-trace':()=>HTMLCanvasElement,'mini-sonar':()=>HTMLCanvasElement,
 'patrol-seed':()=>HTMLInputElement,'transfer-input':()=>HTMLInputElement,'speed-presets':()=>HTMLFieldSetElement,
};

/** @typedef {keyof typeof special} Known */
/** @template {string} Id @typedef {Id extends Known ? InstanceType<ReturnType<typeof special[Id]>> : HTMLElement} NodeFor */

/** @template {string} Id @param {Id} id @returns {NodeFor<Id>|null} */
export function maybeElement(id) {
  const element=document.getElementById(id);
  if(element && Object.hasOwn(special,id)) {
    const constructor=special[/** @type {Known} */ (id)]();
    if(!(element instanceof constructor))throw new Error('Incorrect element type: '+id);
  }
  return /** @type {NodeFor<Id>|null} */ (element);
}

/** @template {string} Id @param {Id} id @returns {NodeFor<Id>} */
export function pageElement(id) {
  const element=maybeElement(id);
  if(!element)throw new Error('Missing page element: '+id);
  return element;
}
/**
 * @param {{compactLayout: {matches:boolean}, renderSound():void, suspendInput():void,
 * updateUI():void, closeDrawer():void, openOrder(axis:string|undefined):void}} page
 */
export function bindPageLayout(page) {
  const $=pageElement;
  function responsiveTools(){
    const presets=$('speed-presets'),speedHost=$(page.compactLayout.matches?'speed-sheet-presets':'speed-helm-presets');
    if(presets.parentElement!==speedHost)speedHost.appendChild(presets);
    const host=page.compactLayout.matches?$('station-actions'):$('viewport');
    for(const id of ['scope-tools','scope-alignment','chart-tools','drone-tools','gun-tools','zoom-tools'])if($(id).parentElement!==host)host.appendChild($(id));
  }
  page.renderSound();
  responsiveTools();
  window.addEventListener('resize',()=>{
    page.suspendInput();
    responsiveTools();
    page.updateUI();
  });
  document.querySelectorAll('[data-close-drawer]').forEach(button=>{button.onclick=page.closeDrawer;});
  document.querySelectorAll('[data-order]').forEach(button=>{button.onclick=()=>page.openOrder(button.dataset.order);});
}
