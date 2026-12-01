#!/usr/bin/env python3
"""Build faithful, source-separated browser trees from the retained reconstruction kit."""
from pathlib import Path
import csv, json, re, hashlib, shutil, argparse

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--inputs',type=Path,required=True)
parser.add_argument('--research',type=Path,required=True)
parser.add_argument('--supplement',type=Path,required=True)
args=parser.parse_args()
OUT=ROOT/'data'; OUT.mkdir(parents=True,exist_ok=True)
DL=ROOT/'downloads';DL.mkdir(exist_ok=True)

def read_newick(text):
    tokens=re.findall(r"'(?:[^']|'')*'|\[[^\]]*\]|[^\s(),:;]+|[(),:;]",text)
    pos=0
    def take():
        nonlocal pos
        token=tokens[pos];pos+=1;return token
    def node():
        nonlocal pos
        out={'length':None}
        if tokens[pos]=='(':
            take();out['children']=[node()]
            while tokens[pos]==',':take();out['children'].append(node())
            assert take()==')'
            if tokens[pos] not in [':',',',')',';'] and not tokens[pos].startswith('['):out['sourceLabel']=take()
        else:out['name']=take().strip("'").replace("''", "'")
        while pos<len(tokens) and tokens[pos].startswith('['):take()
        if pos<len(tokens) and tokens[pos]==':':take();out['length']=float(take())
        return out
    result=node();assert tokens[pos]==';';return result

def tips(n):
    if not n.get('children'):return [n]
    return [leaf for c in n['children'] for leaf in tips(c)]

def remove_artificial(n):
    if n.get('name')=='allzero':return None
    if n.get('children'):
        n['children']=[v for c in n['children'] if (v:=remove_artificial(c))]
    return n

def norm(s):return re.sub(r'\s+',' ',s.replace('_',' ').strip()).lower()

ages={}
with (args.inputs/'sources/ProjectBlackFish/TimeTreeInference/whale_ages.csv').open() as f:
    for row in csv.DictReader(f):
        try:a,b=float(row['min']),float(row['max'])
        except (TypeError,ValueError):continue
        if 0<=a<=b:ages[norm(row['taxon'])]=[a,b]

source_info={
 'lloyd':{'authors':'Lloyd & Slater','year':2021,'title':'A Total-Group Phylogenetic Metatree for Cetacea and the Importance of Fossil Data in Diversification Analyses','doi':'10.1093/sysbio/syab002','url':'https://doi.org/10.1093/sysbio/syab002','dataURL':'https://doi.org/10.5061/dryad.vq83bk3qf'},
 'marx':{'authors':'Marx, Göhlich, Harzhauser & Kriwet','year':2026,'title':'New data on the morphology, taphonomy, and phylogeny of Saghacetus osiris and other archaeocetes from Fayoum, Egypt','doi':'10.1080/02724634.2026.2701156','url':'https://doi.org/10.1080/02724634.2026.2701156','dataURL':'https://doi.org/10.6084/m9.figshare.34297351.v1'},
 'kimura':{'authors':'Kimura & Hasegawa','year':2026,'title':'A new species of Miophyseter (Cetacea, Odontoceti, Physeteroidea) from the Miocene of Japan','doi':'10.1080/02724634.2026.2702084','url':'https://doi.org/10.1080/02724634.2026.2702084','dataURL':'https://tandf.figshare.com/articles/dataset/33367075'},
 'antar':{'authors':'Antar et al.','year':2023,'title':'A diminutive new basilosaurid whale reveals the trajectory of the cetacean life histories during the Eocene','doi':'10.1038/s42003-023-04986-w','url':'https://doi.org/10.1038/s42003-023-04986-w'},
 'cynthia':{'authors':'Martínez-Cáceres, Lambert & de Muizon','year':2017,'title':'The anatomy and phylogenetic affinities of Cynthiacetus peruvianus','doi':'10.5252/g2017n1a1','url':'https://doi.org/10.5252/g2017n1a1'},
 'lambert':{'authors':'Lambert, Bianucci & de Muizon','year':2017,'title':'Macroraptorial sperm whales from the Miocene of Peru','doi':'10.1111/zoj.12456','url':'https://doi.org/10.1111/zoj.12456'},
 'scaphokogia':{'authors':'Benites-Palomino et al.','year':2026,'title':'Extreme cranial asymmetry in extinct benthic feeding sperm whales','doi':'10.1038/s42003-026-11074-2','url':'https://doi.org/10.1038/s42003-026-11074-2'}
}

specs=[
 ('cetacea-time','Cetacea_Dangerous_median.nwk','lloyd',True,'full-time',719),
 ('cetacea-strict','Cetacea_Dangerous_strict.nwk','lloyd',False,'full-strict',766),
 ('safe-time','Cetacea_Safe_median.nwk','lloyd',True,'safe-time',494),
 ('risky-time','Cetacea_Risky_median.nwk','lloyd',True,'risky-time',601),
 ('safe-strict','Cetacea_Safe_strict.nwk','lloyd',False,'safe-strict',507),
 ('risky-strict','Cetacea_Risky_strict.nwk','lloyd',False,'risky-strict',637),
 ('basilosauridae-2026','Basilosauridae_2026_full_matrix_consensus.nwk','marx',False,'basilo-full',33),
 ('basilosauridae-cranial','Basilosauridae_2026_cranial_consensus.nwk','marx',False,'basilo-cranial',33),
 ('physeteroidea-2026','Physeteroidea_2026_Miophyseter_consensus.nwk','kimura',False,'physeter-full',39)
]
descriptors=[];membership={};trees={}
for key,file,source,dated,title,expected in specs:
    original=(args.inputs/'results'/file).read_text()
    raw=read_newick(original);raw_count=len(tips(raw));tree=remove_artificial(raw)
    assert len(tips(tree))==expected,(key,len(tips(tree)),expected)
    root_age=None
    def decorate(n,depth=0,serial=[0]):
        i=serial[0];serial[0]+=1;n['id']=f'{key}:{i}';n['depthLength']=depth
        for c in n.get('children',[]):decorate(c,depth+(c.get('length') or 0),serial)
    decorate(tree,serial=[0])
    if dated:
        root_age=next(n['depthLength'] for n in tips(tree) if n['name']=='Physeter_macrocephalus')
        assert 40<root_age<65
    for leaf in tips(tree):
        raw_name=leaf['name'];name=raw_name.replace('_',' ')
        membership.setdefault(name,[]).append(key)
        if norm(raw_name) in ages:leaf['occurrenceMa']=ages[norm(raw_name)]
        if dated:leaf['treeAgeMa']=max(0,root_age-leaf['depthLength'])
    descriptor={'id':key,'titleKey':title,'source':source,'dated':dated,'tipCount':expected,'rawTipCount':raw_count,'rootAgeMa':root_age,'file':key+'.json','newick':'downloads/'+file,'sha256':hashlib.sha256(original.encode()).hexdigest()}
    if source=='marx':descriptor.update({'characterCount':101 if key=='basilosauridae-2026' else 78,'MPTCount':8 if key=='basilosauridae-2026' else 6})
    if source=='kimura':descriptor.update({'characterCount':59,'MPTCount':154092})
    (OUT/(key+'.json')).write_text(json.dumps({'meta':descriptor,'root':tree},ensure_ascii=False,separators=(',',':')))
    shutil.copy2(args.inputs/'results'/file,DL/file)
    descriptors.append(descriptor);trees[key]=tree

research=json.loads(args.research.read_text())
records=research['taxa']
for record in records:
    record.pop('sourceRef',None)
    record['treeDatasets']=membership.get(record['latinName'],[])
    record['recordType']='recent'

core=[
 ('Cynthiacetus peruvianus','Basilosauridae','cynthia',
  'A late Eocene basilosaurid from Peru. Its exceptionally complete holotype, MNHN.F.PRU10, underpins a detailed study of the skull, mandible and postcranial skeleton.',
  'Ein Basilosauride aus dem späten Eozän Perus. Der außergewöhnlich vollständige Holotyp MNHN.F.PRU10 ermöglicht eine detaillierte Untersuchung von Schädel, Unterkiefer und Körperskelett.',
  'Βασιλοσαυρίδιο του ύστερου Ηωκαίνου από το Περού. Ο εξαιρετικά πλήρης ολότυπος MNHN.F.PRU10 στηρίζει τη λεπτομερή μελέτη του κρανίου, της κάτω γνάθου και του μετακρανιακού σκελετού.'),
 ('Cynthiacetus maxwelli','Basilosauridae','cynthia',
  'The North American species of Cynthiacetus offers a direct comparison with C. peruvianus. The displayed relationship follows the selected source tree.',
  'Die nordamerikanische Art von Cynthiacetus erlaubt den direkten Vergleich mit C. peruvianus. Die dargestellte Verwandtschaft folgt dem gewählten Stammbaum.',
  'Το βορειοαμερικανικό είδος του Cynthiacetus προσφέρει άμεση σύγκριση με το C. peruvianus. Η εμφανιζόμενη συγγένεια ακολουθεί το επιλεγμένο δημοσιευμένο δέντρο.'),
 ('Basilosaurus cetoides','Basilosauridae','cynthia',
  'An elongate-bodied, fully aquatic Eocene whale from North America. Its vertebral proportions and skull provide a striking anatomical contrast with shorter-bodied basilosaurids.',
  'Ein langgestreckter, vollständig aquatischer Wal des Eozäns aus Nordamerika. Wirbelproportionen und Schädel stehen im deutlichen anatomischen Kontrast zu kürzeren Basilosauriden.',
  'Πλήρως υδρόβιο κητώδες του Ηωκαίνου από τη Βόρεια Αμερική με επιμήκες σώμα. Οι αναλογίες των σπονδύλων και το κρανίο του προσφέρονται για σύγκριση με βραχύτερα βασιλοσαυρίδια.'),
 ('Basilosaurus isis','Basilosauridae','marx',
  'A large basilosaurid documented in the Eocene deposits of Egypt. The 2026 Fayum study links its predatory ecology with new Saghacetus material.',
  'Ein großer Basilosauride aus den eozänen Ablagerungen Ägyptens. Die Fayum-Studie von 2026 untersucht seine räuberische Ökologie anhand neuen Saghacetus-Materials.',
  'Μεγάλο βασιλοσαυρίδιο από τις ηωκαινικές αποθέσεις της Αιγύπτου. Η μελέτη του Φαγιούμ του 2026 εξετάζει τη θηρευτική οικολογία του σε σχέση με νέο υλικό Saghacetus.'),
 ('Saghacetus osiris','Basilosauridae','marx',
  'A small late Eocene archaeocete from Fayum, Egypt. New cranial material was evaluated in separate full-morphology and cranial-only analyses in 2026.',
  'Ein kleiner Archaeocet aus dem späten Eozän des ägyptischen Fayum. Neues Schädelmaterial wurde 2026 in getrennten Gesamt- und Schädelanalysen ausgewertet.',
  'Μικρό αρχαιοκήτος από το ύστερο Ηώκαινο του Φαγιούμ στην Αίγυπτο. Νέο κρανιακό υλικό αναλύθηκε το 2026 σε χωριστά σύνολα πλήρους μορφολογίας και κρανιακών χαρακτήρων.'),
 ('Masracetus markgrafi','Basilosauridae','cynthia',
  'A large Egyptian basilosaurid included in the broad 2021 metatree. Compare its source-tree placement with other late Eocene fully aquatic whales.',
  'Ein großer ägyptischer Basilosauride im umfangreichen Metastammbaum von 2021. Seine dortige Position lässt sich mit anderen vollständig aquatischen Walen des späten Eozäns vergleichen.',
  'Μεγάλο αιγυπτιακό βασιλοσαυρίδιο που περιλαμβάνεται στο μεταδέντρο του 2021. Η θέση του μπορεί να συγκριθεί με άλλα πλήρως υδρόβια κητώδη του ύστερου Ηωκαίνου.'),
 ('Livyatan melvillei','Physeteroidea','lambert',
  'A giant macroraptorial sperm whale from the Miocene of Peru. Its large functional teeth and skull distinguish its feeding anatomy from that of living sperm whales.',
  'Ein riesiger makroraptorialer Pottwal aus dem Miozän Perus. Große funktionelle Zähne und Schädelbau unterscheiden seine Ernährungsanatomie von jener lebender Pottwale.',
  'Γιγάντιος μακροθηρευτικός φυσητηροειδής από το Μειόκαινο του Περού. Τα μεγάλα λειτουργικά δόντια και το κρανίο διαφοροποιούν τη διατροφική ανατομία του από εκείνη των σημερινών φυσητήρων.'),
 ('Acrophyseter deinodon','Physeteroidea','lambert',
  'A macroraptorial sperm whale from the Pisco Formation of Peru. Jaw and cranial anatomy are central to interpreting its feeding ecology.',
  'Ein makroraptorialer Pottwal aus der Pisco-Formation Perus. Kiefer- und Schädelanatomie sind entscheidend für die Rekonstruktion seiner Ernährungsökologie.',
  'Μακροθηρευτικός φυσητηροειδής από τον σχηματισμό Πίσκο του Περού. Η ανατομία των γνάθων και του κρανίου είναι βασική για την ερμηνεία της διατροφικής οικολογίας του.'),
 ('Brygmophyseter shigensis','Physeteroidea','lambert',
  'A toothed macroraptorial sperm whale from the Miocene of Japan. Its position can be compared across the broad metatree and the 2026 physeteroid analysis.',
  'Ein bezahnter makroraptorialer Pottwal aus dem Miozän Japans. Seine Position lässt sich im Metastammbaum und in der Physeteroiden-Analyse von 2026 vergleichen.',
  'Οδοντοφόρος μακροθηρευτικός φυσητηροειδής από το Μειόκαινο της Ιαπωνίας. Η θέση του συγκρίνεται στο ευρύ μεταδέντρο και στην ανάλυση φυσητηροειδών του 2026.'),
 ('Zygophyseter varolai','Physeteroidea','lambert',
  'An extinct macroraptorial sperm whale from the Miocene of Italy. It is retained as a distinct terminal in the source-specific physeteroid comparisons.',
  'Ein ausgestorbener makroraptorialer Pottwal aus dem Miozän Italiens. Er bleibt in den quellenbezogenen Vergleichen als eigenes Endtaxon erhalten.',
  'Εξαφανισμένος μακροθηρευτικός φυσητηροειδής από το Μειόκαινο της Ιταλίας. Διατηρείται ως χωριστό τελικό ταξινομικό στοιχείο στις συγκρίσεις των δημοσιευμένων δέντρων.')
]
existing={r['latinName'] for r in records}
for latin,group,src,en,de,el in core:
    if latin in existing:continue
    records.append({'latinName':latin,'group':group,'recordType':'featured','description':{'en':en,'de':de,'el':el},'doi':source_info[src]['doi'],'sourceURL':source_info[src]['url'],'treeDatasets':membership.get(latin,[]),'ageRangeMa':ages.get(norm(latin)), 'placementStatus':'published_source_specific_analysis'})

(OUT/'catalogue.json').write_text(json.dumps({'reviewedOn':'2026-12-01','taxa':records,'sources':source_info},ensure_ascii=False,separators=(',',':')))
manifest={'name':'CetaceanPhylogeny','version':'1.0.0','reviewedOn':'2026-12-01','languages':['en','de','el'],'datasets':descriptors,'sources':source_info,'catalogueRecords':len(records),'uniqueSourceLabels':len(membership),'sourcePDF':{'file':'downloads/LloydSlater_Cetacean_Supplement.pdf','pages':24,'sha256':hashlib.sha256(args.supplement.read_bytes()).hexdigest()},'ageConvention':'Fossil occurrences [youngest, oldest] Ma; model node ages are separate.'}
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
shutil.copy2(args.supplement,DL/'LloydSlater_Cetacean_Supplement.pdf')
for file in ['Cetacea_Dangerous_median_paged.pdf','Basilosauridae_2026_full_matrix_consensus.pdf','Basilosauridae_2026_cranial_consensus.pdf','Physeteroidea_2026_Miophyseter_consensus.pdf']:
    shutil.copy2(args.inputs/'results'/file,DL/file)
shutil.copy2(args.inputs/'sources/ProjectBlackFish/LICENSE',DL/'ProjectBlackFish_LICENSE.txt')
(ROOT/'content/source-audit.json').write_text(json.dumps({'inputKit':str(args.inputs),'datasets':descriptors,'supplement':manifest['sourcePDF'],'uniqueLabels':len(membership)},indent=2))
print(json.dumps({'datasets':len(descriptors),'catalogue':len(records),'uniqueLabels':len(membership),'validatedTips':[d['tipCount'] for d in descriptors]}))
