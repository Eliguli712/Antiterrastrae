const methods=Object.freeze({
 preferred:'指定译名',
 primary:'原始文献',
 lexical:'词义拟译',
 conventional:'中文通行名',
 phonetic:'音译暂名',
 uncertain:'旧译待考',
 specimen:'馆藏或未定标签',
});
const query=document.getElementById('name-query');
const basis=document.getElementById('name-basis');
const status=document.getElementById('name-status');
const table=document.getElementById('name-rows');
const clean=value=>value.normalize('NFKC').toLowerCase().replaceAll('_',' ').trim();
const requested=new URLSearchParams(location.search).get('q');
if(requested)query.value=requested;

function element(tag, text, className){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(className)node.className=className;
 return node;
}

function addLink(cell,text,url){
 if(!url)return;
 const link=element('a',text,'name-source');
 link.href=url;
 cell.append(link);
}

function renderRow(name){
 const row=element('tr');
 const label=element('td');
 if(name.tree)addLink(label,name.scientific,'./atlas.html?'+new URLSearchParams({lang:'zh',tree:name.tree,taxon:name.scientific}));
 else label.append(element('i',name.scientific));
 if(name.supplemental)label.append(element('small','补充分类条目'));
 const chinese=element('td',name.zh);
 if(name.genusLabel&&name.genusLabel!==name.zh)chinese.append(element('small','属名 · '+name.genusLabel));
 if(name.aliases.length)chinese.append(element('small','别名 · '+name.aliases.slice(0,3).join('、')));
 const meaning=element('td',name.note);
 meaning.append(element('small',methods[name.basis]));
 const source=element('td');
 addLink(source,'词源或用名出处',name.etymologySource);
 addLink(source,name.referenceScope||'命名文献索引',name.referenceURL);
 if(name.authority)source.append(element('small',name.authority));
 row.append(label,chinese,meaning,source);
 return row;
}

try{
 const response=await fetch('./data/nomenclature-zh.json');
 if(!response.ok)throw Error('nomenclature data');
 const {rows,supplemental}=await response.json();
 const entries=[...rows,...supplemental];
 for(const [key,label] of Object.entries(methods)){
  const option=element('option',label+' · '+entries.filter(row=>row.basis===key).length);
  option.value=key;basis.append(option);
 }
 for(const row of entries)row.search=clean([row.scientific,row.zh,row.genusLabel,...row.aliases].join(' '));
 const render=()=>{
  const term=clean(query.value);
  const matches=entries.filter(name=>(!basis.value||name.basis===basis.value)&&(!term||name.search.includes(term)));
  const body=document.createDocumentFragment();
  for(const name of matches)body.append(renderRow(name));
  table.replaceChildren(body);
  const additions=matches.filter(row=>row.supplemental).length;
  status.textContent='图谱 '+(matches.length-additions)+' / '+rows.length+' 条'+(additions?' · 补充 '+additions+' 条':'');
 };
 query.addEventListener('input',render);
 basis.addEventListener('change',render);
 render();
}catch{
 status.textContent='译名表未能加载。可使用上方链接下载完整 CSV。';
}
