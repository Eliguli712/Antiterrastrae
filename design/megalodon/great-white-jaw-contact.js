// Ferrara et al. (2011), Table 1, great white force–length cases.
// Wroe et al. (2008), 35° references for a 240 kg specimen.
const gapeCases=[5,15,25,35,45,55];
const forceLength=[495,960,1209,1320,1281,1093];
const constantMuscle=[1053,1220,1285,1320,1329,1324];
const reference={anterior:1602,posterior:3131};

export function closingCapacity(gape,position,mass,curve='length'){
 if(!Object.hasOwn(reference,position)||!Number.isFinite(gape)||gape<5||gape>55||
    !Number.isFinite(mass)||mass<=0)return null;
 const values=curve==='constant'?constantMuscle:forceLength;
 const end=gapeCases.findIndex(stop=>gape<=stop);
 const start=Math.max(0,end-1);
 const weight=start===end?0:(gape-gapeCases[start])/(gapeCases[end]-gapeCases[start]);
 const relative=(values[start]+weight*(values[end]-values[start]))/values[3];
 return reference[position]*relative*(mass/240)**(2/3);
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
    slideMm<0 || friction<0)return null;
 const poisson=.30;
 const effectiveShear=modulusMPa*1e6*(1-poisson)/(2*(2-poisson));
 // Two identical elastic interfaces in series, capped by Coulomb slip.
 const stickForce=4*effectiveShear*normal.contactRadius*slideMm/1000;
 const shearForce=Math.min(stickForce,friction*normal.force);
 let axialEquivalent=0;
 for(let index=0;index<=120;index++){
  const z=index/40;
  const inverse=1/(1+z*z);
  const radial=(1+poisson)*(1-z*Math.atan2(1,z))-.5*inverse;
  axialEquivalent=Math.max(axialEquivalent,normal.pressure*Math.abs(inverse-radial));
 }
 return {shearForce,axialEquivalent,slip:stickForce>friction*normal.force};
}
