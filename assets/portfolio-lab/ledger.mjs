const node=document.querySelector('#changes'),$=s=>node.querySelector(s),cn=document.documentElement.lang.startsWith('zh');
const locale=document.documentElement.lang.slice(0,2);
const titles={
 en:['Cambrian fossil collection','Giganimravus · revised plates and motion','Volumetric biosonar · tap to breathe','Cynthiacetus · section viewer','Bone architecture · topology lab','Speech · reading and transfer','Antiterrastrae · 泛地引航','Orca Gallery · 15 print files','Research CV'],
 zh:['寒武纪化石收藏','Giganimravus · 修订图版与骨架运动','容积声呐 · 点击换气','辛西娅鲸 · 实时剖面','骨组织 · 拓扑优化','语音 · 朗读与转交','泛地引航 · Antiterrastrae','虎鲸骨架 · 全套 15 份打印文件','研究简历'],
 de:['Kambrische Fossilien','Giganimravus · Tafeln und Bewegung','Biosonar · Atmung','Cynthiacetus · Schnitte','Knochenarchitektur · Topologie','Sprache · Vorlesen und Teilen','Antiterrastrae · 泛地引航','Orca-Galerie · 15 Druckdateien','Forschungslebenslauf'],
 el:['Απολιθώματα Καμβρίου','Giganimravus · Πίνακες και κίνηση','Βιοσόναρ · Αναπνοή','Cynthiacetus · Τομές','Οστική αρχιτεκτονική','Φωνή και κοινοποίηση','Antiterrastrae · 泛地引航','Όρκα · 15 αρχεία εκτύπωσης','Βιογραφικό']
};
const keys=['fossils','rig','breath','whale','bone','voice','game','print','cv'];
const tr=(en,zh)=>cn?zh:en;
async function setup(){
 const res=await fetch('/assets/portfolio-lab/releases.json',{cache:'no-cache'});if(!res.ok)throw Error();
 const {items,checks}=await res.json(),list=$('.changes-list'),counter=$('.unread');
 const count=()=>{let n=list.querySelectorAll('.new-label').length;counter.hidden=n===0;counter.textContent='NEW '+n};
 for(const {id,href,rev} of items){
  const link=document.createElement('a');link.href=id==='cv'&&!document.querySelector('#cv')?'#changes':href;
  link.textContent=(titles[locale]||titles.en)[keys.indexOf(id)]||id;
  let known=false;try{known=localStorage.getItem('liveorca.release.'+id)===rev}catch{}
  if(!known){const label=document.createElement('span');label.className='new-label';label.textContent='NEW';link.append(label)}
  link.onclick=()=>{try{localStorage.setItem('liveorca.release.'+id,rev)}catch{}link.querySelector('.new-label')?.remove();count()};
  list.append(link)
 }
 count();
 const field=$('.wire');if(!checks.length)return;
 field.innerHTML='<summary>SHA-256　/　'+tr('Verify a download','下载校验')+'</summary><span class="morse" aria-hidden="true"><b></b></span><select aria-label="File"></select><a class="download" download></a><code></code><button type="button" class="copy"></button><button type="button" class="verify"></button><input type="file" hidden><output role="status"></output><br><a href="/assets/portfolio-lab/SHA256SUMS.txt" download>SHA256SUMS.txt</a>';
 const select=$('select'),out=$('output'),file=$('input'),alphabet=['-----','.----','..---','...--','....-','.....','-....','--...','---..','----.','.-','-...','-.-.','-..','.','..-.'];
 checks.forEach((v,i)=>select.add(new Option(v.url.split('/').pop(),i)));
 const show=()=>{const v=checks[+select.value];$('code').textContent=v.sha;$('.download').href=v.url;$('.download').textContent=tr('Download','下载')+' · '+(v.size/1048576).toFixed(2)+' MiB';const dots=[...v.sha].map(c=>alphabet[parseInt(c,16)]).join(' ')+'   ';$('.morse b').textContent=dots.repeat(2);out.textContent='';file.value=''};
 select.onchange=show;show();
 $('.copy').textContent=tr('Copy SHA-256','复制校验码');$('.copy').onclick=async()=>{try{await navigator.clipboard.writeText($('code').textContent);out.textContent=tr('Copied','已复制')}catch{getSelection().selectAllChildren($('code'))}};
 $('.verify').textContent=tr('Check local file','校验本地文件');$('.verify').onclick=()=>file.click();
 file.onchange=async()=>{const f=file.files[0],v=checks[+select.value];if(!f)return;
  try{const ok=f.size===v.size&&[...new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()))].map(n=>n.toString(16).padStart(2,'0')).join('')===v.sha;
  if(v===checks[+select.value])out.textContent=ok?tr('Match','一致'):tr('Mismatch','不一致')}catch{out.textContent=tr('Could not read this file','无法读取文件')}};
}
setup().catch(()=>{$('.changes-list').textContent=tr('Release index unavailable','暂时无法读取更新清单')})

function openUpdates(){if(location.hash==='#changes')node.open=true}
openUpdates();addEventListener('hashchange',openUpdates);
