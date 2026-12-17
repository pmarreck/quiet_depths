import {renderMath} from './render-math-elm.js';

/** @typedef {typeof import('./vendor/three.module.js')} Three */
/** @typedef {'merchant' | 'escort' | 'fishing' | 'carrier' | 'launch' | 'tanker' | 'sailboat' | 'motorboat' | 'speedboat'} HullClass */
/** @typedef {{positions: number[], indices: number[], palette: number[], pigments: number[]}} HullMesh */

/** @type {Map<HullClass, HullMesh>} */
const meshes = new Map();

/** @param {Three} T @param {HullClass} kind */
export function surfaceHull(T, kind) {
  let mesh = meshes.get(kind);
  if (!mesh) {
    mesh = renderMath({operation: 'surfaceHull', kind});
    meshes.set(kind, mesh);
  }
  const {positions, indices, palette, pigments} = mesh;
  const geometry = new T.BufferGeometry();
  const colors = palette.map(hex => new T.Color(hex));
  const vertexColors = pigments.flatMap(paint => {
    const {r, g, b} = colors[paint];
    return [r, g, b];
  });
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(vertexColors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
