import {boneRamps, fittingColours} from './ray-anatomy-palette.js';

const labels = {
  en: {
    section: 'Horizontal section', full: 'Whole model', above: 'Show above plane', below: 'Show below plane',
    height: 'Plane height', material: 'Surface', bone: 'Bone / source colours', metal: 'Polished stainless steel',
    clear: 'Optical acrylic', opal: 'Iridescent opal', render: 'Ray-traced view', reset: 'Reset camera',
    geometry: 'Tracing geometry', native: 'Full native assembly', reduced: 'Reduced compatibility mesh',
    nativeOptics: 'Full native tracing uses every original triangle in the resting pose. A high-memory GPU is recommended.',
    nativeFailed: 'Full native tracing could not start. Try the reduced compatibility mesh or use the full mesh above.',
    loading: 'Loading geometry…', compiling: 'Preparing ray intersections…', tracing: 'Tracing light paths',
    ready: 'Image passes complete', idle: 'Preparing studio…', retry: 'Retry ray tracing',
    failed: 'This device could not start the ray-traced view. Use the source viewer below or retry.',
    orbit: 'Drag to orbit · scroll or pinch to zoom · arrow keys to orbit',
    moving: 'Interactive preview', water: 'Water ripples', passes: 'Image passes', samples: 'samples per pixel', triangles: 'triangles in the ray-traced view',
    optics: 'The horizontal plane selects the anatomy shown. The finishes are visual experiments under studio lighting.',
  },
  de: {
    section: 'Waagerechter Schnitt', full: 'Gesamtes Modell', above: 'Oberhalb der Ebene', below: 'Unterhalb der Ebene',
    height: 'Ebenenhöhe', material: 'Oberfläche', bone: 'Knochen / Originalfarben', metal: 'Polierter Edelstahl',
    clear: 'Glasklares Acryl', opal: 'Irisierender Opal', render: 'Strahlenverfolgung', reset: 'Kamera zurücksetzen',
    geometry: 'Geometrie der Strahlenverfolgung', native: 'Vollständige Originalmontage', reduced: 'Reduziertes Kompatibilitätsnetz',
    nativeOptics: 'Die vollständige Strahlenverfolgung verwendet alle Originaldreiecke in Ruhepose. Empfohlen wird eine GPU mit großem Speicher.',
    nativeFailed: 'Die vollständige Strahlenverfolgung konnte nicht starten. Wählen Sie das reduzierte Netz oder das vollständige Modell oben.',
    loading: 'Geometrie wird geladen…', compiling: 'Strahlenschnittpunkte werden vorbereitet…', tracing: 'Lichtwege werden berechnet',
    ready: 'Bildberechnung abgeschlossen', idle: 'Studio wird vorbereitet…', retry: 'Strahlenverfolgung erneut starten',
    failed: 'Die Strahlenverfolgung konnte auf diesem Gerät nicht starten. Die Quellansicht bleibt verfügbar.',
    orbit: 'Ziehen zum Drehen · Scrollen oder Aufziehen zum Zoomen · Pfeiltasten zum Drehen',
    moving: 'Interaktive Vorschau', water: 'Wasserwellen', passes: 'Bilddurchgänge', samples: 'Lichtpfade pro Pixel', triangles: 'Dreiecke in der Strahlenverfolgung',
    optics: 'Die waagerechte Ebene legt die sichtbare Anatomie fest. Die Oberflächen zeigen Materialvarianten unter Studiolicht.',
  },
  el: {
    section: 'Οριζόντια τομή', full: 'Ολόκληρο το μοντέλο', above: 'Πάνω από το επίπεδο', below: 'Κάτω από το επίπεδο',
    height: 'Ύψος επιπέδου', material: 'Επιφάνεια', bone: 'Οστό / αρχικά χρώματα', metal: 'Γυαλισμένος ανοξείδωτος χάλυβας',
    clear: 'Διαφανές ακρυλικό', opal: 'Ιριδίζων οπάλιος', render: 'Ανίχνευση ακτίνων', reset: 'Επαναφορά κάμερας',
    geometry: 'Γεωμετρία ακτίνων', native: 'Πλήρης αρχική συναρμολόγηση', reduced: 'Μειωμένο πλέγμα συμβατότητας',
    nativeOptics: 'Η πλήρης ανίχνευση χρησιμοποιεί όλα τα αρχικά τρίγωνα σε στάση ηρεμίας. Συνιστάται GPU με μεγάλη μνήμη.',
    nativeFailed: 'Η πλήρης ανίχνευση δεν ξεκίνησε. Επιλέξτε το μειωμένο πλέγμα ή το πλήρες μοντέλο παραπάνω.',
    loading: 'Φόρτωση γεωμετρίας…', compiling: 'Προετοιμασία τομών ακτίνων…', tracing: 'Υπολογισμός διαδρομών φωτός',
    ready: 'Οι υπολογισμοί ολοκληρώθηκαν', idle: 'Προετοιμασία στούντιο…', retry: 'Δοκιμάστε ξανά',
    failed: 'Η ανίχνευση ακτίνων δεν ξεκίνησε σε αυτή τη συσκευή. Η προβολή πηγής παραμένει διαθέσιμη.',
    orbit: 'Σύρετε ή χρησιμοποιήστε τα βέλη για περιστροφή · κάντε κύλιση για ζουμ',
    moving: 'Διαδραστική προεπισκόπηση', water: 'Κυματισμοί νερού', passes: 'Περάσματα εικόνας', samples: 'δείγματα ανά εικονοστοιχείο', triangles: 'τρίγωνα στην ανίχνευση ακτίνων',
    optics: 'Το οριζόντιο επίπεδο επιλέγει την ορατή ανατομία. Οι επιφάνειες παρουσιάζουν υλικά σε φωτισμό στούντιο.',
  },
  zh: {
    section: '水平剖切', full: '完整模型', above: '保留平面上方', below: '保留平面下方',
    height: '截面高度', material: '表面材质', bone: '骨骼 / 原始配色', metal: '抛光不锈钢',
    clear: '光学透明亚克力', opal: '虹彩欧珀', render: '光线追踪', reset: '重置视角',
    geometry: '光追几何', native: '完整原始装配', reduced: '兼容性简化网格',
    nativeOptics: '全模型光追在静态姿态下使用所有原始三角面，建议使用显存充足的 GPU。',
    nativeFailed: '无法启动全模型光追。可改用兼容性简化网格，或继续使用上方的完整模型。',
    loading: '正在加载几何…', compiling: '正在准备求交计算…', tracing: '正在计算光路',
    ready: '图像计算完成', idle: '正在准备渲染…', retry: '重试光线追踪',
    failed: '此设备无法启动光线追踪。可继续使用原始模型查看器。',
    orbit: '拖动或按方向键旋转 · 滚动或捏合缩放',
    moving: '交互预览', water: '水波纹', passes: '图像计算轮次', samples: '条光路 / 像素', triangles: '个参与追踪的三角面',
    optics: '水平截面定义显示的解剖范围。材质选项展示同一几何模型在工作室照明下的表面效果。',
  },
};

const anatomyLabels = {
  en: {
    mode: 'Anatomy gradient', legend: 'Anatomical colours',
    head: 'Skull, jaw and hyoids', spine: 'Spine and tail',
    thorax: 'Ribs and chest', limbs: 'Limbs and girdles', fittings: 'Mount hardware',
  },
  de: {
    mode: 'Anatomischer Farbverlauf', legend: 'Anatomische Farben',
    head: 'Schädel, Kiefer und Zungenbein', spine: 'Wirbelsäule und Schwanz',
    thorax: 'Rippen und Brustkorb', limbs: 'Gliedmaßen und Gürtel', fittings: 'Montageteile',
  },
  el: {
    mode: 'Ανατομική διαβάθμιση', legend: 'Ανατομικά χρώματα',
    head: 'Κρανίο, γνάθος και υοειδή', spine: 'Σπονδυλική στήλη και ουρά',
    thorax: 'Πλευρές και θώρακας', limbs: 'Άκρα και ζώνες', fittings: 'Εξαρτήματα στήριξης',
  },
  zh: {
    mode: '解剖渐变色', legend: '解剖结构配色',
    head: '颅骨、下颌及舌骨', spine: '脊柱和尾部',
    thorax: '肋骨和胸廓', limbs: '四肢及肢带', fittings: '装配零件',
  },
};

export function mountRayPanel(host, options = {}) {
  const lang = (options.lang ?? document.documentElement.lang).split('-')[0];
  const t = labels[lang] ?? labels.en;
  t.lapis=({en:'Lapis crystal',zh:'青金石晶面',el:'Λάπις λάζουλι',de:'Lapislazuli'})[lang]||'Lapis crystal';
  const anatomy = anatomyLabels[lang] ?? anatomyLabels.en;
  // The full-body pages use the default V4 asset. Cranial exhibits supply a different asset.
  const hasAnatomy = !options.asset;
  const swatches = {...boneRamps, fittings: Object.values(fittingColours)};
  const legend = hasAnatomy ? `
    <ul class="ray-anatomy-legend" aria-label="${anatomy.legend}">
      ${Object.entries(swatches).map(([region, ramp]) =>
        `<li><span class="ray-anatomy-swatch" style="background:linear-gradient(90deg,${ramp.join(',')})" aria-hidden="true"></span>${anatomy[region]}</li>`).join('')}
    </ul>` : '';
  const number = new Intl.NumberFormat(lang || 'en', { maximumFractionDigits: 1 });
  const labelId = `ray-${crypto.randomUUID()}`;
  host.classList.add('ray-panel');
  host.innerHTML = `
    <div class="ray-settings">
      <label>${t.material}<select data-ray-material>${hasAnatomy ? `<option value="anatomy">${anatomy.mode}</option>` : ''}${['bone','metal','clear','opal','lapis'].map(n => `<option value="${n}">${t[n]}</option>`).join('')}</select></label>
      ${options.nativeAsset ? `<label>${t.geometry}<select data-ray-geometry><option value="native">${t.native}</option><option value="reduced">${t.reduced}</option></select></label>` : ''}
      <label>${t.section}<select data-ray-clip><option value="full">${t.full}</option><option value="above">${t.above}</option><option value="below">${t.below}</option></select></label>
      <label class="ray-height">${t.height}<span><input data-ray-height type="range" min="0" max="100" step="0.25" value="50" disabled><output data-ray-height-value>50%</output></span></label>
      <button type="button" data-ray-reset>${t.reset}</button>
    </div>
    <div class="ray-scene">
      ${hasAnatomy ? '<div class="ray-water" aria-hidden="true" hidden></div>' : ''}
      <div class="ray-canvas" tabindex="0" aria-label="${t.render}. ${t.orbit}" aria-describedby="${labelId}"></div>
      <div class="ray-placeholder"></div>
    </div>
    <div class="ray-readout">
      <span id="${labelId}" data-ray-status role="status">${t.idle}</span>
      <output data-ray-samples aria-live="off"></output>
      <label class="ray-quality">${t.passes}<select data-ray-passes><option>12</option><option>24</option><option>48</option><option>96</option></select></label>
      <button type="button" data-ray-retry hidden>${t.retry}</button>
    </div>
    ${hasAnatomy ? `<label class="ray-water-control"><input type="checkbox" data-ray-water checked> ${t.water}</label>` : ''}
    ${legend}
    <p class="ray-help">${t.orbit}</p>
    ${options.nativeAsset ? `<p class="ray-note">${t.nativeOptics}</p>` : ''}
    <p class="ray-note">${t.optics}</p>`;
  const stage = host.querySelector('.ray-canvas');
  const placeholder = host.querySelector('.ray-placeholder');
  const water = host.querySelector('.ray-water');
  const waterControl = host.querySelector('[data-ray-water]');
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let waterObserver;
  if (water) {
    waterControl.checked = !motionPreference.matches;
    water.hidden = !waterControl.checked;
    waterControl.addEventListener('change', () => { water.hidden = !waterControl.checked; });
    if ('IntersectionObserver' in window) {
      waterObserver = new IntersectionObserver(entries => {
        water.classList.toggle('ray-water-visible', entries.some(entry => entry.isIntersecting));
      });
      waterObserver.observe(water.parentElement);
    } else {
      water.classList.add('ray-water-visible');
    }
  }
  const status = host.querySelector('[data-ray-status]');
  const samples = host.querySelector('[data-ray-samples]');
  const material = host.querySelector('[data-ray-material]');
  const geometry = host.querySelector('[data-ray-geometry]');
  const disclosure = options.nativeAsset && host.closest('details');
  const mode = host.querySelector('[data-ray-clip]');
  const height = host.querySelector('[data-ray-height]');
  const heightValue = host.querySelector('[data-ray-height-value]');
  const retry = host.querySelector('[data-ray-retry]');
  const passes = host.querySelector('[data-ray-passes]');
  passes.value = String(options.targetSamples ?? (host.clientWidth > 600 ? (hasAnatomy ? 48 : 24) : 12));
  if (options.poster) {
    const img = new Image();
    img.src = options.poster;
    img.alt = '';
    img.decoding = 'async';
    placeholder.append(img);
  }
  material.value = options.defaultMaterial ?? (hasAnatomy ? 'anatomy' : 'bone');
  const anatomyLegend = host.querySelector('.ray-anatomy-legend');
  function updateLegend() {
    if (anatomyLegend) anatomyLegend.hidden = material.value !== 'anatomy';
  }
  updateLegend();
  let disposed = false;
  let hasFrame = false;
  let viewer;
  let run = 0;
  let observer;

  function onStatus(report) {
    const {phase, samples: count, targetSamples, triangles} = report;
    if (host.dataset.phase !== phase) {
      host.dataset.phase = phase;
      status.textContent = t[phase] ?? t.idle;
      retry.hidden = phase !== 'error';
    }
    if (typeof count === 'number') {
      const countLabel = number.format(count);
      host.dataset.samples = String(count);
      samples.textContent = `${countLabel}${targetSamples ? ' / '+number.format(targetSamples) : ''} ${t.samples}${triangles ? ' · '+number.format(triangles)+' '+t.triangles : ''}`;
    }
    if (phase === 'error') status.textContent = geometry?.value === 'native' ? t.nativeFailed : t.failed;
    hasFrame ||= count > 0 || phase === 'ready' || phase === 'moving';
    placeholder.hidden = hasFrame && phase !== 'error';
  }

  function changeSection() {
    height.disabled = mode.value === 'full';
    heightValue.value = `${number.format(Number(height.value))}%`;
    viewer?.setSection(mode.value === 'full' ? null : Number(height.value) / 100, mode.value);
  }

  async function start() {
    const current = ++run;
    observer?.disconnect();
    viewer?.dispose();
    viewer = undefined;
    stage.replaceChildren();
    samples.textContent = '';
    hasFrame = false;
    onStatus({phase: 'loading', samples: 0});
    try {
      const native = geometry?.value === 'native';
      const [{mountRayViewer}, asset] = await Promise.all([
        import('./ray-viewer.js?v=20261214'),
        native ? options.nativeAsset() : options.asset,
      ]);
      if (disposed || current !== run) return;
      const target = Number(passes.value);
      const next = await mountRayViewer(stage, {
        asset,
        material: material.value,
        section: mode.value === 'full' ? null : Number(height.value) / 100,
        sectionSide: mode.value,
        targetSamples: target,
        interactivePreview: hasAnatomy && !native,
        onStatus(report) {
          if (!disposed && current === run) onStatus(report);
        },
      });
      if (disposed || current !== run) {
        next?.dispose();
        return;
      }
      viewer = next;
      viewer?.setMaterial(material.value);
      if (target !== Number(passes.value)) viewer?.setTargetSamples(Number(passes.value));
      changeSection();
    } catch (error) {
      if (!disposed && current === run) {
        console.warn('Ray tracing setup failed:', error);
        onStatus({phase: 'error', samples: 0});
      }
    }
  }

  function releaseClosedView() {
    if (disclosure.open) {
      void start();
      return;
    }
    ++run;
    viewer?.dispose();
    viewer = undefined;
    stage.replaceChildren();
    hasFrame = false;
    onStatus({phase:'idle', samples:0});
  }

  material.addEventListener('change', () => {
    updateLegend();
    viewer?.setMaterial(material.value);
  });
  passes.addEventListener('change', () => viewer?.setTargetSamples(Number(passes.value)));
  mode.addEventListener('change', changeSection);
  height.addEventListener('input', changeSection);
  retry.addEventListener('click', start);
  geometry?.addEventListener('change', start);
  host.querySelector('[data-ray-reset]').addEventListener('click', () => viewer?.resetCamera());
  if (disclosure) {
    disclosure.addEventListener('toggle',releaseClosedView);
    if (disclosure.open) void start();
  } else if (options.defer && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void start();
    }, {rootMargin: '100px'});
    observer.observe(host);
  } else {
    void start();
  }

  return {
    dispose() {
      disposed = true;
      ++run;
      observer?.disconnect();
      disclosure?.removeEventListener('toggle',releaseClosedView);
      waterObserver?.disconnect();
      viewer?.dispose();
      host.replaceChildren();
    },
  };
}

for (const host of document.querySelectorAll('[data-ray-auto]')) {
  mountRayPanel(host, {
    asset: host.dataset.rayAsset || undefined,
    poster: host.dataset.rayPoster || undefined,
    defaultMaterial: host.dataset.rayMaterial || undefined,
    defer: true,
  });
}
