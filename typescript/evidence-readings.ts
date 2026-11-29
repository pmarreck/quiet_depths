// The recon panel and the photographs: how each is worded. elm/ReconPanel.elm,
// elm/PhotoGallery.elm and elm/PhotoDialog.elm draw them from these readings.
import {reconStatus} from './recon.ts';
import {deg} from './panel-readings.ts';
import type {Photo} from './photos.ts';

export interface ReconPanelReading {
  shown: boolean; title: string; detail: string; link: string; progress: number; phase: string; loading: boolean; requestEnabled: boolean;
}

// The recon panel, shown with satellite photography allowed: the task's stage and what it
// needs next (placing the square on the chart, choosing one first, the wait for the next
// task), the radio link and the stage's progress in percent.
export function reconPanelReading(s: Parameters<typeof reconStatus>[0] & {difficulty: {satellite?: unknown}}, placing: boolean, areaChosen: boolean, requestEnabled: boolean): ReconPanelReading {
  const rs = reconStatus(s);
  return {shown: !!s.difficulty.satellite, title: rs.title.toUpperCase(),
    detail: rs.detail + (placing ? ' Tap the chart to place the square.' : !areaChosen ? ' Select a search square first.' : '') +
      (rs.cooldownRemaining > 0 && ['complete', 'idle'].includes(rs.phase) ? ' Next task in ' + Math.ceil(rs.cooldownRemaining) + ' s.' : ''),
    link: rs.linkLabel + (rs.phase === 'idle' ? '' : ' · ' + Math.round(rs.progress * 100) + '%'),
    progress: rs.progress * 100, phase: rs.phase, loading: !['idle', 'complete', 'failed'].includes(rs.phase), requestEnabled};
}

// A photograph's details: its camera, when it was taken (and received, for orbital
// reconnaissance), and its bearing and depth, or its coverage.
export function photoMetadata(p: Photo): string {
  const minutes = (t: number) => Math.floor(t / 60) + 'm ' + Math.floor(t % 60) + 's';
  return (p.source === 'scope' ? 'PERISCOPE' : p.source === 'drone' ? 'ROV CAMERA' : 'ORBITAL RECON') + ' · CAPTURE ' + minutes(p.takenAt) +
    (Number.isFinite(p.receivedAt) ? ' · RECEIVED ' + minutes(p.receivedAt as number) : '') +
    (p.source === 'satellite' ? ' · ' + Math.round((p.coverage as number) * 100) + '% COVERAGE' + (p.night ? ' · LIGHTS ONLY' : '') : ' · ' + deg((p.bearing as number) || 0) + '° · ' + Math.round((p.depth as number) || 0) + ' m');
}

export interface PhotoCard {id: string; image: string; caption: string; details: string}
// The gallery, newest first.
export function photoCards(archive: readonly Photo[]): PhotoCard[] {
  return [...archive].reverse().map(p => ({id: String(p.id), image: p.image, caption: String(p.caption ?? ''), details: photoMetadata(p)}));
}
