(function () {
  const panel = document.getElementById('portfolio-search');
  const query = document.getElementById('portfolio-search-query');
  const status = document.getElementById('portfolio-search-status');
  const results = document.getElementById('portfolio-search-results');
  const entries = new Map();
  const visibleLimit = 10;
  const key = text => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  function add(href, text, category, aliases = '', download = null) {
    const title = text.trim().replace(/\s+/g, ' ');
    if (!href || !title) return;
    const url = new URL(href, document.baseURI);
    if (!['http:', 'https:'].includes(url.protocol)) return;
    const existing = entries.get(url.href);
    const words = key([title, category, aliases].join(' '));
    if (existing) existing.words += ' ' + words;
    else entries.set(url.href, { href: url.href, title, category, words, download, titleKey: key(title) });
  }

  for (const [selector, category] of [
    ['.exhibit-shortcuts a', 'Exhibit or resource'],
    ['.section-nav a[href^="#"]', 'Portfolio section'],
    ['.research-pub-list a', 'Research'],
    ['#bone-study a', 'Topology optimization'],
    ['#saveCvMenu [download]', 'CV download'],
  ]) {
    for (const link of document.querySelectorAll(selector)) {
      add(link.getAttribute('href'), link.getAttribute('aria-label') || link.textContent, category,
        link.dataset.searchTerms, link.getAttribute('download'));
    }
  }
  for (const paper of document.querySelectorAll('.paper-entry[id^="paper-"]')) {
    const summary = paper.querySelector('summary');
    add('#' + paper.id, summary?.querySelector('strong')?.textContent || '', 'Paper', summary?.textContent);
  }
  for (const project of document.querySelectorAll('article.entry[id]')) {
    const title = project.querySelector('h3');
    add('#' + project.id, title?.textContent || '', 'Project', project.querySelector('.subline')?.textContent);
  }

  function render() {
    const phrase = key(query.value);
    results.replaceChildren();
    results.hidden = true;
    status.textContent = '';
    if (!phrase) return;

    const terms = phrase.split(' ');
    const matches = [...entries.values()]
      .filter(entry => terms.every(term => entry.words.includes(term)))
      .sort((a, b) => Number(b.titleKey.includes(phrase)) - Number(a.titleKey.includes(phrase)) ||
        Number(b.titleKey.startsWith(phrase)) - Number(a.titleKey.startsWith(phrase)) || a.title.localeCompare(b.title));
    if (!matches.length) {
      status.textContent = 'No matching projects, papers or downloads.';
      return;
    }

    const shown = matches.slice(0, visibleLimit);
    status.textContent = shown.length < matches.length ? `Showing ${shown.length} of ${matches.length} results.`
      : `${matches.length} ${matches.length === 1 ? 'result' : 'results'}.`;
    for (const entry of shown) {
      const row = document.createElement('li');
      const link = document.createElement('a');
      const category = document.createElement('span');
      link.href = entry.href;
      link.textContent = entry.title;
      if (entry.download !== null) link.download = entry.download;
      category.textContent = entry.category;
      row.append(link, category);
      results.append(row);
    }
    results.hidden = false;
  }

  panel.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    render();
  });
  query.addEventListener('input', render);
  panel.hidden = false;
})();
