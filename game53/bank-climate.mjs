import {stageProfiles,temperatureCache,regionalGrid} from './bank-climate-data.mjs';

const {ages,latitude:rows,longitude:cols,months,scale}=temperatureCache;
const unit=x=>Math.min(1,Math.max(0,x)),mix=(a,b,u)=>a+(b-a)*u;
const smooth=(lo,hi,x)=>{const u=unit((x-lo)/(hi-lo));return u*u*(3-2*u)};
const tau=Math.PI*2,rad=tau/360,wrap=x=>x-Math.floor(x/12)*12;
let field;
function grid(){
 if(!field){
  const packed=atob(regionalGrid);
  field=new Int8Array(packed.length);
  for(let i=0;i<field.length;i++)field[i]=packed.charCodeAt(i);
 }
 return field
}

// Point-sampled equivalent of paleomap-climate.mjs for 0–55 Ma, month 0 =
// January. Interpolate two age slices, four neighbours and the 2.5° annual
// zonal bands. Longitude wraps across the prime meridian, latitude clamps.
export function regionalYear(lon,lat,ageMa){
 const values=grid(),age=Math.min(55,Math.max(0,ageMa));
 const y=Math.min(rows-1,Math.max(0,(lat+90)/5));
 const x=((lon%360+360)%360)/7.5;
 const i=Math.floor(x),j=Math.min(Math.floor(y),rows-2),next=(i+1)%cols;
 const profile=stageProfiles.find(p=>age>=p[1]&&age<p[2])[6];
 const k=Math.min(Math.floor(2*y),profile.length-2);
 const zonal=mix(profile[k],profile[k+1],2*y-k)/10;
 const right=Math.max(1,ages.findIndex(a=>age<=a)),left=right-1;
 const u=(age-ages[left])/(ages[right]-ages[left]);
 function sample(index,m){
  const row=((index*months+m)*rows+j)*cols;
  const a=mix(values[row+i],values[row+next],x-i);
  const b=mix(values[row+cols+i],values[row+cols+next],x-i);
  return mix(a,b,y-j)
 }
 return Array.from({length:months},(_,m)=>zonal+mix(sample(left,m),sample(right,m),u)/scale)
}

// Fixed modern mean obliquity is a daylight proxy for the art direction.
// Phenology is a visual model informed by photoperiod and thermal cues,
// not a reconstruction of species-specific Miocene leaf dates.
// https://doi.org/10.1016/j.scitotenv.2024.173280
function daylight(lat,month){
 const declination=23.44*rad*Math.sin((month-2.2)*tau/12);
 const x=-Math.tan(lat*rad)*Math.tan(declination);
 return 24/Math.PI*Math.acos(Math.max(-1,Math.min(1,x)))
}

export function landClimate(s,wind=0,rain=0){
 const lat=Math.max(-90,Math.min(90,s.lat||0));
 const monthly=regionalYear(s.lon||0,lat,(s.age??15e6)/1e6);
 // Separate seasonal clock, one year per six minutes. Starts mid-September
 // and follows replay time, independent of the game's time jumps.
 const m=wrap(8+(s.time??0)/30),a=Math.floor(m),f=m-a;
 const at=delta=>mix(monthly[wrap(a+delta)],monthly[wrap(a+delta+1)],f);
 const temperature=at(0),annual=monthly.reduce((x,y)=>x+y)/12;
 const summer=Math.max(...monthly),range=summer-Math.min(...monthly);
 const localMonth=wrap(m+(lat<0?6:0));
 const dayLength=daylight(lat,m),shortening=daylight(lat,m-1)-dayLength;
 const deciduous=smooth(12,38,Math.abs(lat))*smooth(3,13,range);
 const season=Math.abs(lat)<18?4:Math.floor(wrap(localMonth-1.5)/3);
 const autumn=smooth(5.4,8.8,localMonth)*(1-smooth(9.6,11.9,localMonth));
 const cooling=smooth(.1,4.7,at(-1)-temperature);
 const signal=.35*smooth(0,1.8,shortening)+.4*cooling+.25*(1-smooth(8,14,temperature));
 const amber=unit(deciduous*autumn*(.38+1.5*signal));
 const coldSeason=1-smooth(6.5,13,temperature);
 const winter=deciduous*coldSeason*(1-smooth(9,13,dayLength));
 const growth=smooth(4,12,summer);
 const shear=unit(.8*wind+.55*rain);
 const turnover=.055+.1*shear+.045*(1-deciduous);
 const shedding=unit((turnover+.95*amber)*(.8+.47*shear)*(1-.81*winter));
 const fall=s.leafMode==='off'?0:growth*(s.leafMode==='gust'?Math.max(.73,shedding):shedding);
 return {month:wrap(Math.round(m))+1,season,temperature,annual,dayLength,fall,amber,winter,growth};
}
