// V53 input: mono 24 kHz samples, centered 1024-point periodic Hann, 256 hop.
// The magnitude of the existing unnormalized positive-sign FFT is identical
// to that of the training transform on a real-valued waveform.
const n=1024, bins=513, hop=256, bands=100;
const edge=Float64Array.from({length:bands+2},(_,i)=>
  700*Math.expm1(Math.log1p(12000/700)*i/(bands+1)));
const filters=Array.from({length:bands},(_,i)=>{
  const lo=edge[i],mid=edge[i+1],hi=edge[i+2];
  const first=Math.ceil(lo*n/24000);
  const limit=Math.min(bins,Math.ceil(hi*n/24000));
  const w=Float32Array.from({length:limit-first},(_,j)=>{
    const hz=(first+j)*24000/n;
    return Math.max(0,Math.min((hz-lo)/(mid-lo),(hi-hz)/(hi-mid)));
  });
  return {first,w};
});
export function logMel53(x,inverse,windowH){
  if(x.length<2 || windowH.length!==n)throw Error('V53 requires a non-empty waveform and a 1024-sample Hann window');
  const frames=1+Math.floor(x.length/hop),period=2*x.length-2;
  const out=new Float32Array(frames*bands);
  const re=new Float64Array(n),im=new Float64Array(n);
  for(let t=0;t<frames;t++){
    const start=t*hop-n/2;
    for(let i=0;i<n;i++){
      // Reflect padding without repeating the end point, as in torch.stft.
      let k=start+i;
      if(k<0||k>=x.length){k=Math.abs(k)%period;if(k>=x.length)k=period-k}
      re[i]=x[k]*windowH[i];
    }
    im.fill(0);inverse(re,im);
    for(let k=0;k<bins;k++)re[k]=Math.sqrt(re[k]*re[k]+im[k]*im[k]);
    for(let m=0;m<bands;m++){
      const {first,w}=filters[m];let sum=0;
      for(let j=0;j<w.length;j++)sum+=re[first+j]*w[j];
      out[t*bands+m]=Math.log(Math.max(sum,1e-7))*.1;
    }
  }
  return out;
}
