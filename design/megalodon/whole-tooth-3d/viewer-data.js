import { readVerifiedAsset } from './asset-cache.js';
import { SURFACE_BASE } from './surface-bundles.js';
import { stressAssetURL, validateStressCuts, validateStressManifest } from './stress-voxels.js';
import { validateSurfaceStress } from './surface-stress.js';

const viewerRoot = new URL('./', import.meta.url);
const layerManifests=['data/mask-manifest.json','data/gallery-surface.json','data/stress-voxels/manifest.json',
  'data/stress-voxels/cuts.json','data/stress-voxels/surface.json','data/torch-preview/manifest.json'];
const requiredMetadata=[...layerManifests,'assets/palette.json','data/geometry-overview.json','data/gallery-paths.json',
  'data/torch-full/overview.json','data/torch-preview/overview.json','data/torch-preview/support.json',
  'data/torch-preview/load.json','data/torch-preview/cavity.json','data/stress-sections.json'];

export async function readViewerCatalogue() {
  const response=await fetch(new URL('data/viewer-catalogue.json',viewerRoot),{cache:'no-cache'});
  if (response.status===404) return null;
  if (!response.ok) throw new Error(`Viewer catalogue: HTTP ${response.status}`);
  const catalogue=await response.json();
  if (catalogue.schema!==1 || !catalogue.assets || requiredMetadata.some(path=>!catalogue.assets[path])) {
    throw new Error('The viewer asset catalogue is incomplete.');
  }
  return catalogue.assets;
}

export async function readViewerJSON(path,catalogue,optional=false) {
  const url=new URL(path,viewerRoot);
  const record=catalogue?.[path];
  if (record) {
    const bytes=await readVerifiedAsset(url.href,record);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  const response=await fetch(url,{cache:'no-cache'});
  if (optional&&response.status===404) return null;
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

export function preloadInventory({surface,voxelStress,cutStress,mappedStress,manifest,boundaries},catalogue={}) {
  const metadata=Object.entries(catalogue).map(([path,record])=>({...record,url:new URL(path,viewerRoot).href}));
  const original=surface.chunks.map(chunk=>({...chunk,url:new URL(chunk.url,SURFACE_BASE).href}));
  const remapped=mappedStress?.chunks.map(chunk=>({...chunk,url:stressAssetURL(mappedStress,chunk.path)}))??[];
  const local=(record,folder='')=>({...record,url:new URL(`data/${folder}${record.path}`,viewerRoot).href});
  const stress=voxelStress?.slabs.map(record=>({...record,url:stressAssetURL(voxelStress,record.path)}))??[];
  const cuts=cutStress?Object.values(cutStress.axes).flatMap(axis=>axis.tiles.map(record=>({
    ...record,url:stressAssetURL(cutStress,record.path),
  }))):[];
  const bc=boundaries?['fixed','loaded'].flatMap(kind=>boundaries.boundary[kind].map(record=>local(record,'torch-preview/'))):[];
  const mask=manifest.mask.slabs.map(record=>local(record));
  const overview=voxelStress?.overview_surface;
  const preview=overview?[{...overview,url:stressAssetURL(voxelStress,overview.path)}]:[];
  return [...metadata,...original,...remapped,...bc,...mask,...stress,...cuts,...preview];
}

/** Build the staged release from its checked manifests before activation. */
export async function readViewerInventory(catalogue,gridXYZ) {
  const [manifest,surface,volume,cuts,remap,boundaries]=await Promise.all(layerManifests.map(path=>readViewerJSON(path,catalogue)));
  if (manifest.occupied_voxels!==967429317 || surface.triangles!==74293846) {
    throw new Error('Updated archive geometry does not match the verified specimen.');
  }
  const voxelStress=validateStressManifest(volume,gridXYZ,manifest.occupied_voxels);
  const cutStress=validateStressCuts(cuts,voxelStress);
  const mappedStress=validateSurfaceStress(remap,surface,voxelStress);
  return preloadInventory({surface,voxelStress,cutStress,mappedStress,manifest,boundaries},catalogue);
}
