try {
  const response = await fetch(new URL('../publications/work-directory.json', import.meta.url));
  if (!response.ok) throw new Error('The directory could not load.');
  const directory = await response.json();
  const id = new URLSearchParams(location.search).get('entry');
  let found;
  for (const group of directory.groups) {
    const entry = group.entries.find(item => item.id === id);
    if (entry) { found = {group, entry}; break; }
  }
  if (!found) throw new Error('This entry is not in the supplied catalog.');
  const {group, entry} = found;
  document.title = `${group.title} · Catalog version`;
  document.getElementById('library-title').textContent = entry.title;
  document.getElementById('library-category').textContent = group.category;
  document.getElementById('library-meta').textContent = [entry.kind === 'archive' ? 'Source archive' : (entry.pages ? `${entry.pages} pages` : 'Page count not recorded'), entry.listed_size, entry.saved_date].filter(Boolean).join(' · ');
  const access = document.getElementById('edition-access');
  if (entry.public_edition) {
    const open = document.getElementById('public-pdf');
    open.href = entry.public_edition.file;
    open.hidden = false;
    access.textContent = 'This catalog version is available as a public PDF.';
  } else {
    access.textContent = 'This catalog version is currently indexed with account-only library access.';
    const source = new URL(entry.library_url);
    if (source.protocol === 'https:' && source.hostname === 'chatgpt.com' && source.pathname === '/library') {
      document.getElementById('library-open').href = source.href;
      document.getElementById('library-private').hidden = false;
    }
  }
  if (group.hosted_document) {
    const hosted = document.getElementById('hosted-copy');
    hosted.href = `reader.html?paper=${encodeURIComponent(group.hosted_document)}`; hosted.hidden = false;
  }
  document.getElementById('directory-back').href = `research-index.html?access=all#work-${group.id}`;
  document.getElementById('library-status').textContent = '';
} catch (error) {
  document.getElementById('library-status').textContent = error.message;
}
