// A repeating 3D noise field for the renderer. Paint the nearest feature
// point's falloff into each voxel. Each point only touches its own radius,
// including across the six faces of the tile.
const size=64, wrap=size-1, voxels=size**3;
let tile;
function billows(cells,random){
  const field=new Float32Array(voxels);
  const span=size/cells, radius=span*1.18;
  for(let z=0;z<cells;z++)for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){
    const cx=(x+random())*span,cy=(y+random())*span,cz=(z+random())*span;
    for(let k=Math.ceil(cz-radius);k<=cz+radius;k++){
      const dz=(k-cz)**2;
      for(let j=Math.ceil(cy-radius);j<=cy+radius;j++){
        const d=dz+(j-cy)**2, row=((k&wrap)*size+(j&wrap))*size;
        for(let i=Math.ceil(cx-radius);i<=cx+radius;i++){
          const index=row+(i&wrap);
          field[index]=Math.max(field[index],1-(d+(i-cx)**2)/(radius*radius));
        }
      }
    }
  }
  return field;
}

function makeTile(){
  let state=51793;
  const random=()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  };
  const bytes=new Uint8Array(2*voxels);
  const large=billows(5,random), medium=billows(11,random), small=billows(23,random);
  for(let i=0;i<voxels;i++){
    // The two scales nest like cauliflower florets. Keep the fine channel
    // separate so distant samples can use the smoother silhouette.
    bytes[2*i]=255*(.65*large[i]**2+.25*medium[i]**2+.10*small[i]**2);
    bytes[2*i+1]=255*(.62*medium[i]**2+.38*small[i]**2);
  }
  return bytes;
}

export function cloudVolume(T){
  tile??=makeTile();
  const volume=new T.Data3DTexture(tile,size,size,size);
  volume.format=T.RGFormat;
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping;
  volume.minFilter=volume.magFilter=T.LinearFilter;
  volume.needsUpdate=true;
  return volume;
}
