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
