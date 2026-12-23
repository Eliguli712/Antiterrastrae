// Reference GLB, measurements, evidence maps and print volume stay independent.
const messages={
 zh:['滤食假说','原始附肢','附肢特写','投放浮游生物','暂停滤食','继续滤食','来流','捕获','入口','滤食模型参考近缘类群 Pahvantia 的双排刚毛。博氏棘帕温特虾仅发现一块中央头甲。色彩、活动和放大的食物颗粒均为假说演示。','展开','拢集','转送','此视图显示原始模型。','研究依据'],
 en:['Filter feeding','Original limbs','See appendages','Release plankton','Pause feeding','Resume feeding','Flow','Caught','Ingested','The paired rows of bristles are based on Pahvantia. Only the central shield of A. boardmani is known. Colours, movement and enlarged plankton illustrate a hypothesis.','Opening','Sweeping','Transfer','This view shows the original model.','Evidence'],
 de:['Filtration','Original','Anhänge im Detail','Plankton freisetzen','Filtration anhalten','Weiterfiltern','Strömung','Gefangen','Aufgenommen','Die doppelten Borstenreihen orientieren sich an Pahvantia. Von A. boardmani ist nur der zentrale Kopfschild bekannt. Färbung, Bewegung und vergrößertes Plankton zeigen eine mögliche Rekonstruktion.','Öffnen','Filtern','Übergabe','Diese Ansicht zeigt das Originalmodell.','Quelle'],
 it:['Filtrazione','Appendici originali','Primo piano','Libera il plancton','Sospendi','Riprendi','Corrente','Catture','Ingerite','Le doppie file di setole si ispirano a Pahvantia. Di A. boardmani si conosce solo lo scudo centrale. Colori, movimento e plancton ingrandito illustrano un’ipotesi.','Apertura','Raccolta','Trasferimento','Questa vista mostra il modello originale.','Fonte'],
 el:['Διήθηση','Αρχικά άκρα','Κοντινή προβολή','Πρόσθεσε πλαγκτόν','Παύση','Συνέχεια','Ροή','Σύλληψη','Κατάποση','Οι διπλές σειρές τριχιδίων βασίζονται στο γένος Pahvantia. Από το A. boardmani γνωρίζουμε μόνο την κεντρική ασπίδα. Τα χρώματα, η κίνηση και το μεγεθυμένο πλαγκτόν απεικονίζουν μια υπόθεση.','Άνοιγμα','Συλλογή','Μεταφορά','Αυτή η προβολή δείχνει το αρχικό μοντέλο.','Πηγή']
};
export function feedingPanel(view,actions){
 const panel=document.createElement('div');panel.id='feeding';
 panel.innerHTML=`<div class="feed-row"><div class="feed-choice"><button id="feed-on"></button><button id="feed-ref"></button></div>
  <button id="feed-zoom"></button><button id="feed-burst"></button><button id="feed-stop"></button>
  <label><span id="feed-flow-label"></span><input type="range" id="feed-flow" min="0.4" max="1.8" step="0.1" value="1"><output for="feed-flow">1.0×</output></label></div>
  <div class="feed-note"><span></span> <a href="https://www.nature.com/articles/s41467-018-06229-7" target="_blank" rel="noopener"></a></div>`;
 view.after(panel);
 const meter=document.createElement('div');meter.id='feed-meter';
 meter.innerHTML='<span id="feeding-phase"></span><span><span id="caught"></span> <b>0</b></span><span><span id="eaten"></span> <b>0</b></span>';
 view.appendChild(meter);
 const style=document.createElement('style');
 style.textContent=`
 #feeding{max-width:1240px;margin:0 auto;padding:15px 16px;border-bottom:1px solid #173c43;font:14px/1.5 system-ui,sans-serif;color:#c5e4e4}
 #feeding .feed-row,#feeding label,#feeding .feed-choice{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
 #feeding button{font:inherit;line-height:1.25;color:inherit;border:1px solid #41616a;background:#0a202c;border-radius:9px;min-height:42px;padding:7px 13px;cursor:pointer}
 #feeding button:hover{border-color:#9ae4d6}
 #feeding button:disabled{opacity:.5;cursor:default}
 #feeding .feed-choice{gap:0;flex-wrap:nowrap;max-width:100%}
 #feeding .feed-choice button:first-child{border-radius:9px 0 0 9px}
 #feeding .feed-choice button:last-child{border-radius:0 9px 9px 0}
 #feeding button[aria-pressed=true]{color:#06222b;background:#a9e6d6;border-color:#a9e6d6}
 #feeding #feed-burst:not(:disabled){color:#ffcf83;border-color:#bb8b4f}
 #feeding label{margin-left:auto;min-height:40px;font-variant-numeric:tabular-nums}
 #feeding input{width:clamp(95px,11vw,165px);accent-color:#a9e6d6}
 #feeding .feed-note{color:#a0bec8;font-size:13px;margin-top:9px;max-width:100ch}
 #feed-meter:not([hidden]){display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;position:absolute;bottom:14px;left:14px;background:#051a26db;padding:7px 12px;border:1px solid #8cbbba44;border-radius:10px;color:#dbf0ef;font:13px/1.35 system-ui;pointer-events:none;max-width:calc(100% - 180px)}
 #feed-meter b{color:#ffca80;font-variant-numeric:tabular-nums}
 #feeding-phase{color:#a9e6d6}
 #view:has(#readout:not(:empty)) #feed-meter{bottom:70px}
 @media(max-width:670px){#feeding label{margin-left:0}#feed-meter:not([hidden]){font-size:12px;left:10px;bottom:8px;max-width:calc(100% - 140px);gap:4px 9px;padding:5px 9px}#feeding-phase{flex-basis:100%}#feeding button{font-size:13px;padding:7px 9px}}
 @media(max-width:400px){#feed-meter:not([hidden]){max-width:46%}#feed-meter>span{width:100%}}
 `;document.head.append(style);
 const $=id=>document.getElementById(id);
 const flow=$('feed-flow');
 flow.oninput=()=>panel.querySelector('output').textContent=Number(flow.value).toFixed(1)+'×';
 $('feed-on').onclick=()=>{if(!active)actions.focus()};
 $('feed-ref').onclick=()=>{if(active)actions.toggle()};
 $('feed-zoom').onclick=actions.focus;
 $('feed-burst').onclick=actions.release;
 $('feed-stop').onclick=actions.pause;
 let fullLabel, closeUp=false, language=messages.en, active, paused, allowed=true, stage=0;
 function translate(lang){
   language=messages[lang.split('-')[0]]||messages.en;
   fullLabel=({zh:'全身',de:'Ganzansicht',el:'Ολόκληρο ζώο',it:'Figura intera'})[lang.split('-')[0]]||'Whole animal';
   for(const [key,i] of Object.entries({'feed-on':0,'feed-ref':1,'feed-zoom':2,'feed-burst':3,'feed-flow-label':6,caught:7,eaten:8}))$(key).textContent=language[i];
   panel.querySelector('a').textContent=language[14];render();
 }
 function render(){
   $('feed-zoom').textContent=closeUp&&active?fullLabel:language[2];
   $('feed-on').setAttribute('aria-pressed',!!active);$('feed-ref').setAttribute('aria-pressed',!active);
   $('feed-burst').disabled=$('feed-stop').disabled=!active;
   $('feed-stop').textContent=language[paused?5:4];
   $('feeding-phase').textContent=language[stage+10];
   panel.querySelector('.feed-note span').textContent=(allowed?'':language[13]+' ')+language[9];
   meter.hidden=!active;
 }
 const html=document.documentElement;
 translate(new URLSearchParams(location.search).get('lang')||html.lang||'en');
 new MutationObserver(()=>translate(html.lang)).observe(html,{attributes:true,attributeFilter:['lang']});
 return {view(v){closeUp=v==='feed';render()},flow:()=>+flow.value,sync(on,stop,ok){active=on;paused=stop;allowed=ok;render()},
  update(stats,time){
    const phase=(time*1.88+.15*Math.sin(.87*time))%(2*Math.PI);
    const next=phase<1.7||phase>5.2?0:phase<3.8?1:2;
    if(stage!==next){stage=next;$('feeding-phase').textContent=language[10+stage]}
    for(const [id,key] of [['caught','captured'],['eaten','intake']]){
      const v=$(id).nextElementSibling, value=String(stats[key]);
      if(v.textContent!==value)v.textContent=value;
    }
  }
 };
}
