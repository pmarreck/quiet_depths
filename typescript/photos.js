import {renderMath} from './render-math-elm.js';

/** @typedef {{id?:number|string,source:string,takenAt:number,image:string,caption?:unknown,[key:string]:unknown}} Photo */
/** @typedef {{photoArchive?:unknown,photoSequence?:number}} Archive */
/** @typedef {{entries:{index:number,id:number}[],discarded:number}} LibraryPlan */
/** @typedef {{photo:unknown,sequence:number,existing:{id:number,length:number}[]}} PhotoInsertion */
/** @typedef {{id:number,next:number,discarded:number}} InsertionPlan */

const photoData = input => renderMath({operation:'photoData', ...input});

/** @param {Photo} photo @returns {import('./elm-ports.ts').PhotoGallery_Photo} */
export function photoInput(photo) {
  return photoData({kind:'gallery', id:String(photo.id), image:photo.image, caption:String(photo.caption ?? ''),
    source:photo.source, takenAt:photo.takenAt, receivedAt:photo.receivedAt,
    bearing:Number(photo.bearing), depth:Number(photo.depth), coverage:Number(photo.coverage), night:!!photo.night});
}

/** @param {Archive} s @returns {Photo[]} */
export function photoArchive(s) {
  if (!Array.isArray(s.photoArchive))
    s.photoArchive = [];
  return s.photoArchive;
}
function savedExposure(photo, id) {
  const caption = photoData({kind:'caption', caption: photo.caption ? String(photo.caption) : null});
  return JSON.parse(JSON.stringify({...photo, id, caption}));
}
/** @param {(input:PhotoInsertion)=>Promise<InsertionPlan|null>} readPlan */
export function photoArchiveWriter(readPlan) {
  let tail = Promise.resolve();
  /** @param {Archive} s @param {unknown} photo @returns {Promise<Photo|null>} */
  function record(s, photo) {
    const captured = structuredClone(photo);
    const write = tail.then(async () => {
      const archive = Array.isArray(s.photoArchive) ? s.photoArchive : [];
      const existing = archive.map(p => ({ id: Number(p.id) || 0, length: p.image.length }));
      const plan = await readPlan({ photo: captured, sequence: s.photoSequence || 1, existing });
      if (plan === null)
        return null;
      const saved = savedExposure(captured, plan.id);
      s.photoArchive = archive;
      s.photoSequence = plan.next;
      archive.splice(0, plan.discarded);
      archive.push(saved);
      return saved;
    });
    tail = write.then(() => undefined, () => undefined);
    return write;
  }
  /** @param {Archive} s @param {Record<string,unknown>} metadata @param {()=>string|null|undefined} capture */
  async function expose(s, metadata, capture) {
    const image = capture();
    return image ? record(s, { ...metadata, image }) : null;
  }
  return { record, expose, settled: () => tail };
}
/** @param {unknown} raw @param {(raw:unknown)=>Promise<LibraryPlan>} readPlan @returns {Promise<Photo[]>} */
export async function restorePhotoLibrary(raw, readPlan) {
  if (!Array.isArray(raw))
    return [];
  const { entries, discarded } = await readPlan(raw);
  return entries.map(({ index, id }) => savedExposure(raw[index], id)).slice(discarded);
}
