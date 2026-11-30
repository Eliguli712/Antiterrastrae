const groups = [...document.querySelectorAll('.work-group')];
const search = document.getElementById('work-search');
const category = document.getElementById('work-category');
const access = document.getElementById('work-access');
if (new URLSearchParams(location.search).get('access') === 'all') access.value = 'all';
function filter() {
  const query = search.value.trim().toLowerCase();
  let count = 0, entries = 0;
  const publicOnly = access.value === 'public';
  for (const group of groups) {
    const rows = [...group.querySelectorAll('[data-entry]')];
    for (const row of rows) row.hidden = publicOnly && row.dataset.public !== 'true';
    group.hidden = !!((publicOnly && group.dataset.hasPublic !== 'true') || (category.value && group.dataset.category !== category.value) ||
      (query && !(group.dataset.title + ' ' + group.dataset.category.toLowerCase()).includes(query)));
    if (!group.hidden) { count++; entries += rows.filter(row => !row.hidden).length; }
  }
  document.getElementById('work-results').textContent = `${count} groups · ${entries} ${publicOnly ? 'exact public PDFs' : 'catalog entries'}`;
  document.getElementById('work-empty').hidden = count > 0;
}
document.querySelector('.directory-tools').addEventListener('submit', event => event.preventDefault());
search.addEventListener('input', filter); category.addEventListener('change', filter); access.addEventListener('change', filter);
document.getElementById('expand-all').addEventListener('click', () => groups.filter(group => !group.hidden).forEach(group => { group.open = true; }));
document.getElementById('collapse-all').addEventListener('click', () => groups.forEach(group => { group.open = false; }));
const selected = document.getElementById(location.hash.slice(1));
if (selected?.classList.contains('work-group')) {
  if (selected.dataset.hasPublic !== 'true') access.value = 'all';
  selected.open = true;
}
filter();
