for (const card of document.querySelectorAll('[data-ct-atlas]')) {
 const select = card.querySelector('select');
 const picture = card.querySelector('img');
 const open = card.querySelector('.ct-atlas-open');
 const download = card.querySelector('.ct-atlas-download');
 const caption = card.querySelector('figcaption');
 const legend = card.querySelector('.ct-atlas-legend');
 select.addEventListener('change', () => {
  const option = select.selectedOptions[0];
  const url = new URL(option.value, open.href);
  open.href = download.href = picture.src = url.href;
  picture.alt = option.textContent.trim();
  caption.textContent = option.dataset.caption;
  if (legend) {
   const kind = option.value.split('-')[2];
   legend.dataset.kind = kind === 'section' ? 'depth' : kind;
  }
 });
}

const launcher=document.querySelector('[data-ct-atlas-3d]');
launcher?.addEventListener('click',()=>{
 const selected=launcher.closest('[data-ct-atlas]').querySelector('select').value;
 const kind=selected.split('-')[2];
 const mode=kind==='density'?'volume':kind==='shape'?'shape':'depth';
 const panel=document.querySelector('#native-cavity-atlas-tools');
 if(panel)panel.dispatchEvent(new CustomEvent('native-cavity-atlas-select',{detail:mode}));
});
