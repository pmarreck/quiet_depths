function geometryFor(T, part) {
  switch (part.kind) {
    case 'box':
      return new T.BoxGeometry(...part.size);
    case 'column':
      return new T.CylinderGeometry(...part.size);
    case 'sphere':
      return new T.SphereGeometry(...part.size);
    case 'plate': {
      const shape = new T.Shape(part.outline.map(point => new T.Vector2(...point)));
      return new T.ExtrudeGeometry(shape, {depth: part.thickness, bevelEnabled: false}).rotateX(-Math.PI / 2);
    }
    default:
      throw new Error('Unknown mesh geometry ' + part.kind);
  }
}

export function addModelParts(T, group, parts, paint = color => new T.MeshStandardMaterial({color, roughness: .8, metalness: .12})) {
  const materials = new Map();
  return parts.map(part => {
    if (!materials.has(part.color)) materials.set(part.color, paint(part.color));
    const mesh = new T.Mesh(geometryFor(T, part.geometry), materials.get(part.color));
    mesh.name = part.name;
    mesh.position.set(...part.position);
    if (part.rotation) mesh.rotation.set(...part.rotation);
    if (part.scale) mesh.scale.set(...part.scale);
    group.add(mesh);
    return mesh;
  });
}
