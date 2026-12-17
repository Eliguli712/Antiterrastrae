// Spoken equivalents for historical and Japanese glyphs in a Mandarin context.
// The editor and the saved source text always retain the author's exact spelling.
export const readHan = s => s.replace(/䯖/g,'郎').replace(/岻/g,'迟')
  .replace(/辺境/g,'边境').replace(/幾百/g,'几百').replace(/居処/g,'居处')
  .replace(/重層/g,'重层').replace(/鏡塔残響/g,'镜塔残响').replace(/氷澈/g,'冰澈');
export function literary(text,phones){
 for(const m of text.matchAll(/重层|城塞|几百|星間|重巒|重峦|何故|行交|長夜|长夜/gu)){
  const i=[...text.slice(0,m.index)].length;
  const word={'重层':['chong2','ceng2'],'城塞':['cheng2','sai4'],'几百':['ji2','bai3'],'星間':['xing1','jian1'],'重巒':['chong2','luan2'],'重峦':['chong2','luan2'],'何故':['he2','gu4'],'行交':['xing2','jiao1'],'長夜':['chang2','ye4'],'长夜':['chang2','ye4']}[m[0]];
  phones.splice(i,2,...word);
 }
 return phones
}
