import {readFileSync} from 'node:fs';
// Source ownership checks cover the entry and the panel updates it delegates.
import {readFile} from 'node:fs/promises';
export async function pageSource(){
 return (await Promise.all(['../src/app.js','../typescript/page-panels.ts'].map(path=>readFile(new URL(path,import.meta.url),'utf8')))).join('\n');
}

export function pageSourceSync(){
 return ['../src/app.js','../typescript/page-panels.ts'].map(path=>readFileSync(new URL(path,import.meta.url),'utf8')).join('\n');
}
