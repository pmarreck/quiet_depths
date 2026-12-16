import {surfaceHeights} from './surface-motion.js';
import {navigationLayout} from './navigation-layout.js';
import {makeGreybank,makeLighthouse} from './greybank-model.js';
import {makeBuoy} from './navigation-buoy.js';
import {gameMath as Math} from './game-math.js';

export class NavigationScene {
  constructor(T,scene,glowTexture) {
    this.harbor=makeGreybank(T,navigationLayout.harbor);
    this.lighthouse=makeLighthouse(T,navigationLayout.lighthouse,glowTexture);
    this.buoys=navigationLayout.marks.map(mark=>makeBuoy(T,mark,glowTexture));
    scene.add(this.harbor,this.lighthouse.group);
    for(const marker of this.buoys)scene.add(marker.hull,marker.ground);
  }

  update(camera,time,sea,underwater) {
    const points=[];
    for(const marker of this.buoys)marker.prepare(camera,time,sea,underwater,points);
    if(points.length){
      const heights=surfaceHeights(points,time,sea);
      for(const marker of this.buoys)marker.place(heights);
    }
    const {group,light,lens,beamMaterial}=this.lighthouse;
    const dx=camera.x-group.position.x,dz=camera.z-group.position.z;
    const distance=Math.hypot(dx,dz);
    const rotation=time*Math.PI*2/14;
    light.rotation.y=rotation;
    const inBeam=distance<1?1:(Math.cos(rotation)*dx-Math.sin(rotation)*dz)/distance;
    const range=12600*(1-.91*sea.fog);
    const night=sea.daylight<.42;
    light.visible=night&&!underwater&&distance<range;
    lens.visible=distance<105||inBeam>.986;
    lens.material.opacity=inBeam>.986?Math.max(.12,1-distance/range):.21;
    lens.scale.setScalar(11+distance*.014);
    beamMaterial.uniforms.strength.value=(.042+.045*sea.fog)*(1-sea.daylight);
  }
}
