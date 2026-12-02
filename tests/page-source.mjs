import {readFileSync} from 'node:fs';
// Source ownership checks cover the strict entry and the controllers it delegates to.
import {readFile} from 'node:fs/promises';
export async function pageSource(){
 return (await Promise.all(['../typescript/app.ts','../typescript/page-actions.js','../typescript/page-controls.js','../typescript/page-panels.js'].map(path=>readFile(new URL(path,import.meta.url),'utf8')))).join('\n');
}

export function pageSourceSync(){
 return ['../typescript/app.ts','../typescript/page-actions.js','../typescript/page-controls.js','../typescript/page-panels.js'].map(path=>readFileSync(new URL(path,import.meta.url),'utf8')).join('\n');
}
