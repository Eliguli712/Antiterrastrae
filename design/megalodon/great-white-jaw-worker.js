import {refine} from './great-white-jaw-refine.js?v=reference-colour-1';
self.onmessage=({data:{p,f,anchors,level,stress}})=>{
 const result=refine(p,f,anchors,level,stress);
 const transfers=[result.points.buffer,result.faces.buffer,result.normals.buffer];
 if(result.stress)transfers.push(result.stress.buffer);
 self.postMessage(result,transfers);
};
