import {lang} from './atlas-ui.mjs';
const words=`海洋雪|Marine snow|Meeresschnee|Neve marina|Θαλάσσιο χιόνι
自适应|Adaptive|Adaptiv|Adattiva|Αυτόματα
流场|Flow maps|Strömungskarten|Mappe di flusso|Χάρτες ροής
关闭|Off|Aus|Off|Χωρίς
流速|Velocity|Geschwindigkeit|Velocità|Ταχύτητα
压差|Pressure|Druck|Pressione|Πίεση
湍动|Turbulence|Turbulenz|Turbolenza|Τύρβη
底栖观察|Seabed|Meeresboden|Fondale|Βυθός
全景|Overview|Übersicht|Panoramica|Επισκόπηση
从头甲中央凸起两侧寻找复眼。前肢试探沉积物，步足按波形交替前进。步态、眼色与觅食为复原假说。|Look for paired eyes beside the raised midline. Front limbs probe the sediment as the legs step in waves. Gait, eye colour and scavenging are hypothetical.|Die Augen liegen beidseits der erhöhten Kopfachse. Vordere Gliedmaßen tasten den Boden ab. Gang, Augenfarbe und Nahrungssuche sind hypothetisch.|Gli occhi affiancano il rilievo centrale. Le zampe anteriori sondano il sedimento. Andatura, colore degli occhi e ricerca del cibo sono ipotesi.|Τα μάτια βρίσκονται εκατέρωθεν του άξονα. Τα πρόσθια άκρα ερευνούν το ίζημα. Βάδισμα, χρώμα και αναζήτηση τροφής είναι υποθετικά.
纵切面模型。压差相对于来流，湍动用速度波动与来流之比估算。颜色仅供对比。|Modelled slice. Pressure is relative to inflow. Turbulence shows velocity fluctuations divided by inflow speed. Colours are illustrative.|Modellschnitt. Druck relativ zum Zustrom. Turbulenz zeigt Schwankungen im Verhältnis zur Anströmgeschwindigkeit. Farben zur Orientierung.|Sezione simulata. Pressione relativa al flusso in ingresso. Turbolenza stimata dal rapporto fra oscillazioni e velocità in ingresso. Colori indicativi.|Τομή μοντέλου. Πίεση ως προς την εισροή. Τύρβη από τις διακυμάνσεις ταχύτητας ως προς την εισροή. Ενδεικτικά χρώματα.
环境颗粒与放大浮游生物的相对数量。自适应会根据帧率降低上限。|Relative abundance of drifting particles and enlarged plankton. Adaptive mode reduces the limit at low frame rates.|Relative Dichte der Partikel und des vergrößerten Planktons. Adaptiver Modus reduziert die Zahl bei niedriger Bildrate.|Densità relativa delle particelle e del plancton ingrandito. La modalità adattiva riduce il limite se i fotogrammi rallentano.|Σχετική πυκνότητα σωματιδίων και μεγεθυμένου πλαγκτού. Η αυτόματη ρύθμιση μειώνει το όριο όταν πέφτει ο ρυθμός καρέ.
暂停步行|Pause walk|Anhalten|Pausa|Παύση
继续步行|Resume walk|Weiter|Riprendi|Συνέχεια`.split('\n').map(r=>r.split('|')[['zh','en','de','it','el'].indexOf(lang)]);
export function ecology(view,actions){
 const $=id=>document.getElementById(id);
 const panel=document.createElement('div');
 panel.id='ecology';
 const fields=['off','velocity','pressure','turbulence'];
 panel.innerHTML=`<div class="eco-row">
 <div id="map-buttons" role="group" aria-label="${words[2]}"><span>${words[2]}</span>${fields.map((m,i)=>'<button type="button" id="field-'+m+'">'+words[i+3]+'</button>').join('')}</div>
 <div class="bed-buttons"><button id="tri-zoom"></button><button id="tri-stop"></button></div>
 <label>${words[0]} <input id="snow-density" type="range" min="0" max="250" step="5" value="100" aria-describedby="snow-info"><output for="snow-density">100%</output></label>
 <label><input id="snow-auto" type="checkbox" checked>${words[1]}</label></div>
 <div class="eco-info" id="snow-info"></div>`;
 view.after(panel);
 const key=document.createElement('div');
 key.id='field-key';key.hidden=true;
 key.innerHTML='<strong></strong><div></div><span></span>';
 view.appendChild(key);
 const style=document.createElement('style');style.textContent=`
 #ecology{max-width:1240px;padding:12px 16px 14px;margin:auto;border-bottom:1px solid #234244;color:#b6e4e1;font:14px/1.45 system-ui}
 .eco-row,.eco-row div,.eco-row label{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
 .eco-row{column-gap:16px}.eco-row label{font-size:13px}
 #ecology button{font:inherit;cursor:pointer;color:#c9e2e5;border:1px solid #3e6872;background:#072432;padding:7px 12px;min-height:40px;border-radius:8px}
 #ecology button[aria-pressed=true]{color:#02212b;background:#a7edde;border-color:#a7edde}
 #ecology button:hover{border-color:#94e8ce}
 #tri-zoom i{color:inherit}#ecology input{accent-color:#99dac6}
 #ecology output{min-width:3.3em;font-variant-numeric:tabular-nums}
 .eco-info{font-size:13px;color:#9cbeca;margin-top:7px}.eco-info a{color:#9be5d4}
 #field-key{position:absolute;z-index:2;right:14px;top:15px;width:min(32%,208px);background:#00131fc9;color:white;border:1px solid #779ca644;border-radius:8px;padding:8px 12px;font:12px/1.4 system-ui;pointer-events:none}
 #field-key div{margin:6px auto 2px;height:7px;border-radius:4px;background:linear-gradient(90deg,#30257d,#3176ff 21%,#00f6ff 39%,#a5ff91 59%,#ffcc21 77%,#ff416e)}
 #field-key span{display:flex;justify-content:space-between;font:11px ui-monospace,monospace}
 #view[data-observe] #hint,#view[data-observe="seabed"] #feed-meter{display:none}
 #view[data-observe="seabed"] .lbl{visibility:hidden}
 @media(max-width:730px){#ecology{font-size:12px;padding:10px}.eco-row,.eco-row div{gap:5px}#ecology button{padding:6px 8px}
 #view[data-observe="field"] #tl{max-width:55%;left:10px}#field-key{font-size:11px;top:12px;padding:7px;width:36%;right:8px}
 #view[data-observe="field"] #plate-cap{display:none}#view[data-observe="field"] #plate .sp{font-size:14px}
 }`;document.head.appendChild(style);
 const snow=$('snow-density'),adaptive=$('snow-auto');
 let mode=0,bed=false,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,scale=1,elapsed=0,frames=0;
 const note=$('snow-info'),info=panel.querySelector('output');
 function density(){
   const requested=Number(snow.value),actual=Math.round(requested*(adaptive.checked?scale:1));
   info.textContent=actual+'%';actions.density(actual/100);
 }
 function render(){
   fields.forEach((f,i)=>$('field-'+f).setAttribute('aria-pressed',i===mode));
   $('tri-zoom').setAttribute('aria-pressed',bed);
   $('tri-zoom').innerHTML=bed?words[8]:words[7]+' · <i>Elrathia</i>';
   $('tri-stop').textContent=words[paused?13:12];
   $('tri-stop').hidden=!bed;
   if(bed||mode)view.dataset.observe=bed?'seabed':'field';else delete view.dataset.observe;
   key.hidden=!mode;
   if(mode){
    const [unit,...tick]=[[],['mm/s',0,9,'18+'],['Δ mPa','−60',0,'+60'],['I* %',0,17.5,'35+']][mode];
    key.querySelector('strong').textContent=words[3+mode]+' · '+unit;
    key.querySelector('span').innerHTML=tick.map(v=>'<b>'+v+'</b>').join('');
   }
   note.textContent=words[bed?9:mode?10:11];
   if(bed)note.innerHTML+=' <a href="https://www.uky.edu/KGS/education/Classroom/trilobite_head_shapes.pdf#page=2" target="_blank" rel="noopener">KGS</a> · <a href="https://scholarship.claremont.edu/pomona_fac_pub/107/" target="_blank" rel="noopener">Gaines &amp; Droser</a> · <a href="https://www.sciencedirect.com/science/article/pii/S2589004223015894" target="_blank" rel="noopener">iScience</a>';
 }
 function select(v){
   mode=Math.max(0,fields.indexOf(v));bed=v==='elrathia';
   render();actions.select(mode,bed);
 }
 fields.forEach(v=>$('field-'+v).onclick=()=>select(v));
 $('tri-zoom').onclick=()=>select(bed?'off':'elrathia');
 $('tri-stop').onclick=()=>{paused=!paused;render()};
 snow.oninput=density;adaptive.onchange=density;
 density();render();
 return {initial(){const v=new URLSearchParams(location.search).get('view');if(fields.includes(v)||v==='elrathia')select(v)},
  reset(v){if((v!=='field'&&mode)||(v!=='elrathia'&&bed)){mode=0;bed=false;render()}},
  mode:()=>mode,playing:()=>!paused,monitor(dt){
   if(!adaptive.checked||document.hidden)return;
   elapsed+=dt;frames++;
   if(elapsed<2)return;
   const old=scale,fps=frames/elapsed;
   scale=Math.max(.55,Math.min(1,scale+(fps<24?-.10:fps>39?.08:0)));
   elapsed=frames=0;if(old!==scale)density();
  }};
}
