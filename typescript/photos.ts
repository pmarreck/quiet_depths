// Photos holds real scene exposures and recon plates within a storage budget.
import type {PhotoGallery_Photo} from './elm-ports.ts';

export interface Photo {id?: number | string; source: string; takenAt: number; image: string; caption?: unknown; [key: string]: unknown}
type Archive = {photoArchive?: unknown; photoSequence?: number};
export interface LibraryPlan {entries: {index: number; id: number}[]; discarded: number}
export interface PhotoInsertion {
  photo: unknown;
  sequence: number;
  existing: {id: number; length: number}[];
}
export interface InsertionPlan {id: number; next: number; discarded: number}

function photoNumber(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function photoInput(p: Photo): PhotoGallery_Photo {
  return {
    id: String(p.id), image: p.image, caption: String(p.caption ?? ''),
    meta: {
      source: p.source,
      takenAt: p.takenAt,
      receivedAt: typeof p.receivedAt === 'number' && Number.isFinite(p.receivedAt) ? p.receivedAt : null,
      bearing: photoNumber(p.bearing) ?? 0,
      depth: photoNumber(p.depth) ?? 0,
      coverage: photoNumber(p.coverage),
      night: !!p.night,
    },
  };
}

export function photoArchive(s: Archive): Photo[] {
  if (!Array.isArray(s.photoArchive)) s.photoArchive = [];
  return s.photoArchive as Photo[];
}

function savedExposure(photo: Photo, id: number): Photo {
  return JSON.parse(JSON.stringify({...photo, id, caption: String(photo.caption || 'Photograph').slice(0, 200)})) as Photo;
}

export function photoArchiveWriter(readPlan: (input: PhotoInsertion) => Promise<InsertionPlan | null>) {
  let tail: Promise<void> = Promise.resolve();

  function record(s: Archive, photo: unknown): Promise<Photo | null> {
    const captured = structuredClone(photo);
    const write = tail.then(async () => {
      const archive = Array.isArray(s.photoArchive) ? s.photoArchive as Photo[] : [];
      const existing = archive.map(p => ({id: Number(p.id) || 0, length: p.image.length}));
      const plan = await readPlan({photo: captured, sequence: s.photoSequence || 1, existing});
      if (plan === null) return null;

      s.photoArchive = archive;
      s.photoSequence = plan.next;
      const saved = savedExposure(captured as Photo, plan.id);
      archive.splice(0, plan.discarded);
      archive.push(saved);
      return saved;
    });
    tail = write.then(() => undefined, () => undefined);
    return write;
  }

  async function expose(s: Archive, metadata: Record<string, unknown>, capture: () => string | null | undefined) {
    const image = capture();
    return image ? record(s, {...metadata, image}) : null;
  }

  return {record, expose, settled: () => tail};
}

export async function restorePhotoLibrary(raw: unknown, readPlan: (photos: unknown) => Promise<LibraryPlan>): Promise<Photo[]> {
  if (!Array.isArray(raw)) return [];
  const {entries, discarded} = await readPlan(raw);
  return entries.map(({index, id}) => savedExposure(raw[index], id)).slice(discarded);
}
