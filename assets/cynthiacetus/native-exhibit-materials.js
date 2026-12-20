import {lapisMaterial} from './stellar.js';
import {anatomyRegion,boneRamps,fittingColours} from './ray-anatomy-palette.js';

const rampSize=256;
const doubleSide=2;
const studioFinishes={
  metal:{color:0xc9d5df,metalness:1,roughness:.15},
  opal:{color:0xb5d1d7,metalness:.33,roughness:.18,ior:1.52,iridescence:1,
    iridescenceIOR:1.31,iridescenceThicknessRange:[145,420]},
};

function makeRamp(colour,stops) {
  const colours=stops.map(hex=>colour.clone().set(hex));
  const values=new Uint8Array(rampSize*3);
  for (let i=0;i<rampSize;i++) {
    const scaled=i*(colours.length-1)/(rampSize-1);
    const stop=Math.min(Math.floor(scaled),colours.length-2);
    colour.copy(colours[stop]).lerp(colours[stop+1],scaled-stop);
    const offset=i*3;
    values[offset]=Math.round(colour.r*255);
    values[offset+1]=Math.round(colour.g*255);
    values[offset+2]=Math.round(colour.b*255);
  }
  return values;
}

function sampleColours({position,region,bindMatrix},bounds,midline,ramp,BufferAttribute) {
  // In the ray exhibit's oriented mount X = −source Y, Y = source Z,
  // and Z = −source X. Keep these coordinates fixed to the bind pose.
  const {elements}=bindMatrix;
  const spine=region==='spine', limbs=region==='limbs';
  const row=spine?1:limbs?0:2;
  const sign=spine||limbs?-1:1;
  const min=spine?-bounds.max.y:bounds.min.z;
  const max=spine?-bounds.min.y:bounds.max.z;
  const span=limbs?Math.max(Math.abs(bounds.max.x-midline),Math.abs(bounds.min.x-midline)):max-min;
  const multiplier=span>0?(rampSize-1)/span:0;
  const px=sign*elements[row], py=sign*elements[row+4], pz=sign*elements[row+8];
  const offset=sign*elements[row+12]+(limbs?midline:-min);
  const values=new Uint8Array(position.count*3);
  for (let index=0;index<position.count;index++) {
    let distance=px*position.getX(index)+py*position.getY(index)+pz*position.getZ(index)+offset;
    if (limbs) distance=Math.abs(distance);
    const sample=3*Math.max(0,Math.min(rampSize-1,Math.round(distance*multiplier)));
    const dest=index*3;
    values[dest]=ramp[sample];
    values[dest+1]=ramp[sample+1];
    values[dest+2]=ramp[sample+2];
  }
  return new BufferAttribute(values,3,true);
}

export function createNativeExhibitMaterials(model) {
  // model-viewer 4.1.0 exposes the live scene used for the assembly controls.
  const sceneSlot=Object.getOwnPropertySymbols(model).find(key=>key.description==='scene');
  const scene=model[sceneSlot];
  const graph=scene?.currentGLTF?.scene;
  if (!graph) throw new Error('The native Cynthiacetus assembly is unavailable.');
  scene.updateMatrixWorld(true);
  const rawFromWorld=graph.matrixWorld.clone().invert();
  const entries=[], regionRanges=new Map();
  let verticalMin=Infinity, verticalMax=-Infinity, triangles=0;
  graph.traverse(mesh=>{
    if (!mesh.isMesh) return;
    const {geometry}=mesh;
    const position=geometry.getAttribute('position');
    const region=anatomyRegion(mesh.name);
    const bindMatrix=mesh.matrixWorld.clone().premultiply(rawFromWorld);
    const bone=Object.hasOwn(boneRamps,region);
    const original=mesh.material;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const worldBox=geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    verticalMin=Math.min(verticalMin,worldBox.min.y);
    verticalMax=Math.max(verticalMax,worldBox.max.y);
    if (bone) {
      const rawBox=geometry.boundingBox.clone().applyMatrix4(bindMatrix);
      const range=regionRanges.get(region);
      if (range) range.union(rawBox);
      else regionRanges.set(region,rawBox);
    }
    triangles+=(geometry.index?.count??position.count)/3;
    entries.push({mesh,position,region,bindMatrix,bone,original,originalColour:geometry.getAttribute('color')});
  });
  const indexed=entries.find(({mesh})=>mesh.geometry.index);
  if (!indexed) throw new Error('The Cynthiacetus mesh has no indexed surface.');
  const BufferAttribute=indexed.mesh.geometry.index.constructor;
  const source=indexed.original;
  const colour=(Array.isArray(source)?source[0]:source).color.clone();
  const ramps=Object.fromEntries(Object.entries(boneRamps).map(([region,stops])=>[region,makeRamp(colour,stops)]));
  const spine=regionRanges.get('spine');
  const midline=spine?(spine.min.x+spine.max.x)*.5:0;
  const clippedSources=new Map(), anatomyFinishes=new Map(), studioMaterials=new Map();
  const uniforms={nativeSectionHeight:{value:0},nativeSectionSide:{value:0}};
  const adaptive={value:1};
  let finish='source', section='full', request=0;

  function addSection(material) {
    // Evaluate the section after all node, morph and skin transformations.
    // The plane stays at its exhibition height as the jaw and spine move.
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='varying float vNativeSectionY;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vNativeSectionY = (modelMatrix * vec4(transformed, 1.0)).y;'
      );
      shader.fragmentShader='uniform float nativeSectionHeight;\n uniform float nativeSectionSide;\n varying float vNativeSectionY;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n if ((vNativeSectionY - nativeSectionHeight) * nativeSectionSide < 0.0) discard;'
      );
    };
    material.customProgramCacheKey=()=>'cynthiacetus-native-section-v1';
    return material;
  }

  function clippedSource(sourceMaterial) {
    if (!clippedSources.has(sourceMaterial)) clippedSources.set(sourceMaterial,addSection(sourceMaterial.clone()));
    return clippedSources.get(sourceMaterial);
  }

  function anatomyFinish({region,bone,original}) {
    if (anatomyFinishes.has(region)) return anatomyFinishes.get(region);
    const sourceMaterial=Array.isArray(original)?original[0]:original;
    const material=sourceMaterial.clone();
    for (const key of ['map','aoMap','lightMap','emissiveMap','bumpMap','normalMap','displacementMap','roughnessMap','metalnessMap','alphaMap']) {
      material[key]=null;
    }
    material.color.set(bone?'#ffffff':fittingColours[region]);
    material.emissive?.set(0);
    material.vertexColors=bone;
    material.roughness=bone ? .58 : .48;
    material.metalness=bone ? 0 : .16;
    material.side=doubleSide;
    anatomyFinishes.set(region,addSection(material));
    return material;
  }

  function applyMaterials(updateColours) {
    const studio=studioMaterials.get(finish);
    for (const entry of entries) {
      const {mesh,bone,original,originalColour,region}=entry;
      if (finish==='anatomy') {
        if (bone && updateColours) {
          entry.colours??=sampleColours(entry,regionRanges.get(region),midline,ramps[region],BufferAttribute);
          mesh.geometry.setAttribute('color',entry.colours);
        }
        const anatomy=anatomyFinish(entry);
        mesh.material=Array.isArray(original)?original.map(()=>anatomy):anatomy;
      } else {
        if (bone && updateColours) {
          if (originalColour) mesh.geometry.setAttribute('color',originalColour);
          else mesh.geometry.deleteAttribute('color');
        }
        if (studio) mesh.material=Array.isArray(original)?original.map(()=>studio):studio;
        else if (section==='full') mesh.material=original;
        else mesh.material=Array.isArray(original)?original.map(clippedSource):clippedSource(original);
      }
    }
  }

  function setMaterial(value) {
    const current=++request;
    function apply() {
      if (request!==current || value===finish) return;
      finish=value;
      applyMaterials(true);
      scene.queueRender();
    }
    if (value==='lapis' && !studioMaterials.has(value)) {
      // Use the existing material class, so the light viewer does not pull in
      // the separate path tracer or duplicate the source vertex attributes.
      const m=(Array.isArray(source)?source[0]:source).clone();
      m.color.set(0x659cda);m.metalness=.44;m.roughness=.24;m.side=doubleSide;
      m.map=null;m.vertexColors=false;m.emissive?.set(0x010719);
      studioMaterials.set(value,lapisMaterial(addSection(m),adaptive));
    }
    if (Object.hasOwn(studioFinishes,value) && !studioMaterials.has(value)) {
      return import('./ray-engine.js?v=20261214').then(({MeshPhysicalMaterial})=>{
        if (request!==current) return;
        studioMaterials.set(value, addSection(new MeshPhysicalMaterial({
          ...studioFinishes[value], side:doubleSide,
        })));
        apply();
      });
    }
    apply();
  }

  function setSection(mode,level) {
    const wasFull=section==='full';
    section=mode;
    uniforms.nativeSectionHeight.value=verticalMin+(verticalMax-verticalMin)*Math.max(0,Math.min(1,level));
    uniforms.nativeSectionSide.value=mode==='above'?1:mode==='below'?-1:0;
    if (finish==='source' && wasFull!==(mode==='full')) applyMaterials(false);
    scene.queueRender();
  }

  return {
    setMaterial,setSection,setAdaptive(v){adaptive.value=+v;scene.queueRender()},
    stats:{meshes:entries.length,triangles},
  };
}
