// Positions are relative to a translating and rotating swimmer. Convert the
// school velocity to the local water frame before choosing a nose direction.
export function swimYaw(member,s,last,dt,angular=0){
 const forward=s.speed*Math.cos(s.pitch||0)+member.vx-angular*member.z;
 const side=member.vz+angular*member.x;
 const v=Math.hypot(forward,side);
 const target=member.flight?-member.airYaw:v<.18?(last??0):-Math.atan2(side,forward);
 if(last==null||member.flight||s.rewind)return target;
 const error=Math.atan2(Math.sin(target-last),Math.cos(target-last));
 const step=Math.max(1-Math.exp(-dt*8.5),1-1.42/Math.max(.001,Math.abs(error)));
 return last+step*error
}

// Lower the stock before its upstroke breaks the water. Preserve segment
// lengths and let the depth of a banked body accommodate the fluke span.
export function trimFlukes(obj,joints,s,airborne=false){
 if(airborne||s.depth>3.9||s.crawling)return;
 const {x:roll,z:pitch}=obj.rotation,k=obj.scale.y,headroom=s.depth+.16-obj.position.y;
 const down=Math.sin(pitch)*obj.scale.x,vertical=Math.cos(pitch)*Math.cos(roll)*k;
 const side=Math.cos(pitch)*Math.sin(roll)*obj.scale.z;
 const i0=joints.length-1,ds=7.8/i0;
 const fluke=joints[Math.round(.942*i0)];
 const peak=(-4+fluke.x)*down+vertical*fluke.y-side*fluke.z+
   Math.abs(side)*1.62+.355*k+.34*Math.abs(down);
 const deficit=peak-headroom;
 if(deficit<-.11)return;
 const shift=.5*(deficit+Math.sqrt(deficit*deficit+.011));
 const sink=Math.min(shift,1.55*k);
 const dip=Math.min(.77*k,sink)*Math.max(0,1-Math.abs(side)*.62);
 obj.position.y-=sink-dip;
 const norm=Math.max(.04,vertical*vertical+side*side);
 let shorten=0;
 for(let i=1;i<=i0;i++){
  const u=Math.max(0,Math.min(1,(i/i0-.38)/.53)),a=joints[i-1],b=joints[i];
  const correction=dip*u*u*(3-2*u)/norm;
  b.y-=correction*vertical;b.z+=correction*side;
  const dy=b.y-a.y,dz=b.z-a.z,len=Math.hypot(dy,dz);
  if(len>.97*ds){b.y=a.y+dy*.97*ds/len;b.z=a.z+dz*.97*ds/len}
  shorten+=ds-Math.sqrt(Math.max(0,ds*ds-(b.y-a.y)**2-(b.z-a.z)**2));
  b.x=shorten
 }
}
