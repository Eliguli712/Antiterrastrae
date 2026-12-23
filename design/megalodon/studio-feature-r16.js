
import {spectrumGradient} from './stress-palette.js';
import {isStudioStressFinish} from './studio-stress-finish.js?v=2';

const root = document.documentElement;
const art = document.getElementById('studioArtDisplay');
const translations = {
  studioExactArt: ['Art display', 'Kunstansicht', 'Καλλιτεχνική προβολή'],
  studioExactRuler: ['Show 50 mm ruler', '50-mm-Maßstab anzeigen', 'Εμφάνιση κλίμακας 50 mm'],
  studioExactDownload: ['Download original artwork', 'Originalbild herunterladen', 'Λήψη πρωτότυπης εικόνας'],
  studioExactPop: ['Open art station', 'Kunststation öffnen', 'Άνοιγμα καλλιτεχνικής προβολής'],
  studioExactCap: ['Cap withdrawal video', 'Video zum Ausziehen der Kappe', 'Βίντεο απόσυρσης καλύμματος'],
  studioExactField: ['Original 3MF colours and stress field', 'Originale 3MF-Farben und Spannungsfeld', 'Αρχικά χρώματα 3MF και πεδίο τάσεων'],
  studioExactBench: ['Open the assembly and calculations workbench', 'Arbeitsbereich für Montage und Berechnung öffnen', 'Άνοιγμα χώρου συναρμολόγησης και υπολογισμών'],
  studioCapMotion: ['Cap motion', 'Kappenbewegung', 'Κίνηση καλύμματος'],
  studioCapVertical: ['Vertical lift', 'Vertikal anheben', 'Κατακόρυφη ανύψωση'],
  studioCapFree: ['Free drag', 'Frei ziehen', 'Ελεύθερη μετακίνηση'],
  studioCapRail: ['Original slide rail', 'Ursprüngliche Führung', 'Αρχικός οδηγός ολίσθησης'],
  studioCapReset: ['Reset cap', 'Kappe zurücksetzen', 'Επαναφορά καλύμματος'],
  studioToothFinish: ['Tooth finish', 'Zahnoberfläche', 'Φινίρισμα δοντιού'],
  studioResinFinish: ['Cobalt resin', 'Kobaltharz', 'Ρητίνη κοβαλτίου'],
  studioABSFinish: ['ABS plastic', 'ABS-Kunststoff', 'Πλαστικό ABS'],
  studioPLAFinish: ['Matte PLA · artwork colours', 'Mattes PLA · Kunstfarben', 'Ματ PLA · χρώματα έργου'],
  studioVonMisesFinish: ['Von Mises cloud · archived', 'Von-Mises-Feld · Archiv', 'Πεδίο von Mises · αρχείο'],
  studioA3Finish:['Von Mises cloud · verified A3','Von-Mises-Feld · geprüftes A3','Πεδίο von Mises · επαληθευμένο A3'],
  studioA3Note:['A3 field for the 51.633 mm fossil. Same logarithmic MPa scale as the gallery. Lavender marks unsupported locations.','A3-Feld des 51,633 mm langen Fossils. Dieselbe logarithmische MPa-Skala wie in der Galerie. Lavendel markiert nicht gestützte Stellen.','Πεδίο A3 του απολιθώματος 51,633 mm. Ίδια λογαριθμική κλίμακα MPa με την έκθεση. Το λιλά δείχνει θέσεις εκτός της αντιστοίχισης.'],
  studioStressTitle: ['Von Mises equivalent stress · MPa', 'Von-Mises-Vergleichsspannung · MPa', 'Ισοδύναμη τάση von Mises · MPa'],
  studioStressNote: ['Historical numerical field for the ~51 mm fossil, transferred to the mounted artwork mesh. Grey marks unmapped vertices. The original loading conditions are undocumented.', 'Historisches Zahlenfeld des etwa 51 mm langen Fossils, auf das montierte Kunstmodell übertragen. Grau markiert nicht zugeordnete Eckpunkte. Die ursprüngliche Belastung ist nicht dokumentiert.', 'Ιστορικό αριθμητικό πεδίο του απολιθώματος μήκους περίπου 51 mm, μεταφερμένο στο πλέγμα του έργου. Το γκρι δείχνει μη αντιστοιχισμένες κορυφές. Οι αρχικές συνθήκες φόρτισης είναι άγνωστες.'],
  studioStressSource: ['Field provenance', 'Herkunft des Feldes', 'Προέλευση πεδίου'],
  studioStressLoading: ['Loading the stress field…', 'Archiviertes Spannungsfeld wird geladen…', 'Φόρτωση του πεδίου τάσεων…'],
  studioStressUnavailable: ['The stress field could not load. Select Von Mises cloud to retry.', 'Das Spannungsfeld konnte nicht geladen werden. Wählen Sie das Von-Mises-Feld erneut.', 'Το πεδίο τάσεων δεν φορτώθηκε. Επιλέξτε ξανά το πεδίο von Mises.'],
  studioFinishHelp:['Changes only the tooth finish.','Ändert nur die Oberfläche des Zahns.','Αλλάζει μόνο το φινίρισμα του δοντιού.'],
  studioMatrix:['Support finish','Oberfläche des Ständers','Υλικό βάσης'],
  studioGlass:['Clear resin','Klares Harz','Διαφανής ρητίνη'],
  studioRockCap:['Rock · cap only','Gestein · nur Kappe','Πέτρα · μόνο κάλυμμα'],
  studioRockSocket:['Rock · rim and cap','Gestein · Rand und Kappe','Πέτρα · χείλος και κάλυμμα'],
  studioRockAll:['Rock · entire stand','Gestein · ganzer Ständer','Πέτρα · όλη η βάση'],
  studioRockDescription:[
    'This finish evokes the phosphate grains, sand and carbonate beds of the Pungo River Formation. The CAD and print files stay unchanged.',
    'Die Textur greift Phosphatkörner, Sand und Karbonatlagen der Pungo-River-Formation auf. CAD- und Druckdateien bleiben unverändert.',
    'Η υφή παραπέμπει στους φωσφορικούς κόκκους, την άμμο και τις ανθρακικές στρώσεις του σχηματισμού Pungo River. Τα αρχεία CAD και εκτύπωσης παραμένουν ίδια.'
  ],
  studioLiftMeasure: ['Lift cap', 'Kappe anheben', 'Ανύψωση καλύμματος'],
  studioRailMeasure: ['Withdraw cap', 'Kappe ausziehen', 'Απόσυρση καλύμματος'],
  studioVerticalHelp: ['Lift the cap straight up from 0 to 40 mm.', 'Kappe von 0 bis 40 mm senkrecht anheben.', 'Ανύψωση του καλύμματος κατακόρυφα από 0 έως 40 mm.'],
  studioRailHelp: ['Slide the cap 0–40 mm along the original CAD rail.', 'Kappe auf der ursprünglichen CAD-Führung um 0–40 mm verschieben.', 'Ολίσθηση του καλύμματος κατά 0–40 mm στον αρχικό οδηγό CAD.'],
  studioFreeHelp: ['Drag the cap to move it. Drag elsewhere to rotate. With the view focused, use the arrow keys to move, Page Up or Page Down to change height, or Escape to reset the cap.', 'Kappe zum Verschieben ziehen. Zum Drehen außerhalb der Kappe ziehen. In der fokussierten Ansicht Pfeiltasten zum Verschieben, Bild auf oder Bild ab für die Höhe und Esc zum Zurücksetzen verwenden.', 'Σύρετε το κάλυμμα για να το μετακινήσετε. Σύρετε αλλού για περιστροφή. Με εστιασμένη την προβολή, χρησιμοποιήστε τα βέλη για μετακίνηση, Page Up ή Page Down για το ύψος ή Esc για επαναφορά.']
};

const support=document.getElementById('studioDoubleCube');
if(support){
  let loadingSupport=false;
  const loadSupport=()=>{
    if(!support.open||loadingSupport)return;
    loadingSupport=true;
    import('./studio-support-r17.js?v=2')
      .then(({mountStudioSupport})=>mountStudioSupport(support))
      .catch(()=>{
        loadingSupport=false;
        support.querySelector('.studio-support-status').textContent='3D preview unavailable. Download the original STL, or reopen this section to retry.';
      });
  };
  support.addEventListener('toggle',loadSupport);
  loadSupport();
}

const {applyLanguage} = await import('./i18n.js');
window.designI18n.register(translations);
applyLanguage();

function withCurrentLanguage(link) {
  const url = new URL(link.href);
  url.searchParams.set('lang', window.designI18n.lang);
  link.href = url.href;
}

if (root.dataset.studioDisplay === 'workbench') {
  const returnLink = document.createElement('a');
  returnLink.href = './studio.html?appearance=art#studioArtDisplay';
  returnLink.className = 'studio-workbench-return';
  returnLink.dataset.i18n = 'studioExactArt';
  returnLink.textContent = window.designI18n.t('studioExactArt');
  withCurrentLanguage(returnLink);
  document.getElementById('workbench').before(returnLink);
  await Promise.all([
    import('./app.js'),
    import('./stress-edition.js'),
    import('./downloads.js'),
    import('./gallery.js')
  ]);
} else {
  const element=id=>document.getElementById(id);
  const toggle=element('studioRulerToggle'),ruler=element('studioRuler'),rulerImage=ruler.querySelector('img');
  const stage=element('studioArtworkStage'),canvas=element('studioArtCanvas'),photo=element('studioArtwork');
  const interactive=element('studioInteractive'),reference=element('studioReference');
  const navigation=element('studioArtNavigation'),status=element('studioArtStatus');
  const cap=element('studioArtCap'),capControls=element('studioArtCapControls');
  const capMode=element('studioArtCapMode'),capSlider=element('studioArtCapSlide');
  const capPosition=element('studioArtCapPosition'),capHelp=element('studioArtCapHelp');
  const toothFinish=element('studioArtToothFinish');
  const supportFinish=element('studioSupportFinish'),rockNote=element('studioRockNote');
  const initialSupport=new URLSearchParams(location.search).get('support');
  if([...supportFinish.options].some(o=>o.value===initialSupport))supportFinish.value=initialSupport;
  function chooseSupport(){
    const finish=supportFinish.value;
    viewer?.setSupportFinish(finish);
    canvas.dataset.supportFinish=finish;
    rockNote.hidden=!viewer||mode!=='interactive'||finish==='glass';
    const pop=art.querySelector('.studio-pop-out');
    if(pop){
      const u=new URL(pop.href);u.searchParams.set('support',finish);pop.href=u.href;
    }
  }
  const query=new URLSearchParams(location.search).get('finish');
  if([...toothFinish.options].some(option=>option.value===query))toothFinish.value=query;
  const stressLegend=element('studioStressLegend'),stressStatus=element('studioStressStatus');
  stressLegend.querySelector('i').style.background=spectrumGradient();
  let currentField,stressNotice,finishTicket=0;
  let capOffset=[0,0,0];
  let mode='interactive',visible=false,viewer=null,loading=null,failed=false,compatibility=false;

  function paintStress(){
    const live=mode==='interactive'&&viewer!==null;
    stressLegend.hidden=!live||!currentField;
    stressStatus.hidden=!live||!stressNotice;
    if(stressNotice)stressStatus.textContent=window.designI18n.t(stressNotice);
    if(currentField){
      const a3=currentField.scale==='log';
      const note=stressLegend.querySelector('small');
      note.dataset.i18n=a3?'studioA3Note':'studioStressNote';
      note.textContent=window.designI18n.t(note.dataset.i18n);
      stressLegend.querySelector('a').href=a3?'./assets/a3-von-mises/studio.json':'./assets/native-stress-provenance.json';
      stressLegend.querySelector('i').style.background=a3?'linear-gradient(90deg,'+
        currentField.palette.filter((_,i)=>i>0&&(i===1||i%8===0||i===255)).map(rgb=>'rgb('+rgb.join(',')+')').join(',')+')':spectrumGradient();
      const format=new Intl.NumberFormat(window.designI18n.locale(),{maximumSignificantDigits:4});
      element('studioStressMin').textContent=format.format(currentField.min/1e6);
      element('studioStressMax').textContent=format.format(currentField.max/1e6);
    }
  }

  async function selectFinish(){
    if(!viewer)return;
    const ticket=++finishTicket,view=viewer,requested=toothFinish.value;
    currentField=null;
    stressNotice=isStudioStressFinish(requested)?'studioStressLoading':null;
    paintStress();
    try{
      const field=await view.setToothFinish(requested);
      if(ticket!==finishTicket||viewer!==view)return;
      currentField=field;
      stressNotice=null;
    }catch{
      if(ticket!==finishTicket||viewer!==view)return;
      toothFinish.value=canvas.dataset.toothFinish||'resin';
      stressNotice='studioStressUnavailable';
    }
    paintStress();
  }

  function paintCapPosition(offset){
    capOffset=offset;
    const round=value=>Math.round(value*100)/100;
    const [x,y,z]=offset.map(round);
    if(capMode.value==='free'){
      const signed=value=>value>0?`+${value}`:String(value);
      capPosition.value=`X ${signed(x)} · Y ${signed(y)} · Z ${signed(z)} mm`;
    }else{
      const distance=capMode.value==='rail'?-y:z;
      cap.value=String(distance);
      element('studioArtCapValue').value=`${distance} mm`;
    }
  }

  function paintCapMode(){
    const free=capMode.value==='free',rail=capMode.value==='rail';
    const t=window.designI18n.t;
    capSlider.hidden=free;
    capPosition.hidden=!free;
    element('studioArtCapMeasure').textContent=t(rail?'studioRailMeasure':'studioLiftMeasure');
    capHelp.textContent=t(free?'studioFreeHelp':rail?'studioRailHelp':'studioVerticalHelp');
    paintCapPosition(capOffset);
  }

  function updateRuler(){
    const live=mode==='interactive'&&viewer!==null;
    if(toggle.checked&&!live&&!rulerImage.hasAttribute('src'))rulerImage.src=rulerImage.dataset.src;
    ruler.hidden=!toggle.checked||live;
    viewer?.setRuler(toggle.checked&&live).catch(()=>{
      status.textContent='The 3D ruler could not load. Toggle it to retry.';
    });
  }

  function paint(){
    const live=mode==='interactive'&&viewer!==null;
    stage.classList.toggle('studio-live',live);
    canvas.setAttribute('aria-hidden',String(!live));
    photo.hidden=live;
    navigation.hidden=!live;
    capControls.hidden=!live;
    rockNote.hidden=!live||supportFinish.value==='glass';
    interactive.setAttribute('aria-pressed',String(mode==='interactive'));
    reference.setAttribute('aria-pressed',String(mode==='reference'));
    status.textContent=live?`Drag to rotate. Right-drag or use two fingers to pan. Scroll or pinch to zoom.${compatibility?' Using the lightweight 3D preview.':''}`:
      mode==='reference'?'Original artist render.':
      failed?'The 3D artwork could not load. The original render is shown. Select Interactive 3D to retry.':'Preparing the 3D artwork…';
    viewer?.setVisible(live&&visible&&!document.hidden);
    updateRuler();
    paintStress();
  }

  function load(fallbackOnly=false){
    if(mode!=='interactive'||!visible||viewer||loading||failed)return;
    const options={onCapMove:paintCapPosition};
    const fallback=async()=>{
      canvas.replaceChildren();
      const {mountStudioMeshPreview}=await import('./studio-mesh-preview.js?v=4');
      const view=await mountStudioMeshPreview(canvas,options);
      compatibility=true;
      return view;
    };
    loading=(fallbackOnly?fallback():import('./studio-art-view-r16.js?v=6')
      .then(({mountStudioArt})=>mountStudioArt(canvas,options)).catch(fallback))
      .then(view=>{
        viewer=view;
        viewer.setCapMode(capMode.value);
        chooseSupport();
        void selectFinish();
        stage.dataset.art3d='ready';
        canvas.dataset.renderMode=compatibility?'canvas':'webgl';
        if(!compatibility)canvas.querySelector('canvas').addEventListener('webglcontextlost',()=>{
          viewer.setVisible(false);
          viewer=null;
          paint();
          load(true);
        },{once:true});
        paint();
      }).catch(()=>{
        failed=true;
        stage.dataset.art3d='failed';
        paint();
      }).finally(()=>{loading=null;});
  }

  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    paint();
    load();
  },{rootMargin:'120px'}).observe(stage);
  document.addEventListener('visibilitychange',paint);
  interactive.addEventListener('click',()=>{mode='interactive';failed=false;paint();load();});
  reference.addEventListener('click',()=>{mode='reference';paint();});
  toggle.addEventListener('change',updateRuler);
  element('studioArtHome').addEventListener('click',()=>viewer?.reset());
  capMode.addEventListener('change',()=>{
    viewer?.setCapMode(capMode.value);
    paintCapMode();
  });
  cap.addEventListener('input',()=>viewer?.setCap(Number(cap.value)));
  element('studioArtCapReset').addEventListener('click',()=>viewer?.resetCap());
  toothFinish.addEventListener('change',selectFinish);
  supportFinish.addEventListener('change',()=>{
    chooseSupport();
    const url=new URL(location.href);
    url.searchParams.set('support',supportFinish.value);
    history.replaceState(history.state,'',url);
  });
  window.addEventListener('design-language-changed',()=>{paintCapMode();paintStress();});
  paintCapMode();
  paint();
  function updateLinks(){
    for (const link of art.querySelectorAll('.studio-pop-out, .studio-workbench-link a, a[href$="#native74-batch"]')) {
      withCurrentLanguage(link);
    }
  }
  updateLinks();
  window.addEventListener('design-language-changed', updateLinks);
  if (root.dataset.studioEmbed && parent !== window) {
    let lastHeight = 0;
    function reportHeight() {
      const height = Math.ceil(art.getBoundingClientRect().height);
      if (height === lastHeight) return;
      lastHeight = height;
      parent.postMessage({type: 'megalodon-art-height', height}, location.origin);
    }
    new ResizeObserver(reportHeight).observe(art);
    reportHeight();
  }

}
