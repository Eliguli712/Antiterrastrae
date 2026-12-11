const variables=[
 ['temperature_2m','°C','气温','Temperature','Temperatur','Θερμοκρασία'],
 ['relative_humidity_2m','%','相对湿度','Relative humidity','Relative Luftfeuchte','Σχετικὴ ὑγρασία'],
 ['surface_pressure','hPa','地面气压','Surface pressure','Bodendruck','Ἐπιφανειακὴ πίεση'],
 ['precipitation','mm','降水量','Precipitation','Niederschlag','Ὑετός'],
 ['wind_speed_10m','km/h','风速（10 米）','Wind speed (10 m)','Windgeschwindigkeit (10 m)','Ταχύτης ἀνέμου (10 m)'],
 ['wind_direction_10m','°','风向（来向）','Wind from','Wind aus','Διεύθυνση προελεύσεως ἀνέμου'],
];
const copy={
 en:['Current weather','Map coordinates','Fetching current model conditions…','Weather service unavailable.','Refresh','Latest model interval','10 m winds and other conditions from Open-Meteo’s weather models.'],
 zh:['实时天气','地图坐标','正在获取当前模式天气…','天气服务暂不可用。','刷新','最新模式时次','风场与其他天气条件来自 Open-Meteo 数值天气模式。'],
 de:['Aktuelles Wetter','Kartenkoordinaten','Aktuelle Modellwerte werden geladen…','Wetterdienst nicht verfügbar.','Aktualisieren','Aktuelles Modellintervall','Wind und weitere Wetterwerte aus den Modellen von Open-Meteo.'],
 el:['Τρέχων καιρός','Συντεταγμένες χάρτου','Φόρτωση δεδομένων καιροῦ…','Ἡ ὑπηρεσία καιροῦ δὲν εἶναι διαθέσιμη.','Ἀνανέωση','Τελευταῖο διάστημα μοντέλου','Ἄνεμοι καὶ λοιπὲς συνθῆκες ἀπὸ τὰ μοντέλα τοῦ Open-Meteo.'],
};
const indices={zh:2,en:3,de:4,el:5};
const el=(name,text)=>Object.assign(document.createElement(name),{textContent:text});

export function weatherURL({latitude,longitude}){
 const url=new URL('https://api.open-meteo.com/v1/forecast');
 url.search=new URLSearchParams({
  latitude:latitude.toFixed(4),longitude:longitude.toFixed(4),
  current:variables.map(([key])=>key).join(','),timezone:'UTC',cell_selection:'nearest',forecast_days:'1',
 });
 return url;
}

export function mountModernWeather(container,{getPoint,getLanguage,isModern}){
 const details=el('details',''),summary=el('summary',''),coordinates=el('p','');
 const status=el('p',''),fields=el('dl',''),refresh=el('button',''),note=el('p','');
 details.open=true;
 status.setAttribute('role','status');
 fields.className='weather-fields';
 refresh.type='button';
 const source=el('a','Open-Meteo');
 source.href='https://open-meteo.com/en/docs';
 details.append(summary,coordinates,status,fields,refresh,note,source);
 container.append(details);
 let request,reading,key,timestamp,timer,phase='idle';

 function paint(){
  container.hidden=!isModern();
  const language=getLanguage(),labels=copy[language]??copy.en;
  summary.textContent=labels[0];refresh.textContent=labels[4];note.textContent=labels[6];
  const point=getPoint();
  const format=new Intl.NumberFormat(language,{maximumFractionDigits:2});
  coordinates.textContent=labels[1]+' · '+format.format(point.latitude)+'°, '+format.format(point.longitude)+'°';
  fields.replaceChildren();
  status.textContent=phase==='pending'?labels[2]:phase==='error'?labels[3]:'';
  if(!reading)return;
  status.textContent=labels[5]+' · '+reading.time.replace('T',' ')+' UTC';
  for(const [metric,unit,...names] of variables){
   const value=reading[metric];
   if(Number.isFinite(value))fields.append(el('dt',names[(indices[language]??3)-2]),el('dd',format.format(value)+' '+unit));
  }
 }
 async function load(force=false){
  if(!isModern()||!details.open){paint();return;}
  const url=weatherURL(getPoint()), query=url.search;
  if(!force&&key===query&&(phase==='pending'||reading&&Date.now()-timestamp<5*60_000)){paint();return;}
  request?.abort();
  const signal=AbortSignal.timeout(12_000);
  const controller=new AbortController();request=controller;
  const abort=()=>controller.abort();
  signal.addEventListener('abort',abort,{once:true});
  key=query;reading=null;phase='pending';paint();
  try{
   const response=await fetch(url,{signal:controller.signal});
   if(!response.ok)throw Error(String(response.status));
   const {current}=await response.json();
   if(typeof current?.time!=='string')throw Error('Missing weather conditions');
   if(request===controller){reading=current;timestamp=Date.now();phase='ready';}
  }catch{
   if(request===controller)phase='error';
  }finally{
   signal.removeEventListener('abort',abort);
   if(request===controller)paint();
  }
 }
 function sync({open=false}={}){
  if(open&&isModern())details.open=true;
  if(!isModern()){
   request?.abort();request=null;key=null;reading=null;phase='idle';
  }
  clearTimeout(timer);
  if(isModern()&&details.open){
   const query=weatherURL(getPoint()).search;
   if(key!==query){
    request?.abort();request=null;key=null;reading=null;phase='idle';
   }
   timer=setTimeout(load,250);
  }
  paint();
 }
 details.addEventListener('toggle',()=>sync());
 refresh.addEventListener('click',()=>load(true));
 setInterval(()=>{if(!document.hidden)sync();},60_000);
 return {sync};
}
