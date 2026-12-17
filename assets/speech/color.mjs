export const styles={'自然':[100,0,0],'清甜':[99,32,0],'软萌':[101,48,8],'活泼':[104,64,0],'微电流':[101,27,24]};
// Find a phase-compatible splice near the target time. A downsampled search
// locates a promising period, then a sample-accurate pass aligns the waveform.
function alignWaveform(input, output, offset, expected, overlap, radius, latest) {
 const first = Math.max(0, expected - radius);
 const last = Math.min(latest, expected + radius);
 let best = expected;
 const stride = Math.max(1, Math.round(radius / 50));
 function search(low, high, step, sampleStep) {
  let energy = 0;
  for (let i = 0; i < overlap; i += sampleStep) energy += output[offset + i] ** 2;
  if (energy < 1e-10) return;
  let bestScore = -Infinity;
  for (let candidate = low; candidate <= high; candidate += step) {
   let product = 0, sourceEnergy = 0;
   for (let i = 0; i < overlap; i += sampleStep) {
    const sample = input[candidate + i];
    product += output[offset + i] * sample;
    sourceEnergy += sample * sample;
   }
   // The small distance penalty discourages drift in steady vowels and pauses.
   const alignment = product / Math.sqrt(energy * sourceEnergy + 1e-20);
   const score = alignment - .035 * ((candidate - expected) / radius) ** 2;
   if (score > bestScore) {
    bestScore = score;
    best = candidate;
   }
  }
 }
 search(first, last, stride, stride);
 search(Math.max(first, best - stride), Math.min(last, best + stride), 1, 1);
 return best;
}

// Waveform-similarity overlap-add keeps the samples within each grain at their
// original rate. The integrated smoothstep ramp determines the source time.
function stretch(input, sr, length, from, to) {
 if (length === input.length && from === to) return input;
 const output = new Float32Array(length);
 const hop = Math.min(Math.round(.018 * sr), Math.floor(Math.min(input.length, length) / 6));
 if (hop < 4) {
  output.set(input.subarray(0, length));
  return output;
 }
 const radius = Math.max(1, Math.round(hop * .55));
 const frame = 2 * hop;
 const steps = Math.ceil((length - frame) / hop);
 const mean = (from + to) / 2;
 output.set(input.subarray(0, frame));
 let previous = 0;
 for (let index = 1; index <= steps; index++) {
  const u = index / steps;
  const offset = Math.round((length - frame) * u);
  const overlap = previous + frame - offset;
  const sourceTime = (from * u + (to - from) * u ** 3 * (1 - .5 * u)) / mean;
  const latest = input.length - frame;
  const expected = Math.max(0, Math.min(latest, Math.round(latest * sourceTime)));
  const src = alignWaveform(input, output, offset, expected, overlap, radius, latest);
  for (let i = 0; i < overlap; i++) {
   const progress = i / (overlap - 1);
   const weight = progress * progress * (3 - 2 * progress);
   output[offset + i] += weight * (input[src + i] - output[offset + i]);
  }
  output.set(input.subarray(src + overlap, src + frame), offset + overlap);
  previous = offset;
 }
 return output;
}

export function shape(x, sr, start, finish) {
 if (!x.length) return x;
 const from = start[0] / 100, to = finish[0] / 100;
 const length = Math.max(1, Math.round(x.length * 2 / (from + to)));
 if (!start[1] && !finish[1] && !start[2] && !finish[2]) {
  return stretch(x, sr, length, from, to);
 }
 // Expressive pitch modulation is independent of playback speed. WSOLA also
 // compensates for the duration change introduced by this modulation.
 const out = new Float32Array(Math.ceil(x.length * 1.1) + 2);
 let head = 0, lp = 0, env = 0, phase = 0, delay = 0, k = 0;
 while (head < x.length) {
  const i = Math.floor(head), frac = head - i, t = k / sr, u = head / x.length;
  const weight = u * u * (3 - 2 * u);
  const spark = (start[1] + (finish[1] - start[1]) * weight) / 100;
  const wet = (start[2] + (finish[2] - start[2]) * weight) / 100;
  const input = x[i] * (1 - frac) + x[Math.min(i + 1, x.length - 1)] * frac;
  env = .996 * env + .004 * Math.abs(input);
  lp = .7 * lp + .3 * input;
  const lift = spark * (.057 + .043 * Math.sin(11.2*t) + .018 * Math.sin(24*t) + .028 * Math.sin(4.3*t));
  head += 1 + lift;
  const soft = input + .16 * spark * (lp - input) + .1 * spark * input * Math.sin(8.7*t);
  phase += Math.PI * 2 * (82 + 5 * Math.sin(t*13)) / sr;
  delay = .84 * delay + .16 * soft;
  const edge = .20 * (soft-delay) * Math.cos(phase) + .1 * env * Math.sin(2*phase) + .14 * soft * Math.sin(phase*2.75);
  out[k++] = Math.max(-.995, Math.min(.995, soft + wet * edge));
 }
 return stretch(out.subarray(0, k), sr, length, from, to);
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
