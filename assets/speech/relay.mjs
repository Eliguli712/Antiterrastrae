const $=id=>document.getElementById(id);
const pick=$('pickFolder'),save=$('autoExport'),status=$('relayStatus');
let destination=null;
const note=(zh,en)=>{status.textContent=document.documentElement.lang.startsWith('zh')?zh:en};
$('script').addEventListener('keydown',e=>{
 if(e.isComposing||e.repeat||e.key!=='Enter'||!(e.metaKey||e.ctrlKey))return;
 e.preventDefault();$('speak').click()
});
if(window.showDirectoryPicker){
 pick.hidden=false;pick.onclick=async()=>{
  save.checked=false;
  try{destination=await showDirectoryPicker({mode:'readwrite',id:'voice-output'});$('dirLabel').hidden=false;status.textContent=destination.name}
  catch(e){if(e.name!=='AbortError')note('无法使用此目录。','Could not use this folder.')}
 }
}
$('shareSound').onclick=async()=>{
 const link=$('wavefile');
 if(!link.href?.startsWith('blob:'))return note('请先生成语音。','Generate speech first.');
 try{
  const file=new File([await (await fetch(link.href)).blob()],link.download,{type:'audio/wav'});
  if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});
  else{link.click();note('此浏览器已改用 WAV 下载。','This browser saved the WAV for sharing.')}
 }catch(e){if(e.name!=='AbortError')note('分享未完成，请使用 WAV 下载。','Could not share. Use the WAV download.')}
};
save.onchange=()=>{status.textContent=save.checked&&destination?destination.name:''};
addEventListener('liveorca-audio-ready',async({detail})=>{
 const dir=destination;
 if(!save.checked||!dir||!detail?.url.startsWith('blob:'+location.origin+'/'))return;
 try{
  const data=await (await fetch(detail.url)).blob();
  if(!save.checked||dir!==destination)return;
  const name='LiveOrca-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomUUID().slice(0,8)+'.wav';
  const f=await dir.getFileHandle(name,{create:true}),stream=await f.createWritable();
  await stream.write(data);await stream.close();status.textContent=dir.name+' / '+name
 }catch{save.checked=false;note('保存失败，自动保存已暂停。','Save failed. Automatic saving paused.')}
});
