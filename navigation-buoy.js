import {floorSurface} from './seafloor.js';
import {gameMath as Math} from './game-math.js';

export function makeBuoy(T,mark,glowTexture) {
  const [x,north]=mark.point;
  const red=mark.kind==='nun', green=mark.kind==='can';
  const flashOffset=(Number(mark.name)||mark.name.charCodeAt(0))*.63;
  const signal=red?0xdd382f:green?0x3f9b65:0xf8ebcc;
  const hull=new T.Group(), ground=new T.Group();
  hull.name=(red?'Nun ':green?'Can ':'Safe-water mark ')+mark.name;
  ground.name='Mooring '+mark.name;
  const paint=color=>new T.MeshStandardMaterial({color,roughness:.77});
  const iron=paint(0x60554a);

  const mount=(parent,geometry,material,height)=>{
    const mesh=new T.Mesh(geometry,material);
    mesh.position.y=height;
    parent.add(mesh);
    return mesh;
  };
  const cylinder=(top,base,height,y,color)=>mount(hull,new T.CylinderGeometry(top,base,height,16),paint(color),y);
  cylinder(.88,.62,.72,-.29,iron.color);
  if(red)cylinder(.06,.84,1.65,.89,signal);
  else if(green)cylinder(.78,.87,1.36,.73,signal);
  else{
    const geometry=new T.SphereGeometry(.95,24,16);
    const marks=geometry.attributes.position, colors=[];
    for(let i=0;i<marks.count;i++){
      const angle=Math.atan2(marks.getZ(i),marks.getX(i));
      const stripe=Math.floor((angle+Math.PI)*4/Math.PI)%2;
      const color=new T.Color(stripe?0xd94936:0xe8e1c9);
      colors.push(color.r,color.g,color.b);
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    mount(hull,geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.75}),.54);
    cylinder(.22,.31,.26,1.6,0xd94936);
    if(mark.bell){
      for(let i=0;i<3;i++){
        const angle=i*Math.PI*2/3;
        const support=cylinder(.035,.035,.69,1.89,0x6f6254);
        support.position.x=Math.cos(angle)*.26;
        support.position.z=Math.sin(angle)*.26;
      }
      cylinder(.18,.28,.30,1.86,0x8d7240);
      cylinder(.32,.32,.08,2.21,0x625748);
    }
  }
  const lanternHeight=mark.bell?2.31:1.8;
  mount(hull,new T.SphereGeometry(.13,8,6),paint(signal),lanternHeight);
  const lamp=new T.Sprite(new T.SpriteMaterial({map:glowTexture,color:signal,transparent:true,
    depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,fog:false}));
  lamp.position.y=lanternHeight;
  hull.add(lamp);

  const bed=floorSurface(x+3.7,north-1.1).height;
  ground.position.set(x+3.7,bed,-north+1.1);
  const anchorPoints=[[.04,0],[.78,.06],[1.06,.25],[.7,.43],[.17,.65],[.15,1.02]];
  const anchor=mount(ground,new T.LatheGeometry(anchorPoints.map(pair=>new T.Vector2(...pair)),16),iron,0);
  anchor.name='Mushroom anchor';
  const rings=new T.InstancedMesh(new T.TorusGeometry(.12,.039,4,8),iron,Math.max(6,Math.ceil(-bed/1.15)));
  rings.name='Anchor chain';
  rings.frustumCulled=false;
  ground.add(rings);
  const ropeGeometry=new T.BufferGeometry();
  const ropePoints=new T.Float32BufferAttribute(new Float32Array(3*8),3);
  ropeGeometry.setAttribute('position',ropePoints);
  const rope=new T.Line(ropeGeometry,new T.LineBasicMaterial({color:0xa58d63}));
  rope.name='Mooring pennant';
  rope.frustumCulled=false;
  ground.add(rope);
  const dummy=new T.Object3D(), lead=new T.Vector3();
  const connector=new T.Vector3(), fixed=new T.Vector3(0,1.0,0);
  const tangent=new T.Vector3(), chainUp=new T.Vector3(0,1,0), point=new T.Vector3();

  function chainAt(t,result) {
    result.lerpVectors(fixed,connector,t);
    result.x+=2.1*t*(1-t);
    result.z-=2.8*t*(1-t);
  }

  function rigMooring() {
    lead.copy(hull.position).sub(ground.position);
    lead.y-=.64;
    connector.copy(lead);
    connector.y=Math.max(2.1,lead.y-4.6);
    connector.x+=(0-lead.x)*.12;
    for(let i=0;i<ropePoints.count;i++){
      const f=i/(ropePoints.count-1);
      point.lerpVectors(connector,lead,f);
      point.x-=.19*Math.sin(f*Math.PI);
      ropePoints.setXYZ(i,point.x,point.y,point.z);
    }
    ropePoints.needsUpdate=true;
    for(let i=0;i<rings.count;i++){
      const t=i/rings.count;
      chainAt(t,dummy.position);
      chainAt((i+1)/rings.count,tangent);
      tangent.sub(dummy.position);
      dummy.scale.set(1.4,Math.max(1,tangent.length()*4.6),1.4);
      dummy.quaternion.setFromUnitVectors(chainUp,tangent.normalize());
      dummy.rotateY(i%2*Math.PI/2);
      dummy.updateMatrix();
      rings.setMatrixAt(i,dummy.matrix);
    }
    rings.instanceMatrix.needsUpdate=true;
  }

  let offset=-1,yaw=0;
  function prepare(camera,time,sea,underwater,points) {
    offset=-1;
    const distance=Math.hypot(camera.x-x,camera.z+north);
    hull.visible=distance<(underwater?330:Math.max(sea.opticalRange,1300));
    ground.visible=underwater&&distance<285;
    if(!hull.visible&&!ground.visible)return;
    const east=x+Math.sin(time*.49+x)*.7-.42*sea.waveScale;
    const side=north+Math.cos(time*.61+north)*.49;
    offset=points.length;
    points.push([east,side],[east,side+1],[east,side-1],[east+1,side],[east-1,side]);
    hull.position.set(east,0,-side);
    yaw=.13*Math.sin(time*.64);
    const lightRange=Math.min(2500,sea.lightRange)*(1-.78*sea.fog);
    lamp.visible=!underwater&&sea.navigationLights&&distance<lightRange&&(time+flashOffset)%5<1.2;
    lamp.scale.setScalar(3.2+distance*.0023);
  }
  function place(heights) {
    if(offset<0)return;
    hull.position.y=heights[offset];
    hull.rotation.set(Math.atan2(heights[offset+1]-heights[offset+2],2),yaw,
      Math.atan2(heights[offset+3]-heights[offset+4],2),'YXZ');
    if(ground.visible)rigMooring();
  }
  return {hull,ground,prepare,place};
}
