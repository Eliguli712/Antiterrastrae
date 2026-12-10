import {fetchIgneous} from './paleomap-asthenosphere.mjs';
import {ageIndices,rotationMatrix} from './paleomap-precambrian.mjs';

let pending;
export function loadIgneousGeometry(){
 pending??=Promise.all(['whittaker.geojson.gz','johansson.geojson.gz','rotations.json.gz']
  .map(name=>fetchIgneous(name).then(response=>response.json())))
  .then(([primary,volcanic,rotation])=>({
   primary,volcanic,rotation:{...rotation,tracks:new Map(Object.entries(rotation.tracks).map(([plate,rows])=>[
    Number(plate),{values:Float64Array.from(rows.flatMap(row=>row??[NaN,NaN,NaN,NaN])),valid:rows.map(Boolean)},
   ]))},
  })).catch(error=>{pending=null;throw error;});
 return pending;
}

const rad=Math.PI/180;
const radians=([longitude,latitude])=>[longitude*rad,latitude*rad];
const nameKey=name=>name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function igneousMatches(row,feature){
 const key=nameKey(feature.properties.sourceName);
 return (row.geometryAliases??[]).some(label=>key.startsWith(nameKey(label)))||
  (row.id==='afar'&&key.startsWith('yemenfloodbasalt'))||
  (row.id==='north-atlantic'&&key.startsWith('britishtertiary'));
}

export function sourceFootprints(row,data){
 const primary=data.primary.features.filter(feature=>igneousMatches(row,feature));
 const volcanic=data.volcanic.features.filter(feature=>igneousMatches(row,feature));
 if(row.id==='sierra-leone-ceara')return [...primary,...volcanic];
 return primary.length?primary:volcanic;
}

export function geometryBounds(features){
 const longitudes=[];
 let south=90,north=-90;
 for(const shape of features)for(const polygon of shape.geometry.coordinates)
  for(const ring of polygon)for(const [lon,lat] of ring){
   south=Math.min(south,lat);north=Math.max(north,lat);
   longitudes.push(lon);
  }
 if(!longitudes.length)return null;
 longitudes.sort((a,b)=>a-b);
 let end=longitudes.length-1,largest=360+longitudes[0]-longitudes[end];
 for(let i=0;i<longitudes.length-1;i++){
  const gap=longitudes[i+1]-longitudes[i];
  if(gap>largest){largest=gap;end=i;}
 }
 return [longitudes[(end+1)%longitudes.length],south,longitudes[end],north];
}

export function mapBoundsCentre(bounds){
 if(!bounds)return null;
 const [west,south,east,north]=bounds;
 const x=east<west?east+360:east;
 const longitude=(west+x)/2;
 return {longitude:longitude>180?longitude-360:longitude,latitude:(south+north)/2,
  span:Math.max(north-south,x-west)};
}

function rotate([longitude,latitude],m){
 const [lon,lat]=radians([longitude,latitude]);
 const x=Math.cos(lat)*Math.cos(lon),y=Math.cos(lat)*Math.sin(lon),z=Math.sin(lat);
 const a=m[0]*x+m[1]*y+m[2]*z,b=m[3]*x+m[4]*y+m[5]*z,c=m[6]*x+m[7]*y+m[8]*z;
 return [Math.atan2(b,a)/rad,Math.atan2(c,Math.hypot(a,b))/rad];
}

export function createIgneousRotation(age,model){
 if(age===0)return feature=>feature.geometry;
 if(age<0||age>model.agesMa.at(-1))return ()=>null;
 const frame=ageIndices(model.agesMa,age),matrices=new Map();
 return feature=>{
  const {reconstructionPlateId:plate,featureValidTimeMa:[older,younger]}=feature.properties;
  if(age>older||younger!=null&&age<younger)return null;
  if(!matrices.has(plate)){
   const track=model.tracks.get(plate);
   let indices=frame;
   if(frame.t===0)indices={left:frame.left,right:frame.left,t:0};
   if(frame.t===1)indices={left:frame.right,right:frame.right,t:0};
   const valid=track?.valid[indices.left]&&track.valid[indices.right];
   matrices.set(plate,valid?rotationMatrix(track.values,0,indices):null);
  }
  const matrix=matrices.get(plate);
  if(!matrix)return null;
  return {type:'MultiPolygon',coordinates:feature.geometry.coordinates.map(rings=>
   rings.map(ring=>ring.map(point=>rotate(point,matrix))))};
 };
}
