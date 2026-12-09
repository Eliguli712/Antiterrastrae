#!/usr/bin/env python3
from pathlib import Path
from collections import defaultdict
import json,re,hashlib,argparse
pa=argparse.ArgumentParser();pa.add_argument('--research',required=True);a=pa.parse_args()
ROOT=Path(__file__).resolve().parents[1];D=ROOT/'data';R=Path(a.research);C=ROOT/'content/research';C.mkdir(parents=True,exist_ok=True)
read=lambda p:json.loads(Path(p).read_text());write=lambda p,v:Path(p).write_text(json.dumps(v,ensure_ascii=False,separators=(',',':')))
norm=lambda s:re.sub(r'\s+',' ',str(s).replace('_',' ')).strip().lower()
P0=read(D/'taxon-profiles.json');P=P0['profiles'];cat=read(D/'catalogue.json');M=read(D/'manifest.json');S=read(D/'stratigraphy.json')
T=read(R/'pbdb_taxa.json')['records'];O=read(R/'pbdb_full_occurrences.json')['records'];byid={str(t['orig_no']):t for t in T};byname={norm(t['taxon_name']):t for t in T};byocc=defaultdict(list)
for o in O:byocc[norm(o.get('accepted_name'))].append(o)
def lineage(t):
 out=[];seen=set()
 while t and t['orig_no']not in seen:
  seen.add(t['orig_no']);item={'name':t.get('accepted_name')or t['taxon_name'],'rank':t.get('accepted_rank','source unit')}
  if not out or item['name']!=out[-1]['name']:out.append(item)
  t=byid.get(str(t.get('parent_no')))
 return list(reversed(out))
def stages(r,rank='age'):
 if not r or None in r:return []
 y,o=r;return [u['id']for u in sorted(S['units'],key=lambda u:-u['older'])if u['rank']==rank and (u['younger']<=y<u['older']if y==o else o>u['younger']and y<u['older'])]
for t in T:
 if t['taxon_name']!=t.get('accepted_name')or t.get('accepted_rank')not in ['species','genus','family','superfamily','subfamily','suborder','unranked clade']:continue
 k=norm(t['taxon_name'])
 if k not in P:
  cls=lineage(t);P[k]={'name':t['taxon_name'],'rank':t['accepted_rank'],'classification':cls,'family':next((x['name']for x in cls if x['rank']=='family'),None),'living':t.get('is_extant')=='extant'and t['accepted_rank']=='species','canonicalName':t['accepted_name'],'pbdbTaxonNo':t['taxon_no'],'pbdbURL':'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no='+t['taxon_no'],'taxonomicStatus':'PBDB accepted name','occurrenceMa':[t.get('lastapp_min_ma'),t.get('firstapp_max_ma')],'curated':False}
# Optional research files are persisted independently in the repository.
def research(local,remote):
 p=R/local
 if not p.exists():p=C/remote
 return read(p)if p.exists()else {}
F=research('dolphin_fossil_research.json','dolphin_fossils_2026.json');L=research('living_units_research.json','living_units_2026.json');E=research('extant_ranges.json','extant_ranges_2026.json')
fossils=F.get('taxa',F.get('records',[]));fossil_sources={x['id']:x for x in F.get('sources',[])}
for r in fossils:
 name=r.get('name')or r.get('latinName')
 if not name:continue
 k=norm(name);p=P.setdefault(k,{'name':name,'rank':r.get('rank','species'),'classification':[],'living':False})
 for dst,src in [('family','family'),('importance','description'),('profileSource','sourceURL'),('locality','locality'),('placement','placement'),('occurrenceMa','ageRangeMa'),('tags','tags'),('aliases','aliases')]:
  if r.get(src)is not None:p[dst]=r[src]
 p['curated']=True;p['ageRangeKind']=r.get('ageRangeKind');origin=fossil_sources.get(r.get('sourceID'),{});r.setdefault('publicationDate',origin.get('publishedOnline')or str(origin.get('year','')));
 if isinstance(p.get('placement'),dict):p['placement']=p['placement'].get('topology')or str(p['placement'].get('family',''))
 if isinstance(p.get('importance'),str):p['importance']={lang:p['importance']for lang in ['en','de','el']}
 if not any(norm(x['latinName'])==k for x in cat['taxa']):
  desc=p.get('importance')or {lang:r.get('note',name)for lang in ['en','de','el']}
  if isinstance(desc,str):desc={lang:desc for lang in ['en','de','el']}
  cat['taxa'].append({'latinName':name,'rank':p['rank'],'group':p.get('family','Odontoceti'),'recordType':'recent','description':desc,'publicationDate':r.get('publicationDate')or r.get('date')or str(r.get('year','')),'doi':r.get('doi',''),'sourceURL':r.get('sourceURL')or r.get('url')or p.get('profileSource'),'ageRangeMa':r.get('ageRangeMa'),'placement':p.get('placement'),'placementStatus':'cited_catalogue_record','treeDatasets':[]})
for k,d in {**E.get('profiles',{}),**E.get('additionalProfiles',{})}.items():
 name=d.get('sourceName')or d.get('name')or k
 p=P.setdefault(norm(k),{'name':name,'rank':d.get('rank','species'),'classification':[],'living':True,'occurrenceMa':[0,0]})
 p['distribution']=d;p['currentAcceptedName']=d.get('canonicalName');p['habitatTags']=d.get('habitats',[]);p['aliases']=list(dict.fromkeys(p.get('aliases',[])+([d['canonicalName']]if d.get('canonicalName')and norm(d['canonicalName'])!=norm(k)else [])))
 if not p.get('family'):
  p['family']='Platanistidae'if norm(name).startswith('platanista')else 'Ziphiidae'if norm(name).startswith('mesoplodon')else 'Iniidae'if norm(name).startswith('inia')else 'Phocoenidae'if norm(name).startswith('neophocaena')else 'Delphinidae'
fields='occurrence_no collection_no accepted_name collection_name collection_aka formation geological_group member localsection localbed localbedunit localorder regionalsection regionalbed regionalbedunit regionalorder stratscale zone zone_type stratcomments early_interval late_interval max_ma min_ma cc state county geogcomments lat lng latlng_basis latlng_precision lithology1 lithology2 lithdescript reference_no primary_reference'.split()
membership=defaultdict(list)
for m in M['datasets']:
 def walk(n):
  if n.get('name'):membership[norm(n['name'])].append(m['id'])
  for c in n.get('children',[]):walk(c)
 walk(read(D/m['file'])['root'])
historical_species={'mesoplodon longirostris','mesoplodon tumidirostris','rhinostodes lovisatoi'}
for name in ['mesoplodon eueu','mesoplodon blasiusi']:
 if 'cetacea-time' not in membership[name]:membership[name].append('cetacea-time')
for k,p in P.items():
 t=byname.get(k);canon=p.get('canonicalName')or(t or {}).get('accepted_name')or p['name'];rows=byocc.get(norm(canon),[])or byocc.get(k,[])
 if k in historical_species:
  # The historical binomial is a species terminal even where PBDB accepts only Ziphiidae.
  # Family-wide collections cannot establish an occurrence for the binomial.
  rows=[o for o in O if k in (norm(o.get('identified_name')),norm(o.get('accepted_name')))]
  p['rank']='species'
  p['aliases']=[]
  path=[]
  for item in p.get('classification',[]):
   if item['rank'] not in ['genus','species'] and item not in path:path.append(item)
  p['classification']=path+[{'rank':'genus','name':p['name'].split()[0]},{'rank':'species','name':p['name']}]
 rows=sorted(rows,key=lambda o:(not bool(o.get('collection_name')),not bool(o.get('member')or o.get('localbed')),o.get('collection_no','')))
 p['occurrences']=[{**{f:o[f]for f in fields if f in o},'standardAges':stages([o.get('min_ma'),o.get('max_ma')])}for o in rows];p['databaseOccurrenceCount']=len(rows);p['locationCount']=len({o['collection_no']for o in rows});p['locationsComplete']=True;p['treeDatasets']=membership.get(k,[])
 p['standardAges']=stages(p.get('sourceOccurrenceMa')or p.get('occurrenceMa'));p['standardEpochs']=stages(p.get('sourceOccurrenceMa')or p.get('occurrenceMa'),'epoch');p['standardCalibrationSource']=S['dataURL']
 p['stratigraphyCoverage']={'matchedCollections':len(rows),'namedLocalities':sum(bool(o.get('collection_name'))for o in rows),'formation':sum(bool(o.get('formation'))for o in rows),'memberOrBed':sum(bool(o.get('member')or o.get('localbed')or o.get('regionalbed'))for o in rows),'biozone':sum(bool(o.get('zone'))for o in rows)}
 if k not in historical_species:
  p['aliases']=list(dict.fromkeys(p.get('aliases',[])+[x['taxon_name']for x in T if x.get('accepted_name')==canon and x['taxon_name']!=p['name']]))
 if not p.get('classification')and t:p['classification']=lineage(t)
 if not p.get('family'):p['family']=next((x['name']for x in p.get('classification',[])if x['rank']=='family'),None)
 if isinstance(p.get('importance'),str):p['importance']={lang:p['importance']for lang in ['en','de','el']}
# Primary locality evidence is kept beside, and distinct from, tentative PBDB referrals.
primary_path=C/'platanistidae_2024.json'
if primary_path.exists():
 primary=read(primary_path)
 for name in primary['taxa']:
  p=P.get(norm(name))
  if not p:continue
  p['locality']=primary['locality'];row=dict(primary['holotypeOccurrence']);row['standardAges']=stages([row['min_ma'],row['max_ma']])
  for o in p['occurrences']:
   if str(o.get('collection_no'))==primary['referredSpecimen']['collection_no']:o.update(primary['referredSpecimen'])
  p['occurrences'].insert(0,row);p['locationCount']=len({o['collection_no']for o in p['occurrences']});p['stratigraphyCoverage']['primaryLiteratureCollections']=1
for r in cat['taxa']:r['treeDatasets']=membership.get(norm(r['latinName']),[])
for r in fossils:
 q=next((v for v in cat['taxa']if v['latinName']==r['name']),None)
 if q:
  origin=fossil_sources.get(r.get('sourceID'),{});q['publicationDate']=origin.get('publishedOnline')or str(origin.get('year',''));q['placement']=r['placement'].get('topology','')if isinstance(r.get('placement'),dict)else r.get('placement');q['agePrecision']=r.get('ageRangeKind','source-specific interval')
P0['coverage']={**P0.get('coverage',{}),'names':len(P),'withCollections':sum(bool(p['occurrences'])for p in P.values()),'withNamedLocalities':sum(any(o.get('collection_name')for o in p['occurrences'])for p in P.values()),'withMemberOrBed':sum(any(o.get('member')or o.get('localbed')or o.get('regionalbed')for o in p['occurrences'])for p in P.values()),'modernRangeProfiles':len(E.get('profiles',{}))+len(E.get('additionalProfiles',{}))}
P0['sources']=[x for x in P0['sources']if x.get('name')!='PBDB complete collections']+[{'name':'PBDB complete collections','url':'https://paleobiodb.org/data1.2/occs/list.json?base_name=Cetacea&show=loc,coll,coords,strat,stratext,lith,ref&limit=all&vocab=pbdb','reviewedOn':'2026-12-01','sha256':hashlib.sha256((R/'pbdb_full_occurrences.json').read_bytes()).hexdigest()}]
write(D/'taxon-profiles.json',P0);write(D/'catalogue.json',cat)
S['events']=[
 {'name': {'en': 'Early Eocene climatic optimum', 'de': 'Frühes eozänes Klimaoptimum', 'el': 'Πρώιμο ηωκαινικό κλιματικό μέγιστο', 'zh': '始新世早期气候最适期'}, 'older': 53, 'younger': 49, 'note': {'en': 'Broad climate interval; parallel early whale radiations', 'de': 'Breites Klimaintervall; parallele frühe Wallinien', 'el': 'Ευρύ κλιματικό διάστημα· παράλληλες πρώιμες γραμμές', 'zh': '持续较久的温暖阶段，与多支早期鲸类的分化时期重叠。'}, 'sourceURL': 'https://doi.org/10.1126/science.aba6853'},
 {'name': {'en': 'Eocene–Oligocene transition', 'de': 'Eozän–Oligozän-Übergang', 'el': 'Μετάβαση Ηωκαίνου–Ολιγοκαίνου', 'zh': '始新世—渐新世气候过渡'}, 'older': 34.4, 'younger': 33.6, 'note': {'en': 'Global cooling and Antarctic glaciation', 'de': 'Globale Abkühlung und antarktische Vereisung', 'el': 'Παγκόσμια ψύξη και παγετώνες Ανταρκτικής', 'zh': '全球降温，南极冰盖显著扩张。'}, 'sourceURL': 'https://doi.org/10.5194/cp-17-269-2021'},
 {'name': {'en': 'Miocene climatic optimum', 'de': 'Miozänes Klimaoptimum', 'el': 'Μειοκαινικό κλιματικό μέγιστο', 'zh': '中新世气候最适期'}, 'older': 17, 'younger': 14.7, 'note': {'en': 'Broad warm interval', 'de': 'Breites Wärmeintervall', 'el': 'Ευρύ θερμό διάστημα', 'zh': '跨越早中新世和中中新世的温暖阶段。'}, 'sourceURL': 'https://doi.org/10.1126/science.aba6853'},
 {'name': {'en': 'Middle Miocene climate transition', 'de': 'Mittelmiozäner Klimaübergang', 'el': 'Κλιματική μετάβαση μέσου Μειοκαίνου', 'zh': '中中新世气候过渡'}, 'older': 14.7, 'younger': 13.8, 'note': {'en': 'Cooling and ice-sheet growth', 'de': 'Abkühlung und Eisschildwachstum', 'el': 'Ψύξη και ανάπτυξη παγετώνων', 'zh': '中新世暖期结束后，全球降温，陆地冰盖扩张。'}, 'sourceURL': 'https://doi.org/10.1126/science.aba6853'},
 {'name': {'en': 'Messinian basin isolation phase', 'de': 'Messinische Beckenisolation', 'el': 'Μεσσήνια απομόνωση λεκάνης', 'zh': '墨西拿期地中海隔离阶段'}, 'older': 5.59, 'younger': 5.33, 'note': {'en': 'Mediterranean salinity-crisis context', 'de': 'Kontext der mediterranen Salinitätskrise', 'el': 'Πλαίσιο κρίσης αλατότητας Μεσογείου', 'zh': '地中海与外海交换受限，出现墨西拿盐度危机。'}, 'sourceURL': 'https://doi.org/10.1038/23231'},
 {'name': {'en': 'Quaternary', 'de': 'Quartär', 'el': 'Τεταρτογενές', 'zh': '第四纪'}, 'older': 2.58, 'younger': 0, 'note': {'en': 'Glacial–interglacial cycles', 'de': 'Glazial–Interglazial-Zyklen', 'el': 'Παγετώδεις–μεσοπαγετώδεις κύκλοι', 'zh': '冰期—间冰期旋回'}, 'sourceURL': 'https://stratigraphy.org/chart/'}
]
write(D/'stratigraphy.json',S)
sources=[{'label':'Nobile et al. 2024','doi':'10.3390/biology13020114','url':'https://doi.org/10.3390/biology13020114'},{'label':'Guo & Kohno 2021','doi':'10.7717/peerj.10945','url':'https://doi.org/10.7717/peerj.10945'}]
scope_specs=[
 ('delphinidae-ss','Delphinidae s.s.',['Delphinidae · narrow family','Delphinidae · engere Familie','Delphinidae · στενή οικογένεια'],['Oceanic dolphin family, including Orcinus. Broad dolphin comparison views retain separate fossil families.','Ozeanische Delfinfamilie einschließlich Orcinus. Breite Vergleiche führen Fossilfamilien getrennt.','Οικογένεια ωκεάνιων δελφινιών, μαζί με Orcinus. Οι ευρείες συγκρίσεις διατηρούν χωριστές απολιθωμένες οικογένειες.']),
 ('delphinoidea','Delphinoidea',['Delphinoidea','Delphinoidea','Delphinoidea'],['Dolphins, porpoises, belugas, narwhals and their sampled fossil relatives.','Delfine, Schweinswale, Belugas, Narwale und zugeordnete fossile Verwandte.','Δελφίνια, φώκαινες, λευκές φάλαινες, ναρβάλ και απολιθωμένοι συγγενείς.']),
 ('delphinida','Delphinida',['Delphinida','Delphinida','Delphinida'],['Delphinoidea with inioid and lipotid branches and historical kentriodontid-grade taxa; placements vary among studies.','Delphinoidea mit inioiden, lipotiden und historischen kentriodontiden Linien; Positionen variieren zwischen Analysen.','Delphinoidea μαζί με ινιοειδείς, λιποτιδικούς και ιστορικούς κεντριοδοντιδικούς κλάδους· οι θέσεις διαφέρουν ανά μελέτη.']),
 ('dolphins-broad','Dolphin-like Odontoceti',['Dolphin-like odontocetes · broad','Delfinartige Zahnwale · weit','Δελφινόμορφα οδοντοκήτη · ευρύ'],['Comparison collection spanning Delphinida, platanistoids, shark-toothed dolphins and archaic longirostrine dolphins, including Macrodelphinus. This scope is not a single formal family.','Vergleichssammlung aus Delphinida, Platanistoidea, Haizahndelfinen und archaischen langschnäuzigen Formen einschließlich Macrodelphinus; keine einzelne formale Familie.','Συγκριτική συλλογή Delphinida, πλατανιστοειδών, καρχαριοδοντικών και αρχαϊκών μακρόρρινων μορφών, μαζί με Macrodelphinus· χωριστές οικογένειες.']),
 ('kentriodontidae-ss','Kentriodontidae s.s.',['Kentriodontidae · narrow','Kentriodontidae · eng','Kentriodontidae · στενό'],['Kentriodon and Rudicetus following the restricted usage reviewed in 2024.','Kentriodon und Rudicetus nach dem 2024 behandelten engeren Konzept.','Kentriodon και Rudicetus κατά τη στενή χρήση που εξετάστηκε το 2024.']),
 ('kentriodontidae-sl','Kentriodontidae s.l.',['Kentriodontidae · historical broad','Kentriodontidae · historisch weit','Kentriodontidae · ιστορικά ευρύ'],['Historical kentriodontid-grade genera, including Macrokentriodon. Competing analyses recover different monophyletic or polyphyletic arrangements.','Historische kentriodontide Gattungen einschließlich Macrokentriodon. Analysen ergeben unterschiedliche mono- oder polyphyletische Anordnungen.','Ιστορικά κεντριοδοντιδικά γένη, μαζί με Macrokentriodon. Οι αναλύσεις δίνουν διαφορετικές μονοφυλετικές ή πολυφυλετικές σχέσεις.']),
 ('shark-toothed','Squalodontidae',['Shark-toothed dolphins · Squalodontidae','Haizahndelfine · Squalodontidae','Καρχαριοδοντικά δελφίνια · Squalodontidae'],['Heterodont squalodontid lineages; separate from the homodont Squalodelphinidae.','Heterodonte Squalodontiden; getrennt von homodonten Squalodelphinidae.','Ετερόδοντες κλάδοι Squalodontidae· χωριστά από ομόδοντα Squalodelphinidae.']),
 ('squalodelphinids','Squalodelphinidae',['Squalodelphinidae','Squalodelphinidae','Squalodelphinidae'],['Platanistoid relatives including Huaridelphis, Macrosqualodelphis, Miodelphinus and Fordycetus. Marine occurrence is recorded separately from freshwater occupation.','Platanistoide Verwandte einschließlich Huaridelphis, Macrosqualodelphis, Miodelphinus und Fordycetus. Marine Funde und Süßwasserbesiedlung bleiben getrennt.','Πλατανιστοειδείς συγγενείς μαζί με Huaridelphis, Macrosqualodelphis, Miodelphinus και Fordycetus. Οι θαλάσσιες καταγραφές διακρίνονται από τα γλυκά νερά.']),
 ('river-lineages','River-associated Odontoceti',['River dolphins & fossil relatives','Flussdelfine und fossile Verwandte','Ποταμοδέλφινα και απολιθωμένοι συγγενείς'],['Platanistidae, Iniidae, Lipotidae and Pontoporiidae plus marine relatives and independent freshwater delphinid/phocoenid populations. Habitat transitions evolved repeatedly.','Platanistidae, Iniidae, Lipotidae und Pontoporiidae mit marinen Verwandten sowie unabhängigen Süßwasserpopulationen von Delfinen und Schweinswalen.','Platanistidae, Iniidae, Lipotidae και Pontoporiidae, θαλάσσιοι συγγενείς και ανεξάρτητοι ποτάμιοι πληθυσμοί δελφινιών και φωκαινών.']),
 ('early-whales','Stem Cetacea',['Early whale branches · parallel','Frühe Wallinien · parallel','Πρώιμοι κλάδοι κητωδών · παράλληλα'],['Pakicetids, ambulocetids, remingtonocetids, protocetids and basilosaurids shown in the selected published topology. Historical grades retain their source context.','Pakicetiden, Ambulocetiden, Remingtonocetiden, Protocetiden und Basilosauriden in der gewählten publizierten Topologie.','Πακικητίδες, αμβουλοκητίδες, ρεμινγκτοκητίδες, πρωτοκητίδες και βασιλοσαυρίδια στη δημοσιευμένη τοπολογία.'])]
scopes=[{'id':i,'latinName':la,'label':dict(zip(['en','de','el'],label)),'description':dict(zip(['en','de','el'],desc)),'sources':sources if i.startswith('kentrio')or i in ['delphinida','dolphins-broad']else []}for i,la,label,desc in scope_specs]
for fam in ['Pakicetidae','Ambulocetidae','Remingtonocetidae','Protocetidae','Basilosauridae']:scopes.append({'id':fam.lower(),'latinName':fam,'label':dict.fromkeys(['en','de','el'],fam),'description':dict.fromkeys(['en','de','el'],'Source-tree family context; source-specific branches and fossil occurrence intervals remain separate.'),'sources':[]})
aliases={'kentriodon':['肯氏海豚','尖齿海豚'],'macrodelphinus':['巨海豚'],'macrodelphinus kelloggi':['巨海豚'],'macrokentriodon morani':['巨肯氏海豚'],'nalacetus ratimitus':['娜拉鲸','纳拉鲸'],'ichthyolestes pinfoldi':['鱼猎鲸'],'himalayacetus subathuensis':['喜马拉雅鲸'],'orcinus orca':['虎鲸','orca'],'balaenoptera musculus':['蓝鲸'],'balaena mysticetus':['弓头鲸','太平洋弓头鲸','大西洋弓头鲸'],'squalodon':['鲨齿豚','鲨齿鲸'],'platanista gangetica':['恒河豚'],'platanista minor':['印度河豚']}
unit_sources={x['id']:x for x in L.get('sources',[])};units=[]
for u in L.get('units',[]):
 u=dict(u);ss=[unit_sources[x]for x in u.get('sourceIds',[])if x in unit_sources];u.setdefault('sourceURL',ss[0]['url']if ss else 'https://marinemammalscience.org/science-and-publications/list-marine-mammal-species-subspecies/');u.setdefault('doi',ss[0].get('doi','')if ss else '');units.append(u)
assess=[]
for v in L.get('assessments',L.get('countAssessments',[])):
 ss=[unit_sources[x]for x in v.get('sourceIds',[])if x in unit_sources];assess.append({**v,'label':v.get('parentTaxon',v.get('label','')),'summary':v.get('note')or v.get('summary'),'sourceURL':ss[0]['url']if ss else 'https://marinemammalscience.org/science-and-publications/list-marine-mammal-species-subspecies/'})
studies=F.get('studies',[])+L.get('studies',[])+[{'title':x['title'],'year':x.get('year'),'doi':x.get('doi',''),'url':x['url'],'summary':x.get('evidence','')}for x in F.get('sources',[])if x.get('year',0)>=2021]
for s in L.get('sources',[]):
 if s.get('id')not in ['smm2026','iwc_bowhead']and not any(v.get('title')==s['title']for v in studies):studies.append({'title':s['title'],'year':str(s.get('published',''))[:4],'doi':s.get('doi',''),'url':s['url'],'summary':s.get('evidence')or s.get('note','')})
if not any(s.get('doi')=='10.1126/sciadv.adk6320'for s in studies):studies.append({'title':'The largest freshwater odontocete: A South Asian river dolphin relative from the proto-Amazonia','year':2024,'doi':'10.1126/sciadv.adk6320','url':'https://doi.org/10.1126/sciadv.adk6320','summary':'Pebanista is recovered as sister to Platanista. The atlas provides an explicitly labelled four-genus extract of the two platanistid clades; the complete analysis includes other odontocetes.'})
ext={'reviewedOn':'2026-12-01','taxonomySource':'https://marinemammalscience.org/science-and-publications/list-marine-mammal-species-subspecies/','scopes':scopes,'aliases':aliases,'units':units,'countAssessments':assess,'studies':studies}
write(D/'taxonomy-extension.json',ext);write(D/'collection-coverage.json',{'reviewedOn':'2026-12-01','coverage':P0['coverage'],'note':'Unknown locality/member/bed fields remain explicit. Complete PBDB collection examples are shown without a four-record cutoff.'})
M['catalogueRecords']=len(cat['taxa']);all_names=set();
for m in M['datasets']:
 def collect(n):
  if n.get('name'):all_names.add(norm(n['name']))
  for c in n.get('children',[]):collect(c)
 collect(read(D/m['file'])['root'])
M['uniqueSourceLabels']=len(all_names);write(D/'manifest.json',M)
print(json.dumps({'profiles':P0['coverage'],'catalogue':len(cat['taxa']),'units':len(units),'studies':len(studies)}))
