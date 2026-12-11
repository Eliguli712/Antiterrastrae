const translation={
 en:['Holocene field constraints · ±10 m','Tested against independent Dutch stratigraphic limiting samples. The whole inferred signed-height interval lies within 10 m of coeval water level and excludes zero.','The regional fit uses nearby dated sea-level index points. Its reference points come from separate 5 km blocks. This exploratory test has one shallow-water sample.','Site region','Calibrated years BP','Lowland','Shallow water','Correct / scored / reference cases','Download validation records','Study'],
 zh:['全新世地层约束 · ±10 米','用荷兰的独立地层限值样本验证。样本相对同期水位的有符号高度区间全部落在 ±10 米内，并排除零。','区域拟合用邻近的测年海平面指标点。参考水位使用独立的 5 公里分块。本轮探索性验证含一个浅水样本。','地区','校正年代（BP）','低地','浅水','判对数 / 有预测数 / 参考样本数','下载验证记录','原始研究'],
 de:['Holozäne Feldbelege · ±10 m','Stratigraphische Grenzproben aus den Niederlanden dienen als unabhängige Prüfdaten. Das gesamte Höhenintervall liegt innerhalb von 10 m des gleichzeitigen Wasserspiegels und schließt null aus.','Die regionale Anpassung nutzt datierte Meeresspiegelindikatoren. Referenzpunkte stammen aus getrennten 5-km-Blöcken. Die explorative Prüfung umfasst eine Flachwasserprobe.','Region','Kalibrierte Jahre BP','Tiefland','Flachwasser','Richtig / bewertet / Referenzfälle','Prüfdaten herunterladen','Studie'],
 el:['Ὁλοκαινικὰ δεδομένα πεδίου · ±10 μ.','Ἀνεξάρτητα στρωματογραφικὰ δείγματα ἀπὸ τὶς Κάτω Χῶρες. Τὸ διάστημα ὑψομέτρου βρίσκεται ἐντὸς ±10 μ. ἀπὸ τὴ σύγχρονη στάθμη ὕδατος καὶ ἀποκλείει τὸ μηδέν.','Ἡ περιφερειακὴ προσαρμογὴ χρησιμοποιεῖ χρονολογημένους δείκτες στάθμης. Τὰ σημεῖα ἀναφορᾶς προέρχονται ἀπὸ χωριστὰ τετράγωνα 5 χλμ. Ὁ ἔλεγχος περιλαμβάνει ἕνα δεῖγμα ῥηχοῦ ὕδατος.','Περιοχή','Βαθμονομημένα ἔτη BP','Χαμηλὴ ξηρά','Ῥηχὰ ὕδατα','Ὀρθὰ / ἀξιολογημένα / ἀναφορᾶς','Λῆψη δεδομένων ἐλέγχου','Μελέτη'],
};
const coralText={
 en:(records,sites)=>`WALIS has ${records} dated in-growth coral records at ${sites} coordinates from the Last Interglacial, with complete indicative-depth intervals in the −10 to 0 m band. These rows are available in the download and were not used in the Dutch fit.`,
 zh:(records,sites)=>`WALIS 收录末次间冰期 ${sites} 处坐标的 ${records} 条原位生长珊瑚测年。资料给出的指示水深区间完整落在 −10 至 0 米之间。记录随验证文件提供，独立于荷兰拟合。`,
 de:(records,sites)=>`WALIS umfasst ${records} datierte Korallenproben in Wachstumsstellung an ${sites} Koordinaten aus der letzten Warmzeit. Die Tiefenintervalle liegen innerhalb von −10 bis 0 m. Diese Daten sind in der Download-Datei enthalten und flossen nicht in die niederländische Anpassung ein.`,
 el:(records,sites)=>`Στὸ WALIS περιλαμβάνονται ${records} χρονολογημένα κοράλλια σὲ θέση αὐξήσεως ἀπὸ ${sites} θέσεις τῆς τελευταίας μεσοπαγετώδους περιόδου. Τὰ διαστήματα βάθους κυμαίνονται ἀπὸ −10 ἕως 0 μ. Τὰ δεδομένα περιλαμβάνονται στὸ ἀρχεῖο λήψεως.`,
};
const url=new URL('./data/paleomap/holocene-shore-benchmark.json',import.meta.url);
const element=(type,text)=>Object.assign(document.createElement(type),{textContent:text});
const row=(cellType,values)=>{
 const result=element('tr','');
 result.append(...values.map(value=>element(cellType,value)));
 return result;
};

export function mountHoloceneValidation(host,getLanguage){
 let report;
 const paint=()=>{
  if(!report)return;
  const [title,scope,method,region,age,land,water,countsLabel,downloadLabel,studyLabel]=translation[getLanguage()]??translation.en;
  const count=entry=>[entry.correct,entry.scored,entry.reference].join(' / ');
  const details=element('details','');
  details.open=host.firstElementChild?.open??false;
  const table=element('table','');
  table.className='coastal-validation';
  const heading=element('thead',''),body=element('tbody','');
  heading.append(row('th',[region,age,land,water]));
  for(const batch of report.batches){
   body.append(row('td',[batch.region,batch.ageCalBP.join('–'),count(batch.counts.land),count(batch.counts.water)]));
  }
  table.append(element('caption',countsLabel),heading,body);
  const download=element('a',downloadLabel);download.href=url;download.download='';
  const study=element('a',studyLabel);study.href=report.source.paper;
  const links=element('p','');links.append(study,' · ',download,' · ',report.source.license);
  details.append(element('summary',title+' · '+land+' '+count(report.summary.land)+' · '+water+' '+count(report.summary.water)),
   element('p',scope),element('p',method),table,links);
  const coral=report.lastInterglacialReferences;
  if(coral){
   const cite=element('a','WALIS');cite.href=coral.source;
   const note=element('p',coralText[getLanguage()](coral.recordCount,coral.coordinateCount));
   note.append(' ',cite);
   details.append(note);
  }
  host.replaceChildren(details);
 }
 void fetch(url).then(response=>response.ok?response.json():null).then(data=>{report=data;paint();}).catch(()=>{});
 return paint;
}
