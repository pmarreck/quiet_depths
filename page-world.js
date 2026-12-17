import {namedContract} from './page-shape.js';
import {renderMath} from './render-math-elm.js';

const words = renderMath({operation: 'pageContracts', kind: 'words'});
export const SIDES = words.sides;
export const VESSEL_KINDS = words.kinds;
export const SIGHTINGS = words.sightings;
export const DRONE_MODES = words.droneModes;
export const STATUSES = words.statuses;
export const pageWorldShape = namedContract('patrol');
