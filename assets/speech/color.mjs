export const styles={'自然':[100,0,0],'清甜':[99,32,0],'软萌':[101,48,8],'活泼':[104,64,0],'微电流':[101,27,24]};
export function shape(x,sr,start,finish) {
 const out=new Float32Array(Math.ceil(x.length*1.6)+2);let head=0,lp=0,env=0,phase=0,delay=0,k=0;
 while(head<x.length-1) {
  const i=Math.floor(head),frac=head-i,t=k/sr,u=head/x.length,weight=u*u*(3-2*u);
  const mix=j=>(start[j]+(finish[j]-start[j])*weight)/100;
  let spark=mix(1),wet=mix(2),speed=mix(0);let input=x[i]*(1-frac)+x[i+1]*frac;
  env=.996*env+.004*Math.abs(input);lp=.7*lp+.3*input;
  const lift=spark*(.057+.043*Math.sin(11.2*t)+.018*Math.sin(24*t)+.028*Math.sin(4.3*t));
  head+=speed*(1+lift);
  let soft=input+.16*spark*(lp-input)+.1*spark*input*Math.sin(8.7*t);
  phase+=Math.PI*2*(82+5*Math.sin(t*13))/sr;
  delay=.84*delay+.16*soft;
  // A low-level, speech-gated electrical texture. Pause regions remain silent.
  const edge=(.20*(soft-delay)*Math.cos(phase)+.1*env*Math.sin(2*phase)+.14*soft*Math.sin(phase*2.75));
  let v=soft+wet*edge;
  out[k++]=Math.max(-.995,Math.min(.995,v))
 }
 return out.slice(0,k)
}
export function wav(y,sr) {
 const b=new ArrayBuffer(44+2*y.length),dv=new DataView(b);
 function txt(n,s){for(let j=0;j<s.length;j++)dv.setUint8(n+j,s.charCodeAt(j))}
 function u(n,v){dv.setUint32(n,v,true)}function h(n,v){dv.setUint16(n,v,true)}
 txt(0,'RIFF');u(4,b.byteLength-8);txt(8,'WAVEfmt ');u(16,16);h(20,1);h(22,1);u(24,sr);u(28,2*sr);h(32,2);h(34,16);txt(36,'data');u(40,2*y.length);
 for(let i=0;i<y.length;i++)dv.setInt16(44+i*2,Math.max(-32768,Math.min(32767,Math.round(y[i]*32768))),true);
 return new Blob([b],{type:'audio/wav'})
}

// A gentle parallel resonance near 300 Hz adds body to voiced portions.
export function nasalize(input,rate) {
 const output=new Float32Array(input.length);
 const radius=Math.exp(-Math.PI*115/rate);
 const coefficient=2*radius*Math.cos(2*Math.PI*300/rate);
 let last=0,previous=0;
 for(let i=0;i<input.length;i++){
  const value=(1-radius)*(input[i]-(input[i-2]||0))+coefficient*last-radius*radius*previous;
  previous=last;last=value;
  output[i]=Math.max(-.995,Math.min(.995,.95*input[i]+.22*value));
 }
 return output;
}
