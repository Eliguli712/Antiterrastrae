import {stellarText} from './stellar.js';
import {boneRamps, fittingColours} from './ray-anatomy-palette.js';

const locales = ['en', 'de', 'el', 'zh'];
const copy = {
  en: {
    controls: 'Model appearance', material: 'Surface', anatomy: 'Anatomy gradient', source: 'Original source colours',
    metal: 'Polished stainless steel', opal: 'Iridescent opal', studio: 'Interactive physically based material preview.',
    section: 'Horizontal section', full: 'Whole model', above: 'Above the plane', below: 'Below the plane',
    height: 'Plane height', water: 'Water ripples', legend: 'Anatomical colours',
    head: 'Skull, jaw and hyoids', spine: 'Spine and tail', thorax: 'Ribs and chest', limbs: 'Limbs and girdles', fittings: 'Mount hardware',
  },
  de: {
    controls: 'Modelldarstellung', material: 'Oberfläche', anatomy: 'Anatomischer Farbverlauf', source: 'Originalfarben des Modells',
    metal: 'Polierter Edelstahl', opal: 'Irisierender Opal', studio: 'Interaktive, physikalisch basierte Materialvorschau.',
    section: 'Waagerechter Schnitt', full: 'Gesamtes Modell', above: 'Oberhalb der Ebene', below: 'Unterhalb der Ebene',
    height: 'Ebenenhöhe', water: 'Wasserwellen', legend: 'Anatomische Farben',
    head: 'Schädel, Kiefer und Zungenbein', spine: 'Wirbelsäule und Schwanz', thorax: 'Rippen und Brustkorb', limbs: 'Gliedmaßen und Gürtel', fittings: 'Montageteile',
  },
  el: {
    controls: 'Εμφάνιση μοντέλου', material: 'Επιφάνεια', anatomy: 'Ανατομική διαβάθμιση', source: 'Αρχικά χρώματα μοντέλου',
    metal: 'Γυαλισμένος ανοξείδωτος χάλυβας', opal: 'Ιριδίζων οπάλιος', studio: 'Διαδραστική προεπισκόπηση υλικού με φωτισμό βάσει φυσικής.',
    section: 'Οριζόντια τομή', full: 'Ολόκληρο το μοντέλο', above: 'Πάνω από το επίπεδο', below: 'Κάτω από το επίπεδο',
    height: 'Ύψος επιπέδου', water: 'Κυματισμοί νερού', legend: 'Ανατομικά χρώματα',
    head: 'Κρανίο, γνάθος και υοειδή', spine: 'Σπονδυλική στήλη και ουρά', thorax: 'Πλευρές και θώρακας', limbs: 'Άκρα και ζώνες', fittings: 'Εξαρτήματα στήριξης',
  },
  zh: {
    controls: '模型外观', material: '表面配色', anatomy: '解剖渐变色', source: '模型原始配色',
    metal: '抛光不锈钢', opal: '虹彩欧珀', studio: '交互式物理材质预览。',
    section: '水平剖切', full: '完整模型', above: '保留平面上方', below: '保留平面下方',
    height: '截面高度', water: '水波纹', legend: '解剖结构配色',
    head: '颅骨、下颌及舌骨', spine: '脊柱和尾部', thorax: '肋骨和胸廓', limbs: '四肢及肢带', fittings: '装配零件',
  },
};

export function createNativeExhibitControls({region, toolbar, language, onMaterial, onSection}) {
  const locale = typeof language === 'number' ? locales[language] : language?.split('-')[0];
  const t = copy[locale] ?? copy.en;
  const percentage = new Intl.NumberFormat(locale || 'en', {style: 'percent', maximumFractionDigits: 2});
  const panel = document.createElement('div');
  panel.className = 'native-exhibit-controls';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', t.controls);
  const swatches = {...boneRamps, fittings: Object.values(fittingColours)};
  panel.innerHTML = `
    <div class="ray-settings">
      <label>${t.material}<select id="native-appearance"><option value="lapis">${stellarText()[0]}</option><option value="anatomy">${t.anatomy}</option><option value="source">${t.source}</option><option value="metal">${t.metal}</option><option value="opal">${t.opal}</option></select></label>
      <label>${t.section}<select id="native-section"><option value="full">${t.full}</option><option value="above">${t.above}</option><option value="below">${t.below}</option></select></label>
      <label class="ray-height">${t.height}<span><input id="native-section-height" type="range" min="0" max="100" step="0.25" value="50" disabled><output for="native-section-height"></output></span></label>
      <label class="native-water-toggle"><input id="native-water" type="checkbox"> ${t.water}</label>
    </div>
    <p class="ray-note" data-native-studio hidden>${t.studio}</p>
    <ul class="ray-anatomy-legend" aria-label="${t.legend}">
      ${Object.entries(swatches).map(([part, ramp]) => `<li><span class="ray-anatomy-swatch" aria-hidden="true" style="background:linear-gradient(90deg,${ramp.join(',')})"></span>${t[part]}</li>`).join('')}
    </ul>`;
  toolbar.after(panel);

  const material = panel.querySelector('#native-appearance');
  const side = panel.querySelector('#native-section');
  const height = panel.querySelector('#native-section-height');
  const readout = panel.querySelector('output');
  const legend = panel.querySelector('.ray-anatomy-legend');
  legend.hidden = material.value !== "anatomy";
  const studio = panel.querySelector('[data-native-studio]');
  const rippleToggle = panel.querySelector('#native-water');
  const water = document.createElement('div');
  water.className = 'ray-water native-water';
  water.setAttribute('aria-hidden', 'true');
  region.classList.add('native-exhibit-stage');
  region.prepend(water);
  rippleToggle.checked = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  const section = () => ({side: side.value, height: Number(height.value) / 100});
  const updateSection = () => {
    const selection = section();
    height.disabled = selection.side === 'full';
    readout.value = percentage.format(selection.height);
    onSection(selection);
  };
  const updateWater = () => { water.hidden = panel.hidden || !rippleToggle.checked; };
  readout.value = percentage.format(section().height);
  updateWater();

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      water.classList.toggle('ray-water-visible', entry.isIntersecting);
    });
    observer.observe(region);
  } else {
    water.classList.add('ray-water-visible');
  }

  material.addEventListener('change', () => {
    legend.hidden = material.value !== 'anatomy';
    studio.hidden = !['metal','lapis','opal'].includes(material.value);
    void Promise.resolve(onMaterial(material.value)).catch(error=>console.warn('Cynthiacetus surface material:',error));
  });
  side.addEventListener('change', updateSection);
  height.addEventListener('input', updateSection);
  rippleToggle.addEventListener('change', updateWater);
  return {
    get material() { return material.value; },
    get section() { return section(); },
    setMeshActive(active) {
      panel.hidden = !active;
      updateWater();
    },
  };
}
