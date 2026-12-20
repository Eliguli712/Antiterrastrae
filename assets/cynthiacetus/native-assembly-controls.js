const words = {
  scheme:['Assembly scheme','Montageschema','Σχέδιο συναρμολόγησης','装配方案'],
  complete:['Complete assembly','Gesamte Baugruppe','Πλήρης συναρμολόγηση','完整装配'],
  metal:['Metal-core transport modules','Transportmodule mit Metallkern','Μονάδες μεταφοράς με μεταλλικό πυρήνα','金属芯运输模块'],
  pla:['All-PLA print groups','Voll-PLA-Druckgruppen','Ομάδες εκτύπωσης εξ ολοκλήρου PLA','全 PLA 打印分组'],
  component:['Visible group','Sichtbare Gruppe','Ορατή ομάδα','显示组'],
  all:['All parts','Alle Teile','Όλα τα εξαρτήματα','全部部件'],
  partCount:['{visible} of {total} meshes visible','{visible} von {total} Netzen sichtbar','Ορατά πλέγματα {visible} από {total}','显示 {visible} / {total} 个网格部件'],
  paper:['Assembly paper','Montageaufsatz','Άρθρο συναρμολόγησης','装配论文'],
  pack:['All-PLA print pack','Voll-PLA-Druckpaket','Πακέτο εκτύπωσης PLA','全 PLA 打印包'],
  atlas:['Interactive block atlas','Interaktiver Baugruppenatlas','Διαδραστικός άτλαντας συναρμολόγησης','动态分块装配图谱'],
  phase:['Motion phase','Bewegungsphase','Φάση κίνησης','运动相位'],
  drag:['Drag to pose','Zum Einstellen ziehen','Σύρετε για ρύθμιση στάσης','拖动调整姿态'],
  orbit:['Drag to orbit','Zum Drehen ziehen','Σύρετε για περιστροφή','拖动旋转视角'],
  caps:['Apply paper joint caps','Gelenkgrenzen des Aufsatzes anwenden','Εφαρμογή ορίων άρθρωσης του άρθρου','应用论文关节限幅'],
  capsHint:['Sagittal replay uses the paper’s 4° trunk / 6° locomotor caps and the individual archived hinge stops.','Die sagittale Wiedergabe verwendet die Grenzwerte von 4° im Rumpf und 6° im Bewegungsmodul sowie die archivierten Anschläge.','Η οβελιαία κίνηση εφαρμόζει όρια 4° στον κορμό και 6° στο κινητήριο τμήμα, μαζί με τους αρχειακούς αναστολείς.','矢状面回放应用论文的躯干 4°、运动模块 6° 限幅，并结合归档的各关节止挡。'],
  metalHint:['The metal-core grouping follows the three transport modules and their J1/J2 interfaces on the shared V4 geometry.','Die Metallkern-Ansicht ordnet die gemeinsame V4-Geometrie den drei Transportmodulen und ihren Schnittstellen J1/J2 zu.','Η μεταλλική διαμόρφωση ομαδοποιεί τη γεωμετρία V4 στις τρεις μονάδες μεταφοράς και τις συνδέσεις J1/J2.','金属芯视图按论文中的三个运输模块和 J1/J2 接口对同一 V4 几何分组。'],
  plaHint:['The all-PLA view groups the native meshes by the print pack’s spine segments, ribs and fitting blocks.','Die Voll-PLA-Ansicht gruppiert die Originalnetze nach Wirbelsäulensegmenten, Rippen und Beschlägen des Druckpakets.','Η προβολή PLA ομαδοποιεί τα αρχικά πλέγματα στα τμήματα της σπονδυλικής στήλης, των πλευρών και των συνδέσμων.','全 PLA 视图按打印包中的脊柱节段、肋骨和连接件分组。'],
};

function element(tag,text) {
  const result=document.createElement(tag);
  if (text) result.textContent=text;
  return result;
}

function option(select,value,text) {
  const node=element('option',text);
  node.value=value;
  select.append(node);
}

function labeled(control,text) {
  const label=element('label');
  label.append(element('span',text),control);
  return label;
}

function link(label,url) {
  const anchor=element('a',label);
  anchor.href=url;
  return anchor;
}

export async function createAssemblyControls({model, toolbar, controls, region, language, format, text, onSelection}) {
  const request=await fetch(new URL('./assembly-options-v4.json',import.meta.url));
  if (!request.ok) throw new Error('Cynthiacetus assembly options could not load.');
  const data=await request.json();
  if (data.meshes.length!==401 || data.spineJoints.length!==24) throw new Error('Unexpected Cynthiacetus assembly index.');
  const t=key=>words[key][language];
  const shell=element('div'), selectors=element('div'), choices=element('select'), selection=element('select');
  shell.className='native-assembly';
  selectors.className='native-assembly-options';
  choices.id='assembly-scheme';
  selection.id='assembly-group';
  option(choices,'all',t('complete'));
  option(choices,'metal',t('metal'));
  option(choices,'pla',t('pla'));
  const notes=element('p'), geometryState=element('span');
  const atlasURL=new URL('./atlas/blocks.html',import.meta.url);
  atlasURL.searchParams.set('lang',language===3?'zh':'en');
  const atlas=link(t('atlas'),atlasURL);
  atlas.id='cynthiacetus-atlas';
  choices.addEventListener('change',()=>{
    atlasURL.searchParams.set('version',choices.value==='metal'?'metal':'pla');
    atlas.href=atlasURL;
  });
  selectors.append(labeled(choices,t('scheme')),labeled(selection,t('component')),geometryState,
    link(t('paper'),data.assemblyPaper),link(t('pack'),data.printPack),atlas);
  shell.append(selectors,notes);
  toolbar.after(shell);

  const motion=controls.querySelector('#model-animation');
  const play=controls.querySelector('#model-play');
  const phase=element('input'), caps=element('input'), drag=element('button',t('drag'));
  phase.type='range'; phase.min='0'; phase.max='1000'; phase.value='0'; phase.id='native-motion-phase';
  caps.type='checkbox'; caps.checked=true; caps.id='native-motion-caps';
  caps.title=t('capsHint');
  drag.type='button'; drag.id='native-motion-drag'; drag.setAttribute('aria-pressed','false');
  const phaseLabel=labeled(phase,t('phase')), capsLabel=labeled(caps,t('caps'));
  phaseLabel.className='native-phase';
  controls.append(phaseLabel,drag,capsLabel);
  const orbitAction=model.getAttribute('touch-action') || 'pan-y';
  let scene, matched=[], jointNodes=[], spineLinks=[], clipActive=false, playing=false, dragging=false, pointer;
  let requestFrame=0, previousFrame=null, version=0, phaseFraction=0;
  const spineName=Array.from(motion.options).find(item=>item.value.startsWith('spine wave'))?.value;

  function refreshGroups() {
    const scheme=choices.value;
    const groups=scheme==='metal'?data.modules:scheme==='pla'?data.groups:{};
    selection.replaceChildren();
    option(selection,'all',t('all'));
    for (const [id,value] of Object.entries(groups)) option(selection,id,id+' · '+value.title);
    selection.disabled=scheme==='all';
    notes.textContent=scheme==='all'?'':t(scheme==='metal'?'metalHint':'plaHint');
    notes.hidden=scheme==='all';
    refreshVisible();
  }

  function refreshVisible() {
    const key=selection.value;
    const criterion=choices.value==='metal'?'module':'group';
    const ids=key==='all' || !key?null:new Set(data.meshes.filter(item=>item[criterion]===key).map(item=>item.mesh));
    for (const [part,node] of matched) node.visible=!ids || ids.has(part.mesh);
    scene?.queueRender();
    const count=ids?.size ?? data.meshes.length;
    geometryState.textContent=t('partCount').replace('{visible}',format.format(count)).replace('{total}',format.format(data.meshes.length));
    model.dataset.visibleParts=String(count);
    onSelection(ids);
  }

  function setDisabled() {
    const ready=Boolean(scene && model.loaded);
    play.disabled=!ready || !clipActive;
    phase.disabled=!ready || !clipActive;
    drag.disabled=!ready;
    caps.disabled=!ready || motion.value!==spineName;
  }

  function onLoad() {
    const sceneSlot=Object.getOwnPropertySymbols(model).find(key=>key.description==='scene');
    scene=sceneSlot?model[sceneSlot]:null;
    const graph=scene?.currentGLTF?.scene;
    if (!graph) throw new Error('The pinned V4 viewer did not expose a loaded assembly scene.');
    const nodes=new Map();
    graph.traverse(node=>{ if (node.isMesh) nodes.set(node.name,node); });
    matched=data.meshes.map(part=>[part,nodes.get(part.name)]).filter(([,node])=>node);
    if (matched.length!==401) throw new Error('The V4 assembly mesh-name mapping is incomplete.');
    jointNodes=data.spineJoints.map(joint=>{
      const node=graph.getObjectByName('JOINT_'+joint.id);
      if (!node) throw new Error('A V4 spine joint is missing.');
      const regionCap=Number(joint.id.slice(1))<=8?4:6;
      return {node, positive:Math.min(joint.romPositive,joint.discCap,regionCap),
        negative:Math.min(joint.romNegative,joint.discCap,regionCap)};
    });
    // Preserve the V4 bind pose. Loose mount pieces share their vertebra's
    // rest-space transform, including the rigid sleeves around the hind limbs.
    scene.updateMatrixWorld(true);
    const vertebrae=new Map(),ribPins=new Map();
    for(const [name,node] of nodes) {
      const spine=/^B\d+_((?:T|C|L|Ca)\d+)$/.exec(name);
      if(spine)vertebrae.set(spine[1],node);
      const pin=/^PIN_rib_.*_(B\d+)-(C\d+|T\d+)$/.exec(name);
      if(pin)ribPins.set(pin[1],pin[2]);
    }
    spineLinks=[];
    let arches=0,pelvis=0,ribs=0;
    for(const [p,part] of matched){
      let key;
      if(p.group==='CHEVRONS'){
        key='Ca'+((Number(p.name.slice(1,4))-132)/2);
        arches++;
      }else if(p.group==='C4L'||p.group==='C4R'){
        key='L17';
        pelvis++;
      }else if(p.group.startsWith('RIBS')){
        // V4 has asymmetric rib mounts. The named pin takes precedence over
        // rib numbering. Left rib 1 is the sole unpinned rib in this assembly.
        const id=p.name.match(/B\d{3}/)?.[0];
        key=ribPins.get(id)??('T'+p.name.match(/_Rib_(\d+)/)?.[1]);
        ribs++;
      }else continue;
      const carrier=vertebrae.get(key);
      if(!carrier)throw new Error('Missing spine carrier for '+p.name);
      const offset=carrier.matrixWorld.clone().invert().multiply(part.matrixWorld);
      spineLinks.push({carrier,part,offset,tmp:offset.clone()});
    }
    model.dataset.boundTailElements=String(arches);
    model.dataset.boundPelvicElements=String(pelvis);
    model.dataset.boundRibElements=String(ribs);
    model.dataset.boundSpineJoints=String(jointNodes.length);
    refreshVisible();
    selectClip();
  }

  function limitSagittalRotation() {
    if (!caps.checked || motion.value!==spineName) return;
    for (const {node,positive,negative} of jointNodes) {
      const q=node.quaternion;
      const radius=Math.hypot(q.x,q.y,q.z);
      if (!radius) continue;
      const angle=2*Math.atan2(radius,q.w);
      const cap=(q.x>=0?positive:negative)*Math.PI/180;
      if (angle<=cap) continue;
      const factor=Math.sin(cap/2)/radius;
      q.set(q.x*factor,q.y*factor,q.z*factor,Math.cos(cap/2));
    }
    scene?.queueRender();
  }

  function syncSpineAttachments(){
    if(!spineLinks.length)return;
    scene.updateMatrixWorld(true);
    for(const {part,carrier,offset,tmp} of spineLinks){
      tmp.copy(part.parent.matrixWorld).invert().multiply(carrier.matrixWorld).multiply(offset);
      tmp.decompose(part.position,part.quaternion,part.scale);
      part.updateMatrix();part.updateMatrixWorld(true);
    }
    scene.queueRender();
  }

  function applyPhase(fraction) {
    if (!clipActive) return;
    phaseFraction=Math.max(0,Math.min(1,fraction));
    phase.value=String(Math.round(1000*phaseFraction));
    model.currentTime=phaseFraction*model.duration;
    limitSagittalRotation();
    syncSpineAttachments();
    model.dataset.motionPhase=phaseFraction.toFixed(4);
  }

  function suspend() {
    playing=false;
    if (requestFrame) cancelAnimationFrame(requestFrame);
    requestFrame=0;
    previousFrame=null;
    play.textContent=text.play;
  }

  function animate(time) {
    if (!playing) return;
    if (previousFrame!==null) {
      applyPhase((phaseFraction+Math.min(.1,(time-previousFrame)/1000)/model.duration)%1);
    }
    previousFrame=time;
    requestFrame=requestAnimationFrame(animate);
  }

  async function selectClip() {
    const selectionVersion=++version;
    suspend();
    model.pause();
    clipActive=false;
    setDisabled();
    model.animationCrossfadeDuration=0;
    model.animationName=motion.value;
    await model.updateComplete;
    if (selectionVersion!==version || !scene) return;
    clipActive=Boolean(motion.value && model.duration>0);
    if (clipActive) applyPhase(0);
    else {
      phaseFraction=0;
      phase.value='0';
      model.currentTime=0;
      syncSpineAttachments();
      model.dataset.motionPhase='0.0000';
    }
    setDisabled();
  }

  function toggleDrag() {
    dragging=!dragging;
    drag.setAttribute('aria-pressed',String(dragging));
    drag.textContent=t(dragging?'orbit':'drag');
    region.classList.toggle('pose-drag',dragging);
    if (dragging) {
      if (!clipActive && spineName) { motion.value=spineName; void selectClip(); }
      suspend();
      model.removeAttribute('camera-controls');
      model.setAttribute('touch-action','none');
    } else {
      model.setAttribute('camera-controls','');
      model.setAttribute('touch-action',orbitAction);
      pointer=null;
    }
  }

  choices.addEventListener('change',refreshGroups);
  selection.addEventListener('change',refreshVisible);
  motion.addEventListener('change',selectClip);
  play.addEventListener('click',()=>{
    if (!clipActive) return;
    if (playing) { suspend(); return; }
    playing=true;
    play.textContent=text.pause;
    requestFrame=requestAnimationFrame(animate);
  });
  phase.addEventListener('input',()=>{
    suspend();
    applyPhase(Number(phase.value)/1000);
  });
  caps.addEventListener('change',()=>applyPhase(phaseFraction));
  drag.addEventListener('click',toggleDrag);
  region.addEventListener('pointerdown',event=>{
    if (!dragging || model.hidden || !clipActive || event.button!==0) return;
    suspend();
    event.preventDefault();
    pointer={id:event.pointerId,x:event.clientX,phase:phaseFraction};
    region.setPointerCapture(event.pointerId);
  });
  region.addEventListener('pointermove',event=>{
    if (event.pointerId!==pointer?.id) return;
    const dx=(event.clientX-pointer.x)/Math.max(160,region.clientWidth*.8);
    applyPhase(pointer.phase+dx);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    region.addEventListener(type,event=>{ if (event.pointerId===pointer?.id) pointer=null; });
  }
  refreshGroups();
  setDisabled();
  return {onLoad,suspend};
}
