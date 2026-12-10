import {geographicShape} from './paleomap-geographic-shapes.mjs';
import {projectPoint} from './paleomap-renderer.mjs';

const riverDataUrl = new URL('./data/paleomap/modern-rivers.json', import.meta.url);
const sourceUrl = 'https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-rivers-lake-centerlines/';
const copy = {
  en: ['Global river network', 'Show present-day rivers', 'At 0 Ma, show mapped river centre lines. Smaller rivers appear as you zoom in.', 'Natural Earth 1:50m · v5.0.0', 'The river layer could not load. Toggle it to retry.'],
  zh: ['全球河网', '显示现代河流', '在 0 Ma 切片叠加有制图资料的河流中心线。放大后显示较小的河流。', 'Natural Earth 1:5000 万 · v5.0.0', '未能加载河网。请关闭后重新打开。'],
  de: ['Globales Flussnetz', 'Heutige Flüsse anzeigen', 'Bei 0 Ma erscheinen kartierte Flussmittellinien. Beim Zoomen kommen kleinere Flüsse hinzu.', 'Natural Earth 1:50 Mio. · v5.0.0', 'Flussnetz konnte nicht geladen werden. Aus- und wieder einschalten.'],
  el: ['Παγκόσμιο ποτάμιο δίκτυο', 'Εμφάνιση σημερινών ποταμών', 'Στα 0 Ma εμφανίζονται οι χαρτογραφημένοι άξονες των ποταμών. Με τη μεγέθυνση εμφανίζονται μικρότεροι ποταμοί.', 'Natural Earth 1:50 εκατ. · v5.0.0', 'Δεν ήταν δυνατή η φόρτωση του ποτάμιου δικτύου. Απενεργοποιήστε και ενεργοποιήστε ξανά την προβολή.'],
};

let dataPromise;
function loadRivers() {
  dataPromise ??= fetch(riverDataUrl).then(response => {
    if (!response.ok) throw new Error(`River data returned HTTP ${response.status}`);
    return response.json();
  }).then(data => data.features).catch(error => {
    dataPromise = undefined;
    throw error;
  });
  return dataPromise;
}

function riverPainter() {
  let lastCamera, paths;
  return (ctx, camera, features) => {
    const cameraKey = [camera.width, camera.height, camera.longitude, camera.latitude, camera.zoom, camera.projection, camera.reliefScale].join(':');
    if (lastCamera !== cameraKey) {
      lastCamera = cameraKey;
      const main = [], tributaries = [];
      const maxRank = camera.zoom >= 4 ? 12 : camera.zoom >= 1.8 ? 6 : 4;
      for (const {rank, paths: lines} of features) {
        if (rank > maxRank) break;
        const target = rank <= 2 ? main : tributaries;
        for (const line of lines) target.push(line);
      }
      paths = [tributaries, main].map(coordinates => geographicShape({type:'MultiLineString',coordinates},camera).path);
    }
    ctx.save();
    if (camera.projection === 'flat') {
      const south = projectPoint(camera.longitude, -90, camera).y;
      const boundary = new Path2D();
      boundary.rect(camera.width/2-camera.flatWidth, south-2*camera.flatHeight, 2*camera.flatWidth, 2*camera.flatHeight);
      ctx.clip(boundary);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#253a64';
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = .6;
    ctx.stroke(paths[1]);
    ctx.strokeStyle = '#58c9f1';
    ctx.lineWidth = .88;
    ctx.globalAlpha = .63;
    ctx.stroke(paths[0]);
    ctx.strokeStyle = '#91e4fa';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = .92;
    ctx.stroke(paths[1]);
    ctx.restore();
  };
}

export function createRiverNetwork(host, {requestDraw, language = 'en'} = {}) {
  if (!host) return {setLanguage(){},paint(){},snapshot: async () => () => {}};
  const panel = document.createElement('details');
  panel.className = 'lake-overlays';
  panel.innerHTML = '<summary></summary><label class="check lake-overlay-toggle"><input id="modern-river-network" type="checkbox"><span></span></label><p class="muted fine"></p><div class="lake-history-links"><a target="_blank" rel="noopener"></a></div><p class="muted fine" role="status" hidden></p>';
  host.append(panel);
  const heading = panel.querySelector('summary');
  const input = panel.querySelector('input');
  const caption = panel.querySelector('label span');
  const hint = panel.querySelector('p');
  const source = panel.querySelector('a');
  const status = panel.querySelector('[role=status]');
  source.href = sourceUrl;
  const draw = riverPainter();
  let features;

  function setLanguage(lang) {
    const strings = copy[String(lang).split('-')[0]] ?? copy.en;
    [heading, caption, hint, source, status].forEach((element, index) => {element.textContent = strings[index];});
  }

  input.addEventListener('change', () => {
    status.hidden = true;
    if (input.checked && !features) {
      loadRivers().then(values => {
        features = values;
        requestDraw?.();
      }).catch(() => {status.hidden = !input.checked;});
    }
    requestDraw?.();
  });
  setLanguage(language);
  return {
    setLanguage,
    paint(ctx,camera,{age}) {
      if (input.checked && age === 0 && features) draw(ctx,camera,features);
    },
    async snapshot() {
      const selected = input.checked;
      const values = selected ? await loadRivers().catch(() => features) : null;
      const drawCaptured = riverPainter();
      return (ctx,camera,{age}) => {
        if (values && age === 0) drawCaptured(ctx,camera,values);
      };
    },
  };
}
