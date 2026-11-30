// Readings the page sends its Elm views, worked out from the patrol as the page reads it
// (typescript/page-world.ts). Moved out of app.js's updateUI, which still sends them (stage 4 of
// "app.js to strict TypeScript, in stages", docs/plan_context/simulation-to-elm.md).
import type {PageContact, PageWorld} from './page-world.ts';
import {sonarReading} from './contact-readings.ts';
import {matchingBearing} from './signal-lamp.ts';
import {affiliation} from './fleet-action.ts';
import {deg} from './panel-readings.ts';
import {relativeBearing} from './controls.ts';
import {distance} from './mechanics.ts';

// A contact's mark: by kind once identified, a filled diamond for a submarine heard, else a ring.
const mark = (c: PageContact) => c.identified ? (c.kind === 'escort' ? '⌁' : c.kind === 'fishing' ? '△' : '◇') : c.kind === 'sub' ? '◆' : '◌';

// The contact list: each contact's mark, name, what is known of it, range and relative bearing;
// and each torpedo heard, with its course once a second fix gives one.
export function contactsPanelReading(s: PageWorld, selected: string | null, handled: number) {
  const lampContact = matchingBearing(s.convoy?.pin ?? undefined, s, s.time, s.contacts);
  const contacts = s.contacts.map(c => {
    const {range, bearing} = sonarReading(s, c);
    const known = c.fix?.source === 'lamp' ? 'LAMP FIX · ' + Math.round(s.time - c.fix.time) + ' s old'
      : c.id === lampContact ? 'POSSIBLE SUB · LAMP + PASSIVE' : affiliation(c) || (c.kind === 'sub' ? 'SUBMARINE' : 'UNCLASSIFIED');
    return {id: c.id, selected: selected === c.id, icon: mark(c), title: c.label + (c.identified ? ' · ' + c.name : ''),
      detail: known + ' · ' + (range === null ? 'RANGE ?' : (range / 1000).toFixed(1) + ' KM'), bearing: deg(relativeBearing(bearing, s.heading)) + '° R'};
  });
  const tracks = s.torpedoTracks.map(t => ({id: String(t.id),
    text: 'T' + t.id + ' · Torpedo · ' + Math.round(distance(s, t)) + ' m range · ' + t.depth + ' m depth · ' + t.speed + ' kn · ' +
      (t.course === null ? 'Ping again for course' : deg(t.course) + '° true') + (s.time - t.time > 8 ? ' · Last heard' : '')}));
  return {count: String(s.contacts.length).padStart(2, '0'), contacts, tracks, handled};
}
