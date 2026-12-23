const width=4680;
const height=2600;
const tileSize=512;
const artwork=new URL('./assets/astraeus-plates/',import.meta.url);

function scaleText(mm) {
  return mm>=1 ? `${Number(mm.toPrecision(3))} mm` : `${Number((1000*mm).toPrecision(3))} µm`;
}

function shortScale(mm) {
  const power=10**Math.floor(Math.log10(mm));
  return power*[5,2,1].find(factor=>factor<=mm/power);
}

export function mountAstraeusPlates(section,cases) {
  section.innerHTML=[50,100].map(size=>`
    <figure class="batch-plate-fig">
      <button type="button" class="astraeus-plate" data-plate="${size}" aria-label="Inspect the ${size/10} cm plate">
        <img loading="lazy" decoding="async" width="${width}" height="${height}" src="${new URL(`${size}-preview.webp`,artwork)}" alt="${size/10} cm model, front, oblique and reverse">
        <span class="astraeus-scale" aria-label="Scale bar ${size/5} millimetres"><span>${size/5} mm</span></span>
      </button>
      <figcaption>${cases[size].label} · 74,293,846 source triangles in each view.
        <a href="${cases[size].plate}">Original plate PNG</a>
      </figcaption>
    </figure>`).join('')+`
    <dialog class="astraeus-zoom" aria-labelledby="astraeus-zoom-title">
      <div class="astraeus-tools">
        <strong id="astraeus-zoom-title"></strong>
        <div class="astraeus-actions">
          <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
          <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
          <button type="button" data-zoom="fit">Fit</button>
          <button type="button" data-zoom="close">Close</button>
        </div>
      </div>
      <div class="astraeus-stage">
        <canvas tabindex="0" aria-label="Drag to pan. Scroll, pinch, or use plus and minus to zoom. Arrow keys pan."></canvas>
        <span class="astraeus-scale" aria-label="Display scale"><span></span></span>
      </div>
      <div class="astraeus-caption">
        <output aria-live="polite"></output>
        <a href="#native-interior-cut">Inspect internal structures at native 18 µm</a>
      </div>
    </dialog>`;

  const dialog=section.querySelector('dialog');
  const title=dialog.querySelector('strong');
  const canvas=dialog.querySelector('canvas');
  const context=canvas.getContext('2d',{alpha:false});
  const scale=dialog.querySelector('.astraeus-scale');
  const caption=dialog.querySelector('output');
  const cache=new Map();
  const inFlight=new Map();
  const failed=new Set();
  const pointers=new Map();
  let preview,current,factor,centerX,centerY,frame=0,lastOpener;
  const viewport=new ResizeObserver(()=>schedule());
  viewport.observe(canvas);

  const fitFactor=()=>Math.min(canvas.clientWidth/width,canvas.clientHeight/height);
  function fit() {
    factor=fitFactor();
    centerX=width/2;
    centerY=height/2;
    schedule();
  }

  function zoom(scaleBy,px=canvas.clientWidth/2,py=canvas.clientHeight/2) {
    const next=Math.max(fitFactor(),Math.min(2**16,factor*scaleBy));
    centerX+=(px-canvas.clientWidth/2)*(1/factor-1/next);
    centerY+=(py-canvas.clientHeight/2)*(1/factor-1/next);
    factor=next;
    schedule();
  }

  function schedule() {
    if(dialog.open&&!frame) frame=requestAnimationFrame(draw);
  }

  function tile(step,x,y) {
    const path=`${current}/${step}/${x}-${y}.webp`;
    const saved=cache.get(path);
    if(saved) {
      cache.delete(path);
      cache.set(path,saved);
      return saved;
    }
    if(inFlight.has(path)||failed.has(path)||inFlight.size>=6) return null;
    const image=new Image();
    inFlight.set(path,image);
    image.onload=()=>{
      if(inFlight.get(path)!==image) return;
      inFlight.delete(path);
      cache.set(path,image);
      while(cache.size>30) cache.delete(cache.keys().next().value);
      schedule();
    };
    image.onerror=()=>{
      if(inFlight.get(path)!==image) return;
      inFlight.delete(path);
      failed.add(path);
      schedule();
    };
    image.src=new URL(path,artwork).href;
    return null;
  }

  function paint(image,left,top,width,height,w,h) {
    const x0=Math.max(0,-left), x1=Math.min(width,w-left);
    const y0=Math.max(0,-top), y1=Math.min(height,h-top);
    if(x1<=x0||y1<=y0) return;
    const sx=image.naturalWidth/width, sy=image.naturalHeight/height;
    context.drawImage(image,x0*sx,y0*sy,(x1-x0)*sx,(y1-y0)*sy,left+x0,top+y0,x1-x0,y1-y0);
  }

  function draw() {
    frame=0;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h) return;
    const dpr=Math.min(devicePixelRatio||1,2);
    const rw=Math.round(w*dpr),rh=Math.round(h*dpr);
    if(canvas.width!==rw||canvas.height!==rh) {
      canvas.width=rw;
      canvas.height=rh;
    }
    centerX=Math.max(0,Math.min(width,centerX));
    centerY=Math.max(0,Math.min(height,centerY));
    const left=w/2-centerX*factor;
    const top=h/2-centerY*factor;
    context.setTransform(rw/w,0,0,rh/h,0,0);
    context.fillStyle='#ebf2f7';
    context.fillRect(0,0,w,h);
    context.imageSmoothingEnabled=factor*dpr<1;
    if(preview.complete&&preview.naturalWidth) paint(preview,left,top,width*factor,height*factor,w,h);
    const step=Math.max(1,Math.min(8,2**Math.floor(Math.log2(1/(factor*dpr)))));
    const span=tileSize*step;
    const x0=Math.max(0,Math.floor(-left/(factor*span)));
    const y0=Math.max(0,Math.floor(-top/(factor*span)));
    const x1=Math.min(Math.ceil(width/span),Math.ceil((w-left)/(factor*span)));
    const y1=Math.min(Math.ceil(height/span),Math.ceil((h-top)/(factor*span)));
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
      const image=tile(step,x,y);
      if(!image) continue;
      const tx=x*span,ty=y*span;
      paint(image,left+tx*factor,top+ty*factor,
        Math.min(image.naturalWidth*step,width-tx)*factor,
        Math.min(image.naturalHeight*step,height-ty)*factor,w,h);
    }
    // All views occupy 1456 plate pixels vertically. The source rasters use
    // 2600 px at front/reverse and 2526 px at oblique, at 2600 / size px/mm.
    const oblique=centerX>=1560&&centerX<3120;
    const pxPerMM=factor*(2600/current)*1456/(oblique?2526:2600);
    const mm=shortScale(Math.min(140,w*.3)/pxPerMM);
    scale.style.width=`${mm*pxPerMM}px`;
    const text=scaleText(mm);
    scale.firstElementChild.textContent=text;
    scale.setAttribute('aria-label',`${oblique?'Oblique':'Front or reverse'} scale bar ${text}`);
    const statement=factor*dpr>=1?'Native plate pixels · enlarged':`Detail level · 1:${step} source sampling`;
    if(caption.value!==statement) caption.value=statement;
  }

  function releaseTiles() {
    for(const image of inFlight.values()) {
      image.onload=image.onerror=null;
      image.removeAttribute('src');
    }
    inFlight.clear();
    cache.clear();
    failed.clear();
  }

  section.addEventListener('click',event=>{
    const opener=event.target.closest('[data-plate]');
    if(!opener) return;
    lastOpener=opener;
    current=Number(opener.dataset.plate);
    preview=opener.querySelector('img');
    preview.decode().then(schedule).catch(()=>{});
    title.textContent=cases[current].label;
    dialog.showModal();
    fit();
    canvas.focus({preventScroll:true});
  });
  dialog.addEventListener('close',()=>{
    releaseTiles();
    pointers.clear();
    cancelAnimationFrame(frame);
    frame=0;
    canvas.width=canvas.height=1;
    lastOpener?.focus({preventScroll:true});
  });
  dialog.querySelector('a').addEventListener('click',()=>dialog.close());
  dialog.querySelector('[data-zoom=close]').addEventListener('click',()=>dialog.close());
  dialog.querySelector('[data-zoom=fit]').addEventListener('click',fit);
  dialog.querySelector('[data-zoom=in]').addEventListener('click',()=>zoom(1.65));
  dialog.querySelector('[data-zoom=out]').addEventListener('click',()=>zoom(1/1.65));
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    const delta=event.deltaMode===1?event.deltaY*16:event.deltaY;
    zoom(Math.exp(-Math.max(-120,Math.min(120,delta))*.004),event.offsetX,event.offsetY);
  },{passive:false});
  canvas.addEventListener('dblclick',event=>zoom(2,event.offsetX,event.offsetY));
  canvas.addEventListener('keydown',event=>{
    if(!['+','=','-','0','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if(event.key==='0') fit();
    else if(event.key==='-'||event.key==='+'||event.key==='=') zoom(event.key==='-'?1/1.65:1.65);
    else {
      const shift=40/factor;
      if(event.key==='ArrowLeft') centerX-=shift;
      if(event.key==='ArrowRight') centerX+=shift;
      if(event.key==='ArrowUp') centerY-=shift;
      if(event.key==='ArrowDown') centerY+=shift;
      schedule();
    }
  });
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||pointers.size>=2) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,[event.clientX,event.clientY]);
  });
  canvas.addEventListener('pointermove',event=>{
    const before=pointers.get(event.pointerId);
    if(!before) return;
    const after=[event.clientX,event.clientY];
    pointers.set(event.pointerId,after);
    const other=[...pointers].find(([id])=>id!==event.pointerId)?.[1];
    if(other) {
      const previous=Math.hypot(before[0]-other[0],before[1]-other[1]);
      const next=Math.hypot(after[0]-other[0],after[1]-other[1]);
      const rect=canvas.getBoundingClientRect();
      if(previous>0&&next>0) zoom(next/previous,(after[0]+other[0])/2-rect.left,(after[1]+other[1])/2-rect.top);
    }
    const gain=other?0.5:1;
    centerX-=(after[0]-before[0])*gain/factor;
    centerY-=(after[1]-before[1])*gain/factor;
    schedule();
  });
  canvas.addEventListener('lostpointercapture',event=>pointers.delete(event.pointerId));
}
