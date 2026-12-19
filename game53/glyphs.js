// Fourteen hand-drawn signs. Shared by the original scene and the dive.
(()=>{
const paths=[
'M0 -6A4 6 0 1 1 0 6A4 6 0 1 1 0 -6M-3 0H3','M0 -6L5 5H-5Z',
'M0 -6V6M0 -4A5 4 0 1 0 0 4A5 4 0 1 0 0 -4','M0 -6V6M-5 -4Q-5 2 0 2T5 -4',
'M-5 -5H5M-3 0H3M-5 5H5','M-5 5H-2C-9 -9 9 -9 2 5H5',
'M-4 -6Q-1 -6 0 -1L4 6M0 -1L-4 6','M4 -6L-4 -1L3 1L-3 6',
'M0 -4v1M-4 3v1M4 3v1','M0 4v-1M-4 -3v-1M4 -3v-1',
'M0 -6V6M-5 -3Q0 4 5 -3M-5 4Q0 -3 5 4','M-6 0H6M0 -6V6M-3 -3H3V3H-3Z',
'M0 -6L5 5H-5ZM0 0V1','M0 -6Q0 0 5 0Q0 0 0 6Q0 0 -5 0Q0 0 0 -6'].map(d=>new Path2D(d));
globalThis.drawSeaGlyph=(g,i,x,y,size,angle,opacity)=>{
 g.save();g.translate(x,y);g.rotate(angle);g.scale(size/13,size/13);g.globalAlpha*=opacity;g.lineCap='round';g.lineWidth=1.16;g.stroke(paths[i%paths.length]);g.restore()
};
})();
