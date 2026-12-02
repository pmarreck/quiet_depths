import {renderMath} from './render-math-elm.js';

/** @typedef {import('./worker-readings.ts').WorkerReadings['contactDisplay']} Group */
/** @typedef {Group['affiliations'][number]} Observed */
/** @typedef {Observed['estimate']} Estimate */
/** @typedef {Observed['label']} Affiliation */
/** @typedef {{id:string,exact?:boolean}} Contact */
/** @typedef {{contacts:Contact[]}} RawContacts */
/** @typedef {Group['chart']['exact'][number]['contact'] & {exact:true,sweepArea?:undefined,probableSide?:undefined,courseEstimated?:undefined}} ExactContact */
/** @typedef {{labels:Map<string,Affiliation>,exactLabels:Map<string,Affiliation>,observed:Set<string>,exact:Group['chart']['exact'],tracks:Observed[],
 *   geometry:WeakMap<Contact,Observed>|null,exactEstimates:WeakMap<ExactContact,Estimate>}} Cache */

/** @type {{label:string,identified:boolean,age:number,range:number,exact:true}} */
const face = renderMath({operation:'contactChartFace'});
/** @type {WeakMap<object,Cache>} */
const caches = new WeakMap();
/** @param {object} world @param {Group} group */
export function rememberContactDisplay(world, group) {
  caches.set(world, {
    labels: new Map(group.affiliations.map(row => [row.id, row.label])),
    exactLabels: new Map(group.chart.exact.map(row => [row.contact.id, row.affiliation])),
    observed: new Set(group.chart.observed), exact: group.chart.exact, tracks: group.affiliations,
    geometry: null, exactEstimates: new WeakMap(),
  });
}
/** @param {object} world @returns {Cache} */
function cached(world) { const value = caches.get(world); if (!value)
  throw new Error('This patrol has no worker contact readings'); return value; }
/** @param {object} world @param {Contact} contact @returns {Affiliation} */
export function contactAffiliation(world, contact) {
  const value = cached(world), label = (contact.exact ? value.exactLabels : value.labels).get(contact.id);
  if (label === undefined)
    throw new Error('The worker has no affiliation for contact ' + contact.id);
  return label;
}
/** @param {RawContacts} world @param {Contact} contact @returns {Observed} */
function observedGeometry(world, contact) {
  const value = cached(world);
  if (value.geometry === null) {
    const contacts = world.contacts;
    if (contacts.length !== value.tracks.length)
      throw new Error('Contact readings do not match the patrol snapshot');
    const rows = new WeakMap();
    for (const [index, current] of contacts.entries()) {
      const track = value.tracks[index];
      if (current.id !== track.id)
        throw new Error('Contact readings are out of snapshot order');
      rows.set(current, track);
    }
    // Refresh merges the mirror just after validating the packet. Bind the
    // readings to those objects on first use, preserving repeated legacy ids.
    value.geometry = rows;
  }
  const track = value.geometry.get(contact);
  if (track === undefined)
    throw new Error('The worker has no geometry for contact ' + contact.id);
  return track;
}
/** @param {RawContacts} world @param {Contact} contact */
export function sonarContact(world, contact) {
  return observedGeometry(world, contact).sonar;
}
/** @param {RawContacts} world @param {Contact} contact @returns {Estimate} */
export function contactEstimate(world, contact) {
  if (!contact.exact)
    return observedGeometry(world, contact).estimate;
  const estimate = cached(world).exactEstimates.get(contact);
  if (estimate === undefined)
    throw new Error('The worker has no chart estimate for contact ' + contact.id);
  return estimate;
}
/** @template {{id:string,exact?:undefined}} C
 * @param {{difficulty?:{omniscientChart?:boolean},contacts:C[]}} world
 * @returns {(C|ExactContact)[]} */
export function chartContacts(world) {
  if (!world.difficulty?.omniscientChart)
    return world.contacts;
  const value = cached(world), observed = world.contacts.filter(contact => value.observed.has(contact.id));
  const exact = value.exact.map(({ contact, estimate }) => {
    const onChart = {...contact, ...face,
      side: contact.side, depthEstimate: contact.depthEstimate, fix: { ...contact.fix } };
    value.exactEstimates.set(onChart, estimate);
    return onChart;
  });
  return [...observed, ...exact];
}
