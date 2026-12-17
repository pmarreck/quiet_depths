import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Both a full local build and a release of the CI output use this exact stamp.
export async function stamp(output,provenance,source=output){
  const index=join(output,'index.html');
  const html=await readFile(join(source,'index.html'),'utf8');
  const initial='<span id="briefing-build">Build number unavailable</span>';
  if(!html.includes(initial))throw new Error('The briefing is missing its build number field');
  if(provenance.status==='verified'){
    const badge='<span id="briefing-build" title="'+provenance.revision+'">r'+provenance.baseCommitCount+'</span>';
    await writeFile(index,html.replace(initial,badge));
  }
  await writeFile(join(output,'build-provenance.json'),JSON.stringify(provenance)+'\n',{flag:'wx'});
}
