import {readFileSync} from 'node:fs';
// Source ownership checks cover the strict entry and the controllers it delegates to.
import {readFile} from 'node:fs/promises';
export async function pageSource(){
 return (await Promise.all(pageFiles.map(path=>readFile(new URL(path,import.meta.url),'utf8')))).join('\n');
}

export function pageSourceSync(){
 return pageFiles.map(path=>readFileSync(new URL(path,import.meta.url),'utf8')).join('\n');
}

const pageFiles=[
 '../typescript/app.js','../typescript/page-actions.js','../typescript/page-controls.js','../typescript/page-panels.js',
 '../typescript/page-dom.js','../typescript/page-replay.js','../typescript/page-sound.js','../typescript/patrol-worker-boot.js',
];
