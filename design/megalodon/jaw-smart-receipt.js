const hashPattern=/^[0-9a-f]{64}$/;
const patchNames=['upper-contact','lower-contact','left-support','right-support'];
const positiveInteger=(value,limit)=>Number.isSafeInteger(value)&&value>0&&value<=limit;

export function inspectPreflightReceipt(text,expectedHash) {
 let result;
 try{result=JSON.parse(text);}catch{throw new Error('Choose a valid JSON preflight receipt.');}
 if(result?.status!=='verified_surface_preflight'||result.solver_ready!==false||
  ![result.case_sha256,result.source_sha256,result.surface_sha256].every(value=>typeof value==='string'&&hashPattern.test(value))||
  !positiveInteger(result.vertices,1_500_000)||!positiveInteger(result.triangles,500_000)||
  !Number.isFinite(result.reference_gape_deg)||result.reference_gape_deg<0||result.reference_gape_deg>180||
  !patchNames.every(name=>positiveInteger(result.regions?.[name]?.triangles,result.triangles)&&
   Number.isFinite(result.regions[name].area_m2)&&result.regions[name].area_m2>0)||
  (result.slurm_job_id!==undefined&&(typeof result.slurm_job_id!=='string'||!/^[1-9][0-9]{0,19}$/.test(result.slurm_job_id)))) {
  throw new Error('This file does not contain a verified SmartConstraints surface preflight.');
 }
 if(expectedHash&&result.case_sha256!==expectedHash) throw new Error('The receipt does not match the last TAR exported by this browser.');
 return {
  jobId:result.slurm_job_id??null,
  caseHash:result.case_sha256,
  packetMatched:Boolean(expectedHash),
  counts:`${result.vertices.toLocaleString('en-US')} vertices · ${result.triangles.toLocaleString('en-US')} triangles`,
  gape:result.reference_gape_deg,
 };
}
