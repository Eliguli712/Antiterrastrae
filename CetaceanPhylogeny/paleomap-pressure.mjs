const seawaterDensity=1025;
const toMegapascals=seawaterDensity/1e6;
const rad=Math.PI/180;
const stops=[
 [0,207,255,233],
 [2,94,215,200],
 [10,42,155,197],
 [20,65,112,204],
 [40,94,78,184],
 [60,141,76,160],
 [80,202,98,131],
 [110,249,171,100],
];
export const pressureTicks=[0,10,20,40,60,80,110];
const maxPressure=stops.at(-1)[0];

export function pressureAtDepth(depthM,latitude){
 const s=Math.sin(latitude*rad)**2;
 const gravity=9.780327*(1+.0053024*s-.0000058*4*s*(1-s));
 return Math.max(0,depthM)*gravity*toMegapascals;
}

export function pressureRGB(pressure){
 const upperIndex=stops.findIndex(([limit])=>limit>pressure);
 if(upperIndex<0)return stops.at(-1).slice(1);
 const lower=stops[Math.max(0,upperIndex-1)],upper=stops[upperIndex];
 const weight=upper[0]===lower[0]?0:(pressure-lower[0])/(upper[0]-lower[0]);
 return lower.slice(1).map((colour,i)=>colour+(upper[i+1]-colour)*weight);
}

const cssRGB=colour=>'rgb('+colour.join(' ')+')';
export const pressureGradient='linear-gradient(to right, '+stops.map(([value,...colour])=>
 cssRGB(colour)+' '+(100*value/maxPressure).toFixed(2)+'%').join(', ')+')';

const colourCode=([,...rgb])=>'vec3('+rgb.map(channel=>(channel/255).toFixed(6)).join(',')+')';
export const pressureGLSL=`
float seafloorPressure(float depth, float latitude) {
 float s=sin(radians(latitude));
 s*=s;
 return depth * ${toMegapascals} * (9.780327*(1.+.0053024*s-.0000058*4.*s*(1.-s)));
}
vec3 pressureColour(float p) {
 ${stops.slice(1).map((stop,i)=>
  'if(p<'+stop[0]+'.) return mix('+colourCode(stops[i])+','+colourCode(stop)+
  ',clamp((p-'+stops[i][0]+'.)/'+(stop[0]-stops[i][0])+'. ,0.,1.));').join('\n ')}
 return ${colourCode(stops.at(-1))};
}
float isobar(float p, float interval) {
 float stepValue=p/interval;
 float gradient=max(fwidth(stepValue),.00002);
 float distance=abs(fract(stepValue+.5)-.5);
 float stroke=1.-smoothstep(gradient*.35,gradient*1.12,distance);
 return stroke*(1.-smoothstep(.075,.22,gradient));
}`;

export function paintPressureScale(ctx,{x,y,width,scale,label,language}){
 const formatter=new Intl.NumberFormat(language);
 const barHeight=12*scale;
 const grad=ctx.createLinearGradient(x,y,x+width,y);
 for(const [value,...colour] of stops)grad.addColorStop(value/maxPressure,cssRGB(colour));
 ctx.save();
 ctx.fillStyle='#071720e8';ctx.fillRect(x-10*scale,y-32*scale,width+26*scale,68*scale);
 ctx.font='600 '+(16*scale)+'px system-ui, sans-serif';ctx.fillStyle='#ecffff';
 ctx.textBaseline='bottom';ctx.fillText(label,x,y-6*scale,width);
 ctx.fillStyle=grad;ctx.fillRect(x,y,width,barHeight);
 ctx.font=(13*scale)+'px system-ui, sans-serif';ctx.fillStyle='#dbebf4';
 ctx.textAlign='center';ctx.textBaseline='top';
 for(const pressure of pressureTicks){
  const tick=x+pressure/maxPressure*width;
  ctx.fillRect(tick,y+barHeight,scale,4*scale);
  ctx.fillText(formatter.format(pressure)+(pressure===maxPressure?'+':''),tick,y+barHeight+6*scale);
 }
 ctx.restore();
}
