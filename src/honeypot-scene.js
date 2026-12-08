
export function reliefAircraft(operation) {
  return (operation?.wings??[]).map(({id,position,heading,fighter})=>({
    id,position:[position.x,position.altitude,-position.y],yaw:-heading*Math.PI/180,
    roll:0,onFire:false,fighter,friendly:true,
  }));
}

export class ReliefOrdnance {
  constructor(THREE,scene) {
    this.THREE=THREE;
    this.scene=scene;
    this.flight=[];
  }

  newProjectile() {
    const T=this.THREE;
    const root=new T.Group();
    const body=new T.Mesh(new T.CapsuleGeometry(.8,4,3,8),new T.MeshStandardMaterial({color:0xd2cabc,roughness:.65}));
    body.rotateX(Math.PI/2);
    const trail=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-90)]),
      new T.LineBasicMaterial({color:0xffe8c4,transparent:true,opacity:.88,depthWrite:false}));
    root.add(body,trail);
    root.visible=false;
    this.scene.add(root);
    return {root,trail};
  }

  update(shots,time) {
    let index=0;
    for(const shot of shots??[]) {
      const {origin,aim,launched,impact,fighter}=shot;
      if(time<launched||time>=impact)continue;
      const {root,trail}=this.flight[index]??(this.flight[index]=this.newProjectile());
      index++;
      const fraction=Math.min(1,(time-launched)/(impact-launched));
      const mix=(a,b,t)=>a+(b-a)*t;
      root.visible=true;
      root.position.set(mix(origin.x,aim.x,fraction),
        mix(origin.altitude,aim.altitude,fighter?fraction:fraction*fraction),
        -mix(origin.y,aim.y,fraction));
      root.lookAt(aim.x,aim.altitude,-aim.y);
      trail.visible=fighter;
    }
    for(let i=index;i<this.flight.length;i++) this.flight[i].root.visible=false;
  }
}
