// Per-page metadata applies to the production mirror. No hidden or redirected pages are added.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const host='https://liveorca.com';
const pages=JSON.parse(readFileSync(new URL('pages.json',import.meta.url),'utf8'));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cetaceanTerms='Cetacea whales toothed whales Odontoceti odontocetes dolphins orcas echolocation 鯨類 鲸类 齿鲸';
const game=[{terms:cetaceanTerms,title:'Antiterrastrae · anti-terra-strae · 泛地引航 · 中新世古鲸 | Miocene whales',url:'https://antiterrastrae.app/',image:'https://antiterrastrae.app/game53/awakening.jpg',cat:'GAME'},{title:'中新世全球海图 · Miocene ocean chart',url:'https://antiterrastrae.app/chart',image:'https://antiterrastrae.app/game53/chart.jpg',cat:'GAME'}];
game.push({title:'Antiterrastrae · 离岸潮行 溯源而歌 · Non-anthropocentric intelligence and cetacean civilisation',url:'https://antiterrastrae.app/story',image:'https://antiterrastrae.app/game53/inner-sea.jpg',cat:'GAME'});
game.push({terms:cetaceanTerms,title:'Antiterrastrae · Field guide to toothed whales',url:'https://antiterrastrae.app/field-guide',image:'https://antiterrastrae.app/game53/pelagic.jpg',cat:'GAME'});
const titleCount=new Map();
for(const x of pages)titleCount.set(x.title,(titleCount.get(x.title)||0)+1);
for(const p of pages){
 if(titleCount.get(p.title)>1)p.title+=' · '+p.route.split('/').pop().replaceAll('-',' ');
 if(p.route==='/CetaceanPhylogeny/atlas'||p.route==='/antiterrastrae')p.terms=cetaceanTerms;
 p.url=host+p.route;p.image=host+'/assets/previews/'+p.key+'.jpg';
}
export function discover(out){
 const cat=join(out,'catalogue.html');
 const cards=game.concat(pages.filter(x=>x.route!=='/catalogue').sort((a,b)=>Number(b.route==='/special-projects/speech')-Number(a.route==='/special-projects/speech')));
 const grid=cards.map(p=>`<a href="${esc(p.url)}" data-search-terms="${esc(p.terms||'')}"><img width="1200" height="630" loading="lazy" src="${p.image}" alt="${esc(p.title)}"><small>${p.cat}</small><strong>${esc(p.title)}</strong></a>`).join('\n');
 writeFileSync(cat,`<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LiveOrca · 图像索引 / Visual Index</title><meta name="description" content="搜索 LiveOrca 各项研究、语音拟合、Antiterrastrae 游戏与古海图。Browse the projects, publications and interactive exhibits.">
<style>*{box-sizing:border-box}body{background:#f7f8f5;color:#0a2e39;margin:5vw;font:16px/1.55 system-ui}a{color:inherit;text-decoration:none}header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin:24px 0 38px}h1{font:400 clamp(34px,5vw,80px) Georgia;margin:0}input{max-width:100%;font:inherit;background:transparent;color:inherit;border:0;border-bottom:1px solid #345a64;padding:12px 0;border-radius:0;width:360px}main{display:grid;gap:40px 24px;grid-template-columns:repeat(auto-fit,minmax(min(310px,100%),1fr))}img{width:100%;height:auto;aspect-ratio:1200/630;object-fit:cover;background:#001828}small{display:block;color:#326568;letter-spacing:.14em;font-size:11px;margin:12px 0 5px}strong{font:24px/1.2 Georgia,serif;overflow-wrap:anywhere}a:hover strong{text-decoration:underline}</style></head>
<body><a href="/">LiveOrca　↖</a><header><h1>图像索引</h1><input id="catalogue-search" type="search" placeholder="搜索页面、研究或语言" aria-label="搜索页面"><a id="google-search" target="_blank" rel="noopener noreferrer nofollow" hidden>Google ↗</a></header><p role="status">${cards.length} 个页面</p><main>${grid}</main>
<script src="/assets/portfolio-search.js" defer></script></body></html>`);
 const sitemap=join(out,'live-sitemap.xml');
 let xml=readFileSync(sitemap,'utf8').replace('<urlset ','<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" ');
 for(const p of pages){
  const file=join(out,p.file);if(!existsSync(file)||!existsSync(join(out,'assets/previews',p.key+'.jpg')))throw Error('Missing page asset '+p.route);
  const src=readFileSync(file,'utf8');let pos=src.search(/<\/head\s*>/i);if(pos<0)pos=src.search(/<style[ >]/i);if(pos<0)throw Error('No head '+p.file);
  let head=src.slice(0,pos).replace(/<link\s[^>]*?rel\s*=\s*["'](?:canonical|image_src)["'][^>]*>/gi,'')
   .replace(/<meta\s[^>]*?(?:property|name)\s*=\s*["'](?:og:(?:image(?::[\w_]+)?|url|title|description)|twitter:(?:image(?::[\w_]+)?|card|title|description))["'][^>]*>/gi,'')
   .replace(/<title[^>]*>[\s\S]*?<\/title>/i,'<title>'+esc(p.title)+'</title>');
  // Mirror the page's own summary, retaining any escaped punctuation and language.
  const field=/\bname\s*=\s*["']description["']/i;
  let summary=head.match(/<meta\s[^>]*?\bname\s*=\s*["']description["'][^>]*>/i)?.[0];
  if(p.description){
   if(summary)head=head.replace(summary,'');
   summary='<meta name="description" content="'+esc(p.description)+'">';
   head+='\n'+summary;
  }
  if(summary)head+='\n'+summary.replace(field,'property="og:description"')+summary.replace(field,'name="twitter:description"');
  if(!/\bproperty\s*=\s*["']og:type["']/i.test(head))head+='<meta property="og:type" content="website">';
  const image=p.image;
  head+='\n<link rel="canonical" href="'+esc(p.url)+'"><link rel="image_src" href="'+image+'"><meta property="og:url" content="'+esc(p.url)+'"><meta property="og:title" content="'+esc(p.title)+'"><meta property="og:image" content="'+image+'"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="'+esc(p.title)+'"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="'+image+'"><meta name="twitter:title" content="'+esc(p.title)+'">\n';
  if(!/name=["']robots/i.test(head))head+='<meta name="robots" content="index,follow,max-image-preview:large">\n';
  let body=src.slice(pos);
  if(p.route==='/'||p.route==='/special-projects/speech')body=body.replace(/<\/body>/i,'<a style="display:block;text-align:center;padding:22px;color:inherit;font:14px system-ui" href="/catalogue">LiveOrca　·　图像索引 / Visual index ↗</a></body>');
  writeFileSync(file,head+body);
  const loc='<loc>'+esc(p.url)+'</loc>',tag='<image:image><image:loc>'+image+'</image:loc></image:image>';
  let matched=false;
  xml=xml.replace(/<url>[\s\S]*?<\/url>/g,z=>{if(!z.includes(loc))return z;matched=true;return z.replace('</url>',tag+'</url>')});
  if(!matched)xml=xml.replace('</urlset>','  <url>'+loc+tag+'</url>\n</urlset>');
 }
 writeFileSync(sitemap,xml);
}
