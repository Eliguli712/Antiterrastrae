// Binary occupancy experiments. All changes are discrete assignments, never blends.
import {sections} from './evolution-sections.mjs';
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function shorts(s){
  const b=bytes(s),v=new DataView(b.buffer);
  return Int16Array.from({length:b.length/2},(_,i)=>v.getInt16(i*2,true));
}
function unpack(s){
  const b=bytes(s);
  return Uint8Array.from({length:b.length*8},(_,i)=>(b[i>>3]>>(7-(i&7)))&1);
}
const cache=new Map();
export function readSection(kind,index,threshold=10362){
  const s=sections[kind],size=s.width*s.height;
  if(!Number.isInteger(index)||index<0||index>=s.levels.length)throw Error('切片序号越界');
  if(!cache.has(kind))cache.set(kind,s.type==='raw'?shorts(s.voxels):unpack(s.voxels));
  const raw=cache.get(kind).subarray(index*size,(index+1)*size);
  const mask=s.type==='raw'?Uint8Array.from(raw,x=>+(x>=threshold)):raw.slice();
  return {raw,mask,width:s.width,height:s.height,level:s.levels[index]};
}

// A vertex per occupied cell, an edge per 4-neighbour pair, a face for each
// completely occupied 2×2 block. beta1 = beta0 - (V-E+F), with open boundaries.
function geometry(w,h){
  const stride=w+2,visited=new Uint8Array((w+2)*(h+2)),stack=new Int32Array(w*h);
  return mask=>{
    let area=0,edges=0,faces=0,components=0;
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
      const k=(y+1)*stride+x+1;visited[k]=mask[i];
      if(mask[i]){
        area++;edges+=visited[k-1]+visited[k-stride];
        faces+=visited[k-1]&visited[k-stride]&visited[k-stride-1];
      }
    }
    function add(k){if(visited[k]){visited[k]=0;stack[used++]=k}}
    let used=0;
    for(let j=stride+1;j<visited.length-stride;j++){
      if(!visited[j])continue;
      components++;add(j);
      while(used){const t=stack[--used];add(t-1);add(t+1);add(t-stride);add(t+stride)}
    }
    return {area,components,holes:components-area+edges-faces,perimeter:4*area-2*edges};
  };
}
export function solveTopology(a,b,order='topology',axis='row'){
  const {width:w,height:h}=a;
  if(b.width!==w||b.height!==h||a.mask.length!==w*h||b.mask.length!==w*h)throw Error('端点网格必须一致');
  const diff=[];
  for(let t=0;t<w*h;t++){
    const i=axis==='row'?t:(t%h)*w+Math.floor(t/h);
    if(a.mask[i]!==b.mask[i])diff.push(i);
  }
  const n=Math.min(8,diff.length),count=1<<n,full=count-1;
  const edits=Array.from({length:n},(_,k)=>diff.slice(Math.floor(k*diff.length/n),Math.floor((k+1)*diff.length/n)));
  const state=code=>{
    const m=a.mask.slice();
    for(let j=0;j<n;j++)if(code&(1<<j))for(const i of edits[j])m[i]=b.mask[i];
    return m;
  };
  const measure=geometry(w,h),initial=measure(a.mask),goal=measure(b.mask);
  const margin=n?Math.ceil(diff.length/n):0;
  const lower=Math.max(0,Math.min(initial.area,goal.area)-margin);
  const upper=Math.min(w*h,Math.max(initial.area,goal.area)+margin);
  const graph=new Array(count);
  for(let m=full;m>=0;m--){
    const g=m===full?goal:m===0?initial:measure(state(m));
    const gap=Math.abs(g.components-goal.components)+Math.abs(g.holes-goal.holes);
    const score=order==='topology'?[gap,g.perimeter]:[g.perimeter,gap];
    const allowed=g.area>=lower&&g.area<=upper;
    const node=graph[m]={...g,score,allowed,total:0,best:0,cost:null,next:[],winners:[]};
    if(!allowed)continue;
    // Endpoints are fixed. Score each post-edit mask once, including B.
    if(m===full){node.cost=[0,0];node.total=node.best=1;continue}
    for(let j=0;j<n;j++){
      const to=m|(1<<j),q=graph[to];
      if(to===m||!q.total)continue;
      node.next.push(to);node.total+=q.total;
      const x=q.score[0]+q.cost[0],y=q.score[1]+q.cost[1];
      if(!node.cost||x<node.cost[0]||(x===node.cost[0]&&y<node.cost[1])){
        node.winners=[];node.best=0;node.cost=[x,y];
      }
      if(node.cost[0]===x&&node.cost[1]===y){node.winners.push(to);node.best+=q.best}
    }
  }
  // Exact unranking of all admissible paths or all tied minima in edit-ID order.
  function path(rank=1,optimal=true){
    let code=0;
    const steps=[0],field=optimal?'best':'total',branches=optimal?'winners':'next';
    if(!Number.isInteger(rank)||rank<1||rank>graph[0][field])throw RangeError('路径编号越界');
    while(code!==full){
      for(const next of graph[code][branches]){
        if(rank<=graph[next][field]){steps.push(next);code=next;break}
        rank-=graph[next][field];
      }
    }
    return steps;
  }
  return {graph,state,path,edits,lower,upper,order,axis,changed:diff.length,candidates:edits.reduce((p,_,i)=>p*(i+1),1)};
}
export function setupEvolutionLab(){installLab()}

const groups={
 micro:['微 CT','巨齿鲨牙齿 · 局部孔隙','Scanco 扫描。每格 18 µm，视野宽 1.44 mm。21 张相邻原始断面，阈值使用扫描仪原始数值。',0,20],
 tooth:['牙齿','巨齿鲨牙齿 · 断面','同一扫描的 13 张代表性断面。每 12 个体素取一个样本，每格 216 µm。',3,9],
 jaw:['下颌','虎鲸 · MSNUP C-301','比萨大学自然历史博物馆的装架扫描。剖切外表面后按闭合轮廓填充。可见轮廓与装架结构，无法分辨内部骨质。坐标为 1∶10 模型上的毫米数。',2,16]
};
function installLab(){
 const root=document.getElementById('evolution'),entry=document.createElement('button');
 entry.id='evolutionLab';entry.className='sliceAccess';entry.textContent='牙齿、下颌与微 CT　·　拓扑重组　↗';entry.setAttribute('aria-haspopup','dialog');
 root.querySelector('#crystal').after(entry);
 const d=document.createElement('dialog');d.id='topologyLab';d.setAttribute('aria-labelledby','tlHeading');
 d.innerHTML=`<button type="button" class="x" aria-label="返回演化树">×</button>
 <div class="era">MORPHOLOGY　 /　 03</div><h2 id="tlHeading">形态与拓扑</h2>
 <nav id="tlKinds"></nav><div class="tlUnder"><strong id="tlTitle"></strong><span>离散模型</span></div>
 <div class="tlFigures"><figure><canvas id="tlStart"></canvas><figcaption>初态 A</figcaption></figure>
 <figure><canvas id="tlResult"></canvas><figcaption id="tlPhase"></figcaption></figure>
 <figure><canvas id="tlEnd"></canvas><figcaption>末态 B</figcaption></figure></div>
 <div id="tlLegend"><i></i>保留　<b>＋</b> 新增　<em>−</em> 去除　<span>端点显示实测切面</span></div>
 <div class="tlStep"><button id="tlPrev" aria-label="上一步">−</button><input id="tlStep" type="range" min="0" value="0" aria-label="拓扑步骤"><button id="tlNext" aria-label="下一步">＋</button><button id="tlRun">逐步播放</button></div>
 <div id="tlNumbers" aria-live="polite"></div>
 <div class="tlControls"><label>初态 A<select id="tlA"></select></label><label>末态 B<select id="tlB"></select></label><label>编辑顺序分区<select id="tlAxis"><option value="row">横向分区</option><option value="column">纵向分区</option></select></label>
 <label>优化目标<select id="tlOrder"><option value="topology">连通与孔洞优先</option><option value="boundary">边界长度优先</option></select></label>
 <label id="tlThresholdBox">分割阈值<input type="number" step="1" min="-32768" max="32767" value="10362" id="tlThreshold"></label>
 <label>同代价最优路径<input type="number" min="1" value="1" id="tlRank"></label></div>
 <p id="tlSource"></p><p>初末态是不同空间位置的截面。中间步骤是可复算的结构假设，不能据此推断真实祖先或生物演化的先后。</p>
 <details><summary>路径和计算方法</summary><p id="tlProof"></p><p>将不同的格点按所选方向排序，划为最多 8 组。每步只把一组切换为末态的占据值，每组恰好改变一次。以四邻域计算连通分量和孔洞数，以暴露格边计周长。每步的拓扑偏差是这两个计数与目标值的绝对差之和。</p>
 <p>在面积约束内，动态规划按字典序先最小化首要指标的累计值，再用另一个指标打破平局。可按编号查看全部并列最优路径。有限空间只包含上述分组的单调编辑，不涵盖任意体素编辑。</p><p>MSNUP C-301 · Museo di Storia Naturale, Università di Pisa · G. Caneve, M. Merella, SimoneFarina77 · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>。此处为平面截取的衍生轮廓，适用相同许可。</p></details>
 <div id="evoHistology"></div>`;
 document.body.append(d);
 const el=k=>d.querySelector('#tl'+k),put=(k,t)=>el(k).textContent=t;
 let kind,a,b,sol,steps,timer;
 const shade=(c,w,h,mask,raw,reference)=>{
  c.width=w;c.height=h;const g=c.getContext('2d'),pix=g.createImageData(w,h);
  for(let i=0;i<mask.length;i++){
   const grey=raw?Math.min(1,Math.max(0,(raw[i]+2500)/23500)):mask[i];
   const rgb=reference?mask[i]?(reference[i]?[140,212,212]:[255,187,87]):reference[i]?[123,95,191]:[4,19,31]:
    [6+grey*185,20+grey*209,31+grey*203];
   pix.data.set([...rgb,255],4*i);
  }
  g.putImageData(pix,0,0);
 };
 function stop(){clearInterval(timer);timer=null;put('Run','逐步播放')}
 function frame(i){
  i=Math.max(0,Math.min(steps.length-1,i));
  const code=steps[i],n=sol.graph[code];el('Step').value=i;
  el('Prev').disabled=!i;el('Next').disabled=i===steps.length-1;
  shade(el('Result'),a.width,a.height,sol.state(code),null,a.mask);
  put('Phase','第 '+i+' / '+(steps.length-1)+' 步');
  put('Numbers','连通分量 '+n.components+'　孔洞 '+n.holes+'　边界 '+n.perimeter+' 格边　占据 '+n.area+' 格');
  d.dataset.step=i;d.dataset.state=code;
 }
 function showPath(){
  stop();const root=sol.graph[0];el('Rank').max=root.best;el('Rank').disabled=root.best===1;
  const rank=Math.max(1,Math.min(root.best,Math.trunc(+el('Rank').value||1)));el('Rank').value=rank;
  steps=sol.path(rank);el('Step').max=steps.length-1;
  put('Proof','差异 '+sol.changed+' 格，允许占据 '+sol.lower+'–'+sol.upper+' 格。共 '+sol.candidates+' 种编辑次序，'+root.total+' 条可行，'+root.best+' 条同为最优。当前最优代价为 ('+root.cost.join(', ')+')。状态编号 '+steps.join(' → ')+'。');
  d.dataset.admissible=root.total;d.dataset.optima=root.best;frame(Math.floor(steps.length/2));
 }
 function solve(){
  stop();
  const u=el('Threshold'),th=Math.max(-32768,Math.min(32767,Math.trunc(u.value===''?10362:+u.value)));u.value=th;
  a=readSection(kind,+el('A').value,th);b=readSection(kind,+el('B').value,th);
  sol=solveTopology(a,b,el('Order').value,el('Axis').value);
  for(const [c,v] of [['Start',a],['End',b]])shade(el(c),v.width,v.height,v.mask,kind==='jaw'?null:v.raw);
  el('Rank').value=1;showPath();
 }
 const buttons={};
 function select(k){
  kind=k;d.dataset.kind=k;
  for(const id in buttons)buttons[id].setAttribute('aria-pressed',id===k);
  const [,title,copy,first,last]=groups[k];put('Title',title);put('Source',copy);
  el('ThresholdBox').hidden=k==='jaw';
  for(const [id,x] of [['A',first],['B',last]]){
   const e=el(id);e.replaceChildren();sections[k].levels.forEach((v,i)=>e.add(new Option(k==='jaw'?v+' mm':'层 '+v,i)));e.value=x;
  }
  solve();
 }
 for(const k in groups){const t=buttons[k]=document.createElement('button');t.textContent=groups[k][0];t.onclick=()=>select(k);t.dataset.kind=k;el('Kinds').append(t)}
 for(const k of ['A','B','Order','Axis','Threshold'])el(k).onchange=solve;
 el('Rank').onchange=showPath;el('Step').oninput=()=>{stop();frame(+el('Step').value)};
 for(const [id,dx] of [['Prev',-1],['Next',1]])el(id).onclick=()=>{stop();frame(+el('Step').value+dx)};
 el('Run').onclick=()=>{if(timer)return stop();frame(0);put('Run','暂停');timer=setInterval(()=>{const i=+el('Step').value+1;frame(i);if(i>=steps.length-1)stop()},620)};
 d.querySelector('.x').onclick=()=>d.close();d.addEventListener('close',stop);
 entry.onclick=()=>{if(!kind)select('micro');d.showModal();d.scrollTop=0};
}
