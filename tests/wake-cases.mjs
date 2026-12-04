function cases(size, make) {
  return Array.from({length: size}, (_, index) => {
    const time = index * 13.71;
    const boat = {
      x: index % 17 === 0 ? -0 : (index * 711) % 39000 - 19500,
      y: (index * 181) % 39000 - 19500,
      heading: (index * 7.3) % 360,
      depth: (index % 211) / 9 - 0.2,
      pitch: index % 19 === 0 ? -0 : (index % 91) / 137 - 0.34,
      speed: index % 3 === 0 ? -6.7 : 11.2,
      scope: index % 2 === 0,
      scopeTravel: index % 7 === 0 ? 0.87 : null,
      systems: {periscope: index % 11 === 0 ? 0 : 100},
      time,
    };
    const sea = {
      waveScale: index % 13 === 0 ? 0 : 0.05 + (index % 103) / 54,
      waveSpeed: 0.63 + (index % 91) / 137,
      wavePhase: index % 4 === 0 ? null : index * 0.17,
      sampledAt: index % 5 === 0 ? null : time - 0.83,
    };
    return make(boat, sea);
  });
}

export const wakeCases = size => cases(size, (boat, sea) => ({operation: 'wakeCrossing', boat, sea}));
export const waveHeightCases = size => cases(size, ({x, y, time}, sea) => ({operation: 'surfaceGeometry', kind: 'height', x, y, time, sea}));
