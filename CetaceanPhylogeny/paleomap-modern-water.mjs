const pixels=new WeakMap();

export function marineAt(image,{longitude,latitude}){
 if(!image)return true;
 let lookup=pixels.get(image);
 if(!lookup){
  const canvas=document.createElement('canvas');
  canvas.width=image.width;canvas.height=image.height;
  const context=canvas.getContext('2d');
  context.drawImage(image,0,0);
  lookup=context.getImageData(0,0,canvas.width,canvas.height);
  pixels.set(image,lookup);
 }
 const {width,height,data}=lookup;
 const x=((Math.floor((longitude+180)*width/360)%width)+width)%width;
 const y=Math.max(0,Math.min(height-1,Math.floor((90-latitude)*height/180)));
 return data[(y*width+x)*4]>=128;
}
