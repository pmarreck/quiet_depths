import {floorSurface} from './seafloor.js';

function mesh(parent,T,geometry,paint,x,y,z) {
  const object=new T.Mesh(geometry,paint);
  object.position.set(x,y,z);
  parent.add(object);
  return object;
}

export function makeGreybank(T,harbor) {
  const group=new T.Group();
  group.name='Greybank Naval Base';
  const [berth,north]=harbor;
  const paint=color=>new T.MeshStandardMaterial({color,roughness:.92});
  const concrete=paint(0x7f8177), wood=paint(0x55463c), roof=paint(0x39464b);
  const walls=paint(0x9a8d72), windows=paint(0x33494e), steel=paint(0x746047);
  // Keep the decks and buildings individually addressable. Repeated
  // fittings, including pilings of varying heights, share a draw per paint.
  const fittings=new Map();
  function fitting(x,y,n,w,h,d,material) {
    if(!fittings.has(material))fittings.set(material,[]);
    fittings.get(material).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,-n));
  }
  const box=(x,y,n,w,h,d,material)=>mesh(group,T,new T.BoxGeometry(w,h,d),material,x,y,-n);
  const elevation=(x,n)=>floorSurface(x,n).height;

  function dock(begin,end,n,width) {
    const level=4.4;
    box((begin+end)/2,level-.7,n,end-begin,1.4,width,concrete).name='Pier deck';
    for(let x=begin+8;x<end;x+=14){
      for(const y of [n-width*.35,n+width*.35]){
        const bed=Math.min(level-1,elevation(x,y));
        fitting(x,(level+bed)/2,y,1.8,level-bed,1.8,wood);
      }
      fitting(x,level-.38,n-width*.52,.65,.8,.72,wood);
      fitting(x,level-.38,n+width*.52,.65,.8,.72,wood);
    }
    for(let x=begin+14;x<end;x+=36)fitting(x,level+.48,n-width*.3,.7,.96,.7,steel);
  }
  dock(berth-267,berth+5,north+27,13);
  dock(berth-292,berth-88,north+90,11);
  box(berth-125,4,north+59,11,1.4,65,concrete);

  function shed(x,n,w,d,h) {
    const heights=[elevation(x,n)];
    for(const edge of [-1,1])for(const corner of [-1,1])heights.push(elevation(x+edge*w/2,n+corner*d/2));
    const floor=Math.max(...heights)+.4, foot=Math.min(...heights)-1.8;
    box(x,(floor+foot)/2,n,w+1.6,floor-foot,d+1.6,concrete);
    box(x,floor+h/2,n,w,h,d,walls).name='Warehouse';
    const profile=new T.Shape(), eave=d/2+.6;
    profile.moveTo(-eave,0);profile.lineTo(0,3.6);profile.lineTo(eave,0);profile.closePath();
    const roofGeometry=new T.ExtrudeGeometry(profile,{depth:w+1.2,bevelEnabled:false});
    roofGeometry.translate(0,0,-w/2-.6);
    const ridge=mesh(group,T,roofGeometry,roof,x,floor+h,-n);
    ridge.rotation.y=Math.PI/2;
    for(let at=-w/2+6;at<w/2-5;at+=11)fitting(x+at,floor+h*.62,n-d/2-.1,5,2,.25,windows);
  }
  shed(berth-308,north+34,64,26,10);
  shed(berth-325,north+104,81,36,14);
  shed(berth-363,north-10,44,24,12);
  for(const x of [berth-245,berth-174,berth-96]){
    const crane=24;
    box(x,4.4+crane/2,north+30,2,crane,2,steel);
    box(x,4.4+crane,north+23,3,1.6,31,steel);
    box(x,4.4+crane-6,north+9,.23,12,.23,steel);
  }
  for(const [material,placements] of fittings){
    const batch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),material,placements.length);
    placements.forEach((placement,i)=>batch.setMatrixAt(i,placement));
    group.add(batch);
  }
  group.updateMatrixWorld();
  group.traverse(part=>{part.matrixAutoUpdate=false;});
  return group;
}

export function makeLighthouse(T,[x,north],glowTexture) {
  const group=new T.Group(), light=new T.Group();
  group.name='Greybank Reef Light';
  group.position.set(x,Math.max(2,floorSurface(x,north).height),-north);
  const stone=new T.MeshStandardMaterial({color:0x767c77,roughness:.98});
  const paint=color=>new T.MeshStandardMaterial({color,roughness:.8});
  const white=paint(0xe5dcbd), red=paint(0x8e3f31), iron=paint(0x313b3c);
  const column=(top,bottom,height,material,y,sides=12)=>mesh(group,T,new T.CylinderGeometry(top,bottom,height,sides),material,0,y,0);
  column(21,26,6,stone,-2,9);
  column(15,19,2,stone,1,9);
  column(4,5.1,8,white,6);
  column(3.6,4,6,red,13);
  column(3.1,3.6,6,white,19);
  column(4.2,4.2,.9,iron,22);
  column(2.75,2.75,2.4,paint(0x8ba4a6),23.4,8);
  column(.42,3.4,2.1,iron,25.45,8);
  const utility=mesh(group,T,new T.BoxGeometry(12,5,8),white,-10,4,0);
  mesh(group,T,new T.BoxGeometry(12.7,.6,8.7),red,utility.position.x,6.6,0);
  group.add(light);
  light.position.y=23.6;
  const lens=new T.Sprite(new T.SpriteMaterial({map:glowTexture,color:0xffebbb,fog:false,
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}));
  light.add(lens);
  const beamMaterial=new T.ShaderMaterial({
    uniforms:{strength:{value:0}},
    vertexShader:'varying vec2 vBeam; void main(){vBeam=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      uniform float strength;
      varying vec2 vBeam;
      void main(){
        float core = 1.-smoothstep(0.,1.,abs(vBeam.y*2.-1.));
        float path = (1.-vBeam.x)*(1.-vBeam.x)*smoothstep(0.,.045,vBeam.x);
        gl_FragColor=vec4(1.,.89,.62,strength*core*core*path);
      }`,
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  });
  const beam=new T.BufferGeometry();
  beam.setAttribute('position',new T.Float32BufferAttribute([0,-.8,0,0,.8,0,2100,-128,0,2100,128,0],3));
  beam.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,0,1,1],2));
  beam.setIndex([0,2,1,2,3,1]);
  light.add(new T.Mesh(beam,beamMaterial));
  const across=new T.Mesh(beam,beamMaterial);
  across.rotation.x=Math.PI/2;
  light.add(across);
  return {group,light,lens,beamMaterial};
}
