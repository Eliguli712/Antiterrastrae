for (const details of document.querySelectorAll('details.paper-entry')) {
  const frame = details.querySelector('iframe[data-reader]');
  if (!frame) continue;
  details.addEventListener('toggle', () => {
    if (details.open) frame.src = frame.dataset.reader;
    else frame.removeAttribute('src');
  });
}
function revealPaper() {
  let id;
  try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  const paper = document.getElementById(id);
  let opened = false;
  for (let item = paper; item; item = item.parentElement) {
    if (!item.matches('details.paper-entry, details.version-timeline') || item.open) continue;
    item.open = true;
    opened = true;
  }
  if (opened) requestAnimationFrame(() => paper.scrollIntoView({ block: 'start' }));
}
addEventListener('hashchange', revealPaper);
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (link && link.getAttribute('href') === location.hash) revealPaper();
});
revealPaper();
