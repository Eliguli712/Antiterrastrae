const select = document.querySelector('#localStressCase');
const panel = document.querySelector('#localStressPlanes');
const summary = document.querySelector('#localStressSummary');
const base = new URL('./assets/ct-cavity-local-r27/', import.meta.url);

try {
 const response = await fetch(new URL('roi-stress-series.json', base));
 if (!response.ok) throw Error('Local section audit could not be loaded');
 const record = await response.json();
 const cards = [...panel.querySelectorAll('figure')];
 function show() {
  const region = record.cases.find(entry => entry.id === select.value);
  if (!region || region.planes.length !== cards.length) return;
  summary.textContent = `${region.marker} · Scanner centre ${region.scanner_center_mm.map(value=>value.toFixed(3)).join(', ')} mm. Retained-void collar Q95 ${region.collar_q95_MPa.toFixed(3)} MPa. Filled reference ${region.filled_vm_MPa.toFixed(3)} MPa.`;
  region.planes.forEach((plane,i)=>{
   const card=cards[i],image=card.querySelector('img'),caption=card.querySelector('figcaption');
   const title=document.createElement('strong');
   title.textContent=plane.title;
   image.alt=`${region.title}, ${plane.title.toLowerCase()}, retained and filled cavity stress maps`;
   image.src=card.querySelector('a').href=new URL(plane.image,base).href;
   caption.replaceChildren(title,document.createTextNode(' '+plane.caption));
  });
 }
 select.addEventListener('change',show);
 show();
} catch {
 select.disabled=true;
 summary.textContent='The section selector could not load. The three section images and the method file are available directly.';
}
