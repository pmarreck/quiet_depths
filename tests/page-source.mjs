import {readFileSync} from 'node:fs';
// Source ownership checks cover the browser entry and the controllers it delegates to.
import {readFile} from 'node:fs/promises';
export async function pageSource(){
 return (await Promise.all(pageFiles.map(path=>readFile(new URL(path,import.meta.url),'utf8')))).join('\n');
}

export function pageSourceSync(){
 return pageFiles.map(path=>readFileSync(new URL(path,import.meta.url),'utf8')).join('\n');
}

const pageFiles=[
 '../src/app.js','../src/page-actions.js','../src/page-controls.js','../src/page-panels.js',
 '../src/page-dom.js','../src/page-replay.js','../src/page-sound.js','../src/patrol-worker-boot.js',
];
