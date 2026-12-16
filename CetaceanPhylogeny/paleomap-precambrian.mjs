import {geographicShape} from './paleomap-geographic-shapes.mjs';
import {projectPoint} from './paleomap-renderer.mjs';

const dataURL = new URL('./data/paleomap/', import.meta.url);
const degrees = 180 / Math.PI;
export const precambrianSource = {
  older:720, younger:540,
  name:'Merdith et al. (2021) · continental shapes v1.2.3',
  paper:'https://doi.org/10.1016/j.earscirev.2020.103477',
  dataset:'https://doi.org/10.5281/zenodo.13382092',
  license:'https://creativecommons.org/licenses/by/4.0/',
  credit:['Continental crust in a paleomagnetic reference frame', '古地磁参考系下的大陆地壳',
    'Kontinentale Kruste im paläomagnetischen Bezugssystem', 'Ηπειρωτικός φλοιός σε παλαιομαγνητικό σύστημα αναφοράς'],
  note:[
    'Continental shapes use the published Merdith et al. rotation model. Intermediate poses use spherical interpolation of model rotations sampled every 0.5 Ma and at source rotation knots. Open background indicates areas outside the continental polygons. PaleoDEM terrain and water-depth values begin at 540 Ma.',
    '大陆轮廓依据 Merdith 等发表的板块旋转模型。模型每 0.5 Ma 及在原始旋转节点上求值，中间姿态用旋转的球面插值。深色背景表示大陆地壳多边形以外的区域。PaleoDEM 地形与水深数据从 540 Ma 开始。',
    'Kontinentumrisse folgen dem publizierten Rotationsmodell von Merdith et al. Zwischenlagen werden sphärisch aus Modellrotationen im Abstand von 0,5 Ma und an den Originalknoten interpoliert. Der Hintergrund markiert Gebiete außerhalb der Kontinentalpolygone. PaleoDEM-Relief und Wassertiefen beginnen bei 540 Ma.',
    'Τα ηπειρωτικά σχήματα ακολουθούν το δημοσιευμένο μοντέλο περιστροφών των Merdith κ.ά. Οι ενδιάμεσες θέσεις προκύπτουν με σφαιρική παρεμβολή περιστροφών ανά 0,5 Ma και στους κόμβους της πηγής. Το φόντο δείχνει περιοχές εκτός των ηπειρωτικών πολυγώνων. Το ανάγλυφο και τα βάθη PaleoDEM αρχίζουν στα 540 Ma.',
  ],
};

const models = new Map();

async function asset(name, reader) {
  const response = await fetch(new URL(name, dataURL));
  if (!response.ok) throw Error('Merdith continental geometry · HTTP ' + response.status);
  return response[reader]();
}

export function loadPrecambrianModel(kind='continents') {
  if(models.has(kind))return models.get(kind);
  const directory=kind==='cratons'?'deep-cratons/':'deep-continents/';
  const loading=Promise.all([asset(directory+'manifest.json', 'json'), asset(directory+'geometry.bin', 'arrayBuffer')])
    .then(([manifest, binary]) => {
      const floats = new Float32Array(binary);
      const {agesMa, plateIds, rotationOffset, renderVertexCount} = manifest;
      if (agesMa[0] !== precambrianSource.younger || agesMa.at(-1) !== precambrianSource.older ||
          rotationOffset !== 3 * renderVertexCount ||
          floats.length !== rotationOffset + 4 * agesMa.length * plateIds.length)
        throw Error('Merdith continental geometry manifest does not match its binary data');
      const plateOffsets = new Map(plateIds.map((id, index) => [id, rotationOffset + index * 4 * agesMa.length]));
      return {manifest, floats, plateOffsets};
    })
    .catch(error => {
      models.delete(kind);
      throw error;
    });
  models.set(kind,loading);
  return loading;
}

export function ageIndices(ages, age) {
  let left = 0, right = ages.length - 1;
  while (right - left > 1) {
    const middle = (left + right) >> 1;
    if (ages[middle] <= age) left = middle;
    else right = middle;
  }
  return {left, right, t:(age - ages[left]) / (ages[right] - ages[left])};
}

export function rotationMatrix(quaternions, offset, {left,right,t}) {
  const a = quaternions.subarray(offset + left * 4, offset + left * 4 + 4);
  const b = quaternions.subarray(offset + right * 4, offset + right * 4 + 4);
  let cosine = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = cosine < 0 ? -1 : 1;
  cosine = Math.min(1, Math.abs(cosine));
  let from = 1 - t;
  let to = t * sign;
  if (cosine < .9995) {
    const angle = Math.acos(cosine);
    from = Math.sin((1 - t) * angle) / Math.sin(angle);
    to = sign * Math.sin(t * angle) / Math.sin(angle);
  }
  let x = from * a[0] + to * b[0];
  let y = from * a[1] + to * b[1];
  let z = from * a[2] + to * b[2];
  let w = from * a[3] + to * b[3];
  const norm = Math.hypot(x, y, z, w);
  x /= norm; y /= norm; z /= norm; w /= norm;
  return [
    1 - 2 * (y*y + z*z), 2 * (x*y - w*z), 2 * (x*z + w*y),
    2 * (x*y + w*z), 1 - 2 * (x*x + z*z), 2 * (y*z - w*x),
    2 * (x*z - w*y), 2 * (y*z + w*x), 1 - 2 * (x*x + y*y),
  ];
}

function reconstructedRing([offset, count], xyz, matrix) {
  const ring = [];
  for (let i = offset * 3, end = (offset + count) * 3; i < end; i += 3) {
    const x = xyz[i], y = xyz[i+1], z = xyz[i+2];
    const east = x * matrix[0] + y * matrix[1] + z * matrix[2];
    const north = x * matrix[3] + y * matrix[4] + z * matrix[5];
    const up = x * matrix[6] + y * matrix[7] + z * matrix[8];
    ring.push([Math.atan2(north,east) * degrees, Math.atan2(up,Math.hypot(east,north)) * degrees]);
  }
  ring.push(ring[0]);
  return ring;
}

export function reconstructPrecambrianPoint(model,age,plate,[longitude,latitude]) {
  if (!model?.plateOffsets || age<precambrianSource.younger || age>precambrianSource.older || !model.plateOffsets.has(plate)) return null;
  const frame=ageIndices(model.manifest.agesMa,age);
  const matrix=rotationMatrix(model.floats,model.plateOffsets.get(plate),frame);
  const lon=longitude/degrees,lat=latitude/degrees;
  const xyz=Float64Array.of(Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat));
  const [[rotatedLongitude,rotatedLatitude]]=reconstructedRing([0,1],xyz,matrix);
  return {longitude:rotatedLongitude,latitude:rotatedLatitude};
}

export function reconstructPrecambrian(model, age) {
  if (!model || !Number.isFinite(age) || age < precambrianSource.younger || age > precambrianSource.older) return null;
  const {manifest, floats, plateOffsets} = model;
  const frame = ageIndices(manifest.agesMa, age);
  const matrices = new Map();
  const features = [];
  for (const item of manifest.features) {
    if (age < item.younger || age > item.older) continue;
    if (!matrices.has(item.plate)) matrices.set(item.plate, rotationMatrix(floats, plateOffsets.get(item.plate), frame));
    const matrix = matrices.get(item.plate);
    features.push({
      name:item.name, plate:item.plate,
      geometry:{type:'Polygon', coordinates:item.rings.map(ring => reconstructedRing(ring, floats, matrix))},
    });
  }
  return {age, features, shapeCount:features.length, source:precambrianSource};
}

export async function loadPrecambrian(age) {
  if (!Number.isFinite(age) || age < precambrianSource.younger || age > precambrianSource.older) return null;
  return reconstructPrecambrian(await loadPrecambrianModel(), age);
}

const projectionCache = new WeakMap();

function projectContinents(camera,reconstruction) {
  const frameKey = [camera.width,camera.height,camera.longitude,camera.latitude,camera.zoom,camera.projection].join(':');
  let prepared = projectionCache.get(reconstruction);
  if (prepared?.key !== frameKey) {
    const paths = reconstruction.features.map(({geometry}) => geographicShape(geometry, camera).path);
    prepared = {key:frameKey, paths};
    projectionCache.set(reconstruction, prepared);
  }
  return prepared.paths;
}

export function maskPrecambrianLand(ctx,camera,reconstruction) {
  if (!reconstruction) return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  for (const path of projectContinents(camera,reconstruction)) ctx.fill(path, 'evenodd');
  ctx.restore();
}

export function paintPrecambrian(ctx, camera, reconstruction, cratons) {
  if (!reconstruction) return;
  const paths = projectContinents(camera,reconstruction);
  const shape = new Path2D();
  if (camera.projection === 'flat') {
    const top = projectPoint(camera.longitude, 90, camera).y;
    shape.rect(camera.width/2 - camera.flatWidth, top, camera.flatWidth*2, camera.flatHeight*2);
  } else {
    shape.arc(camera.width/2, camera.height/2, camera.radius, 0, Math.PI*2);
  }
  ctx.save();
  ctx.fillStyle = '#122933';
  ctx.fill(shape);
  ctx.clip(shape);
  ctx.lineJoin = 'round';
  ctx.lineWidth = .4;
  for (const path of paths) {
    ctx.fillStyle = cratons?'#565440':'#9b9671';
    ctx.fill(path, 'evenodd');
    ctx.strokeStyle = '#c3be87';
    ctx.stroke(path);
  }
  if(cratons){
    ctx.fillStyle='#bda26c';ctx.strokeStyle='#ecce92';ctx.lineWidth=.7;
    for(const path of projectContinents(camera,cratons)){
      ctx.fill(path,'evenodd');ctx.stroke(path);
    }
  }
  ctx.restore();
}
