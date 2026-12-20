import {refine} from './great-white-jaw-refine.js';
self.onmessage=({data:{p,f,anchors,level}})=>{
 const result=refine(p,f,anchors,level);
 self.postMessage(result,[result.points.buffer,result.faces.buffer,result.normals.buffer]);
};
