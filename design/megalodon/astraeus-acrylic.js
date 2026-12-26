// Both the gallery and the standalone studio update the document language.
// Keep the title, the German subtitle and the inscriptions as supplied.
const item = document.getElementById('astraeus-acrylic');
const labels = {
  de: {
    dimensions: 'Gewölbtes Acrylglas · 20 × 40 mm · 4,0–4,2 mm stark · 2 mm klarer Dichtungsrand',
    front: 'Vorderseite', reverse: 'Rückseite', faces: 'Vorder- und Rückseite',
    side: 'Seitenansicht', download: 'PNG herunterladen',
    drawing: 'Bemaßte Vorder- und Rückseite mit farbigen Spannungskarten des Megalodon-Zahns, kPa-Skalen und QR-Codes',
    profile: 'Schrägansichten beider Seiten mit der Stärke des Acrylglases und den abgerundeten, klaren Kanten'
  },
  el: {
    dimensions: 'Καμπύλο ακρυλικό · 20 × 40 mm · πάχος 4,0–4,2 mm · διαφανές περιθώριο σφράγισης 2 mm',
    front: 'Εμπρός', reverse: 'Πίσω', faces: 'Εμπρόσθια και οπίσθια όψη',
    side: 'Πλάγια όψη', download: 'Λήψη PNG',
    drawing: 'Οι δύο όψεις με διαστάσεις, έγχρωμους χάρτες τάσεων του δοντιού του μεγαλόδοντα, κλίμακες σε kPa και κωδικούς QR',
    profile: 'Λοξές όψεις που δείχνουν το πάχος του ακρυλικού και τις διαφανείς στρογγυλεμένες ακμές'
  }
};
if (item && !document.documentElement.hasAttribute('data-studio-embed')) {
  const fields = [...item.querySelectorAll('[data-acrylic],[data-acrylic-alt]')].map(node => {
    const property = node.dataset.acrylicAlt ? 'alt' : 'textContent';
    return {node, property, key: node.dataset.acrylicAlt || node.dataset.acrylic, en: node[property]};
  });
  function localize() {
    const table = labels[document.documentElement.lang];
    for (const {node, property, key, en} of fields) node[property] = table?.[key] || en;
  }
  localize();
  new MutationObserver(localize).observe(document.documentElement, {attributeFilter: ['lang']});
}
