export const MODERN_SATELLITE=Object.freeze({
 credit:'NASA Earth Observatory · Blue Marble Next Generation',
 month:'2004-08',
 href:'https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/',
 medium:'Terra MODIS monthly composite with shaded topography and bathymetry',
 source:'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/august/world.topo.bathy.200408.3x5400x2700.jpg',
 mediaUseHref:'https://www.nasa.gov/nasa-brand-center/images-and-media/',
 width:5400,
 height:2700,
});

const asset=new URL('./data/paleomap/modern-nasa-blue-marble-2004-08.jpg',import.meta.url);
let pending;

async function readSatellite(){
 const image=new Image();
 image.decoding='async';
 image.src=asset.href;
 try{
  await image.decode();
  if(image.naturalWidth===MODERN_SATELLITE.width&&image.naturalHeight===MODERN_SATELLITE.height)return image;
 }catch{
  // The modern shoreline layer remains available while the texture is unavailable.
 }
 return null;
}

export function loadModernSatellite(){
 if(!pending)pending=readSatellite().then(image=>{
  if(!image)pending=undefined;
  return image;
 });
 return pending;
}

const variants=new WeakMap();

export function fitModernSatellite(image,maxWidth){
 const width=Math.floor(maxWidth/2)*2;
 if(!image||!(width>=2)||image.width<=width)return image;
 let sizes=variants.get(image);
 if(!sizes){sizes=new Map();variants.set(image,sizes);}
 const cached=sizes.get(width);
 if(cached)return cached;
 const canvas=document.createElement('canvas');
 canvas.width=width;
 canvas.height=width/2;
 const context=canvas.getContext('2d',{alpha:false});
 context.imageSmoothingQuality='high';
 context.drawImage(image,0,0,canvas.width,canvas.height);
 sizes.set(width,canvas);
 return canvas;
}
