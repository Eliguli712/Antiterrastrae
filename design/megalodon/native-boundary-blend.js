/** Native-section display: squared Euclidean distances on the sampled plane.
 * Seeds are material grid cells that touch a closed gap or exterior by an edge.
 * The display weight is dExterior / (dExterior + dCavity), exterior wins ties.
 */
const pause = () => new Promise(resolve => setTimeout(resolve, 0));

function transformLine(input, output, length, sites, cuts) {
 let last = -1;
 for (let q = 0; q < length; q++) {
  if (!Number.isFinite(input[q])) continue;
  let cut = -Infinity;
  while (last >= 0) {
   const p = sites[last];
   cut = ((input[q] + q*q) - (input[p] + p*p)) / (2*(q-p));
   if (cut > cuts[last]) break;
   last--;
  }
  sites[++last] = q;
  cuts[last] = last ? cut : -Infinity;
 }
 if (last < 0) { output.fill(Infinity, 0, length); return; }
 let active = 0;
 for (let q = 0; q < length; q++) {
  while (active < last && cuts[active+1] < q) active++;
  const p = sites[active];
  output[q] = input[p] + (q-p)**2;
 }
}

export async function sectionBoundaryBlend(mask, overlay, width, height, current = () => true) {
 const size = mask.length, span = Math.max(width, height);
 const input = new Float64Array(span), output = new Float64Array(span);
 const sites = new Int32Array(span), cuts = new Float64Array(span);
 const weights = new Uint8Array(size);
 if (!overlay.some(flags => flags & 2)) return weights;
 const intermediate = new Float32Array(size), cavity = new Float32Array(size);
 const isExterior = i => !mask[i] && !(overlay[i] & 1);
 async function transform(toCavity) {
  for (let y=0; y<height; y++) {
   const row = y*width;
   for (let x=0; x<width; x++) {
    const i=row+x;
    let seed;
    if (toCavity) seed = (overlay[i]&2)!==0;
    else seed = !!mask[i] && (x===0 || x===width-1 || y===0 || y===height-1 ||
              isExterior(i-1) || isExterior(i+1) || isExterior(i-width) || isExterior(i+width));
    input[x] = seed ? 0 : Infinity;
   }
   transformLine(input,output,width,sites,cuts);
   intermediate.set(output.subarray(0,width),row);
   if ((y&127)===127) { await pause(); if (!current()) return false; }
  }
  for (let x=0; x<width; x++) {
   for (let y=0; y<height; y++) input[y] = intermediate[y*width+x];
   transformLine(input,output,height,sites,cuts);
   for (let y=0; y<height; y++) {
    const i=y*width+x;
    if (!mask[i]) continue;
    if (toCavity) cavity[i] = output[y];
    else if (output[y]>0 && Number.isFinite(output[y])) {
     const exterior=Math.sqrt(output[y]);
     weights[i] = Math.round(255*exterior/(exterior+Math.sqrt(cavity[i])));
    }
   }
   if ((x&127)===127) { await pause(); if (!current()) return false; }
  }
  return true;
 }
 if (!await transform(true) || !await transform(false) || !current()) return null;
 return weights;
}
