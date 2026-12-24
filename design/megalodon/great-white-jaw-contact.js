// Ferrara et al. (2011), Table 1, great white force–length cases.
// Wroe et al. (2008), 35° references for a 240 kg specimen.
export const gapeCases=[5,15,25,35,45,55];
const forceLength=[495,960,1209,1320,1281,1093];
const constantMuscle=[1053,1220,1285,1320,1329,1324];
const reference={anterior:1602,posterior:3131};
const poisson=.30;

function fitGapeCurve(samples){
 const values=samples.map(value=>value/samples[3]);
 const slopes=values.slice(1).map((value,i)=>(value-values[i])/(gapeCases[i+1]-gapeCases[i]));
 const tangents=[slopes[0]];
 for(let i=1;i<slopes.length;i++){
  const a=slopes[i-1],b=slopes[i];
  tangents.push(a*b>0?2*a*b/(a+b):0);
 }
 tangents.push(slopes.at(-1));
 return gape=>{
  const end=gapeCases.findIndex(angle=>gape<=angle);
  if(end===0)return values[0];
  const start=end-1,span=gapeCases[end]-gapeCases[start];
  const t=(gape-gapeCases[start])/span,t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*values[start]+(t3-2*t2+t)*span*tangents[start]+
   (-2*t3+3*t2)*values[end]+(t3-t2)*span*tangents[end];
 };
}

const gapeFits={length:fitGapeCurve(forceLength),constant:fitGapeCurve(constantMuscle)};

export function fittedJawCapacity(gape,mass,curve='length'){
 if(!Number.isFinite(gape)||gape<5||gape>55||!Number.isFinite(mass)||mass<=0)return null;
 const relative=(curve==='constant'?gapeFits.constant:gapeFits.length)(gape);
 const scale=relative*(mass/240)**(2/3);
 return {anterior:reference.anterior*scale,posterior:reference.posterior*scale,quotient:100*relative};
}

export function closingCapacity(gape,position,mass,curve='length'){
 return Object.hasOwn(reference,position)?fittedJawCapacity(gape,mass,curve)?.[position]??null:null;
}

export function contactEstimate({gape,position,mass,curve,gap,thickness,alignment,modulusMPa,radiusMm}){
 const capacity=closingCapacity(gape,position,mass,curve);
 if(capacity===null||![gap,thickness,alignment,modulusMPa,radiusMm].every(Number.isFinite)||
    gap<0||thickness<=0||modulusMPa<=0||radiusMm<=0)return null;
 const seated=Math.max(0,Math.min(1,alignment));
 const overlap=Math.max(0,thickness-gap)*seated*seated*(3-2*seated);
 const modulus=modulusMPa*1e6,radius=radiusMm/1000;
 // Treat the two opposing interfaces as identical contacts in series.
 // Each receives half the overlap and carries the same reaction.
 const force=Math.min(capacity,(4/3)*modulus*Math.sqrt(radius)*(overlap/2)**1.5);
 const contactRadius=(3*force*radius/(4*modulus))**(1/3);
 const pressure=force>0?(3*force/(2*Math.PI*contactRadius**2))/1e6:0;
 return {capacity,force,pressure,overlap,contactRadius,withinHertz:contactRadius/radius<=.25};
}

export function fixedContactResponse(normal,modulusMPa,slideMm,friction){
 if(!normal?.withinHertz || ![modulusMPa,slideMm,friction].every(Number.isFinite) ||
    modulusMPa<=0 || slideMm<0 || friction<0 || friction>1)return null;
 if(normal.force===0)return {shearForce:0,axialEquivalent:0,lateralTensile:0,slip:false};
 const effectiveShear=modulusMPa*1e6*(1-poisson)/(2*(2-poisson));
 // Cattaneo–Mindlin monotonic tangential displacement at constant normal load.
 // For two identical interfaces in series, double 3μP/(16G*a).
 const frictionLimit=friction*normal.force;
 const fullSlipMm=1000*3*frictionLimit/(8*effectiveShear*normal.contactRadius);
 const mobilized=fullSlipMm>0?Math.min(1,slideMm/fullSlipMm):0;
 const shearForce=frictionLimit*(mobilized===1?1:-Math.expm1(1.5*Math.log1p(-mobilized)));
 // Hamilton–Goodman surface stress from the outer traction minus the
 // corrective stick disk (c²/a²=1-mobilized), evaluated at the trailing edge.
 const edge=1+poisson/4;
 const tangentialEdge=edge*Math.asin(Math.sqrt(mobilized))+
  Math.sqrt(mobilized*(1-mobilized))*(1-poisson/4+poisson*mobilized/2);
 const lateralTensile=normal.pressure*((1-2*poisson)/3+friction*tangentialEdge);
 let axialEquivalent=0;
 for(let index=0;index<=120;index++){
  const z=index/40;
  const inverse=1/(1+z*z);
  const radial=(1+poisson)*(1-z*Math.atan2(1,z))-.5*inverse;
  axialEquivalent=Math.max(axialEquivalent,normal.pressure*Math.abs(inverse-radial));
 }
 return {shearForce,axialEquivalent,lateralTensile,slip:slideMm>0&&slideMm>=fullSlipMm};
}
