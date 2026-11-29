import {arrays, decodedBytes, setPersistence} from './native-store-r15.js?v=2';

const catalogue = new URL('./assets/ct-atlas-r26/native-cavity-volume-r27.json', import.meta.url);

async function loadVolume(persistent) {
  setPersistence(persistent);
  const response = await fetch(catalogue);
  if (!response.ok) throw Error('Native cavity atlas catalogue HTTP '+response.status);
  const record = await response.json();
  if (record.schema !== 'native-cavity-volume-r27' || record.file !== 'native-cavity-volume-r27.bin.gz') {
    throw Error('Unexpected native cavity atlas catalogue');
  }
  const bytes = await decodedBytes({...record, url:new URL(record.file,catalogue).href});
  const {header, out} = arrays(bytes);
  const {row, span, measures, volume_lut:volumePalette, depth_lut:depthPalette} = out;
  const {voxels, runs, components, shape_zyx, pitch_mm, registered_origin_xyz_mm} = header;
  const [zCount,height,width] = shape_zyx;
  if (header.schema !== record.schema ||
      [voxels,runs,components].some(value=>!Number.isInteger(value)||value<1) ||
      voxels!==record.voxels || voxels>4_000_000 ||
      runs!==record.runs || components!==record.components ||
      shape_zyx.some((value,i)=>value!==record.shape_zyx[i]) ||
      registered_origin_xyz_mm.some((value,i)=>value!==record.registered_origin_xyz_mm[i]) ||
      pitch_mm!==record.pitch_mm ||
      row.length!==runs || span.length!==runs || measures.length!==runs*3 ||
      volumePalette.length!==1024 || depthPalette.length!==1024) {
    throw Error('Incomplete native cavity atlas');
  }
  const position = new Uint16Array(voxels*3);
  const metrics = new Uint8Array(voxels*3);
  let offset = 0;
  for (let i=0; i<runs; i++) {
    const rowIndex = row[i], z = Math.floor(rowIndex/height), y = rowIndex%height;
    const x0 = span[i]&65535, length = span[i]>>>16, xEnd = x0+length;
    const source = 3*i;
    if (!length || xEnd>width || z>=zCount || offset+3*length>position.length ||
        measures[source+1]>3) throw Error('Invalid cavity atlas voxel run');
    const volume=measures[source], shape=measures[source+1], depth=measures[source+2];
    for (let x=x0; x<xEnd; x++, offset+=3) {
      position[offset]=x; position[offset+1]=y; position[offset+2]=z;
      metrics[offset]=volume; metrics[offset+1]=shape; metrics[offset+2]=depth;
    }
  }
  if (offset!==position.length) throw Error('Native cavity atlas voxel count mismatch');
  const palette = new Uint8Array(2048);
  palette.set(volumePalette);
  palette.set(depthPalette,1024);
  self.postMessage({position, metrics, palette, record},[
    position.buffer, metrics.buffer, palette.buffer,
  ]);
}
self.onmessage = ({data}) => loadVolume(data.persistent).catch(error=>{
  self.postMessage({error:String(error.message||error)});
});
