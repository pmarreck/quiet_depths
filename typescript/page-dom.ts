// Look up live elements when needed: Elm can replace them between updates.
// Only controls with a specialized API need a checked constructor.
const special={
 briefing:()=>HTMLDialogElement,'settings-dialog':()=>HTMLDialogElement,'result-dialog':()=>HTMLDialogElement,'patrol-interrupted':()=>HTMLDialogElement,
 'help-dialog':()=>HTMLDialogElement,'end-mission-dialog':()=>HTMLDialogElement,'photo-dialog':()=>HTMLDialogElement,
 world:()=>HTMLCanvasElement,'scope-overlay':()=>HTMLCanvasElement,tactical:()=>HTMLCanvasElement,
 'hydrophone-trace':()=>HTMLCanvasElement,'mini-sonar':()=>HTMLCanvasElement,
 'patrol-seed':()=>HTMLInputElement,'transfer-input':()=>HTMLInputElement,'speed-presets':()=>HTMLFieldSetElement,
};
type Known=keyof typeof special;
type NodeFor<K extends Known>=InstanceType<ReturnType<typeof special[K]>>;
const known=(id:string):id is Known=>Object.hasOwn(special,id);
export function maybeElement<K extends Known>(id:K):NodeFor<K>|null;
export function maybeElement(id:string):HTMLElement|null;
export function maybeElement(id:string):HTMLElement|null{
 const el=document.getElementById(id);
 if(el&&known(id)){const constructor=special[id]();if(!(el instanceof constructor))throw new Error('Incorrect element type: '+id);}
 return el;
}
export function pageElement<K extends Known>(id:K):NodeFor<K>;
export function pageElement(id:string):HTMLElement;
export function pageElement(id:string):HTMLElement{
 const el=maybeElement(id);if(!el)throw new Error('Missing page element: '+id);return el;
}
