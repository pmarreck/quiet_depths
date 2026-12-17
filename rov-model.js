import {renderMath} from './render-math-elm.js';

/** @typedef {typeof import('./vendor/three.module.js')} Three */
/** @typedef {[number, number, number]} Point */
/** @typedef {{name: string, shape: 'box' | 'sphere' | 'duct', paint: string, position: Point, scale: Point}} Part */
/** @typedef {{color: number, metalness?: number, roughness?: number, toneMapped?: boolean}} Surface */
/** @typedef {{box: Point, sphere: Point, duct: [number, number, number, number]}} ShapeArguments */

/** @param {Three} T */
export function makeRov(T) {
  const vehicle = new T.Group();
  vehicle.name = 'Inspection ROV';
  /** @type {{parts: Part[], surfaces: Record<string, Surface>, shapes: ShapeArguments}} */
  const {parts, surfaces, shapes: parameters} = renderMath({operation: 'rovParts'});
  const shapes = {
    box: new T.BoxGeometry(...parameters.box),
    sphere: new T.SphereGeometry(...parameters.sphere),
    duct: new T.TorusGeometry(...parameters.duct),
  };
  const materials = new Map(Object.entries(surfaces).map(([name, options]) => [
    name,
    name === 'lamp'
      ? new T.MeshBasicMaterial(options)
      : new T.MeshStandardMaterial(options),
  ]));
  for (const part of parts) {
    const mesh = new T.Mesh(shapes[part.shape], materials.get(part.paint));
    mesh.name = part.name;
    mesh.position.set(...part.position);
    mesh.scale.set(...part.scale);
    vehicle.add(mesh);
  }
  return vehicle;
}
