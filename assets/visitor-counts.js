(() => {
  if ((window.top !== window.self) || window.__liveOrcaCounts) return;
  const automation = /bot\b|crawler|spider|headless|lighthouse|pagespeed|prerender|facebookexternalhit|meta-external(?:agent|fetcher)|slurp|googleother|google-inspectiontool/i;
  if (navigator.webdriver === true || automation.test(navigator.userAgent)) return;
  window.__liveOrcaCounts = true;
  const endpoint = 'https://liveorca-visitor-activity.vercel.app/api/visitors';
  const scopes = {
    'live-orca.vercel.app': '/orca',
    'vrontiki-cynth.vercel.app': '/cynthiacetus',
    'moling-atlas-mobile.vercel.app': '/moling-atlas-mobile'
  };
  const raw = location.pathname.replace(/\.html?$/i,'').replace(/\/$/,'').replace(/\/index$/,'');
  const path = ((scopes[location.hostname] || '') + raw)
    .replace(/^\/Antiterrastrae(?=\/|$)/i,'')
    .replace(/^\/cv$/,'')
    .replace(/^\/orca$/,'/orca/gallery') || '/';
  if (!/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]*$/i.test(path) || path.length > 170) return;
  const homeFirstScreen = path === '/' && raw === '';
  const galleryFirstScreen = path === '/design/megalodon/gallery';
  const firstScreen = homeFirstScreen || galleryFirstScreen;
  const random = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2,'0')).join('');
  const view = random();
  let session = random();
  try {
    session = sessionStorage.getItem('liveorca_tab') || session;
    sessionStorage.setItem('liveorca_tab',session);
  } catch { /* Browser storage is optional. */ }
  function deviceClass() {
    const agent = navigator.userAgent;
    if (/iPad|Tablet|Silk|PlayBook/i.test(agent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
        (/Android/i.test(agent) && !/Mobile/i.test(agent))) return 'tablet';
    if (navigator.userAgentData?.mobile || /iPhone|iPod|Android.+Mobile|Windows Phone|Mobile/i.test(agent)) return 'phone';
    if (/Windows NT|Macintosh|X11|CrOS|Linux x86|Linux aarch/i.test(agent)) return 'desktop';
    return 'unknown';
  }

  const measureDevice = location.origin === 'https://liveorca.com' &&
    navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1';
  const visitStateKey = 'liveorca_device_visit';
  const visitWindow = 30 * 60 * 1000;
  let visitState;
  function refreshVisit() {
    let storage;
    try {
      storage = window.localStorage;
      const stored = storage.getItem(visitStateKey);
      if (stored) visitState = JSON.parse(stored);
    } catch {
      try {
        storage = window.sessionStorage;
        const stored = storage.getItem(visitStateKey);
        if (stored) visitState = JSON.parse(stored);
      } catch { storage = undefined; }
    }
    const at = Date.now();
    const prior = visitState;
    const id = /^[0-9a-f]{32}$/.test(prior?.id || '') &&
      Number.isFinite(prior.at) && at >= prior.at && at - prior.at < visitWindow ? prior.id : random();
    visitState = {id, at};
    try { storage?.setItem(visitStateKey, JSON.stringify(visitState)); }
    catch { /* The in-memory token still deduplicates heartbeats for this page. */ }
    return {visit: id, device: deviceClass()};
  }

  async function deviceFields() {
    if (!measureDevice) return {};
    if (!navigator.locks) return refreshVisit();
    try { return await navigator.locks.request(visitStateKey, refreshVisit); }
    catch { return refreshVisit(); }
  }

  const translations = {
    zh: {title:'访问统计', labels:['全站在线','本页在线','全站累计','本页累计'],
      definition:'在线按最近两分半内发送信号的可见标签页估计。新统计过滤可识别的爬虫和自动化浏览器。',
      resumed:(date,baseline,pageHasBaseline,source)=>source==='blob'
        ? `计数于 ${date} 迁移。全站累计接续原存储。${pageHasBaseline ? '本页累计也接续原记录。' : '本页从迁移时起计。'}`
        : baseline
          ? `计数于 ${date} 恢复。全站累计包含 ${baseline} 的已核实记录，停用期间的访问无法补计。${pageHasBaseline ? '本页累计也包含同日的已核实记录。' : '本页从恢复时起计。'}`
          : `全站和本页均从 ${date} 起计。`,
      stale:'暂时无法刷新', snapshot:'最近可用记录', online:'在线', visits:'次访问', byDevice:'按设备分类的独立会话数据', about:'统计说明'},
    en: {title:'Visitor activity', labels:['Site online','Page online','Site visits','Page visits'],
      definition:'Online estimates visible tabs active within 2½ minutes. New measurements exclude detected crawlers and automated browsers.',
      resumed:(date,baseline,pageHasBaseline,source)=>source==='blob'
        ? `Counting moved to the new database on ${date}. The site total carries forward the original count. ${pageHasBaseline ? 'The page total also carries forward its original count.' : 'This page is counted from the migration.'}`
        : baseline
          ? `Counting resumed on ${date}. The site total includes a verified snapshot from ${baseline} and omits unrecorded activity during the outage. ${pageHasBaseline ? 'The page total includes its snapshot from the same date.' : 'This page is counted from the restart.'}`
          : `Site and page visits are counted from ${date}.`,
      stale:'Update unavailable', snapshot:'Last available reading', online:'online', visits:'visits', byDevice:'Distinct visits by device · data', about:'About these counts'}
  };
  const details = document.createElement('details');
  details.className = 'liveorca-counts';
  details.open = firstScreen;
  details.classList.toggle('liveorca-counts--first-screen', firstScreen);
  const style = document.createElement('style');
  style.textContent = `
  .liveorca-counts { position:relative; z-index:1; box-sizing:border-box; max-width:45rem; margin:1.25rem auto; padding:.75rem 1rem; border:1px solid #79a6a55c; border-radius:.7rem; font: .83rem/1.45 system-ui,sans-serif; color:inherit; }
  .liveorca-counts summary { cursor:pointer; font-weight:650; }
  .liveorca-counts .reading { margin-inline-start:.65rem; opacity:.87; font-variant-numeric:tabular-nums; }
  .liveorca-counts dl { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.65rem; margin:.8rem 0 .4rem; }
  .liveorca-counts dt { opacity:.8; }
  .liveorca-counts dd { margin:.17rem 0 0; font-size:1.25rem; font-weight:650; font-variant-numeric:tabular-nums; }
  .liveorca-counts p { margin:.5rem 0 0; opacity:.82; }
  @media(max-width:560px){ .liveorca-counts { margin-inline:.85rem; } .liveorca-counts dl { grid-template-columns:repeat(2,minmax(0,1fr)); } }
  .liveorca-counts--first-screen { grid-column:1 / -1; width:100%; max-width:none; margin:.6rem 0; padding:.5rem .7rem; }
  .liveorca-counts--first-screen dl { grid-template-columns:repeat(4,minmax(0,1fr)); gap:.4rem; margin:.35rem 0 .2rem; }
  .liveorca-counts--first-screen dt { font-size:.7rem; }
  .liveorca-counts--first-screen dd { margin:0; font-size:1.05rem; }
  .liveorca-counts--first-screen[open][data-live] .reading { display:none; }
  .liveorca-counts--first-screen .liveorca-counts-about { font-size:.75rem; }
  .liveorca-counts-about summary { font-weight:500; }
  .study-entry-content > .liveorca-counts--first-screen { margin:0; }`;
  document.head.append(style);
  const summary = document.createElement('summary');
  const summaryTitle = document.createElement('span');
  const reading = document.createElement('span');
  reading.className = 'reading';
  summary.append(summaryTitle, reading);
  const list = document.createElement('dl');
  details.append(summary,list);
  const cells = translations.en.labels.map(() => {
    const card = document.createElement('div');
    const term = document.createElement('dt');
    const value = document.createElement('dd');
    value.textContent = '—';
    card.append(term,value);
    list.append(card);
    return {term,value};
  });
  let noteContainer = details;
  let about;
  if (firstScreen) {
    noteContainer = document.createElement('details');
    noteContainer.className = 'liveorca-counts-about';
    about = document.createElement('summary');
    noteContainer.append(about);
    details.append(noteContainer);
  }
  const note = document.createElement('p');
  noteContainer.append(note);
  let aggregateLink;
  if (location.origin === 'https://liveorca.com') {
    aggregateLink = document.createElement('a');
    aggregateLink.href = endpoint;
    const deviceNote = document.createElement('p');
    deviceNote.append(aggregateLink);
    noteContainer.append(deviceNote);
  }
  const footer = document.querySelector('footer');
  // The biosonar page has a full-viewport simulation. Keep visitor details
  // in the scrolling article, outside the interactive canvas stacking context.
  const biosonar=document.querySelector('#cvPage .sheet');
  if (biosonar && document.getElementById('atStart')) biosonar.append(details);
  else if (footer) footer.before(details);
  else document.body.append(details);
  if (homeFirstScreen) document.querySelector('.portfolio-identity')?.after(details);
  if (galleryFirstScreen) {
    const introduction = document.querySelector('main > .introduction');
    const dialog = document.querySelector('#native-study-gateway');
    const heading = dialog?.querySelector('.study-entry-heading');
    const study = document.querySelector('#native74-batch');
    const studyAnchors = new Set(['#native-statistics', '#native-study-statistics']);
    function placeGalleryCounts() {
      if (dialog?.open && heading) {
        if (heading.nextElementSibling !== details) heading.after(details);
      } else if (study && studyAnchors.has(location.hash)) {
        const statistics = study.querySelector('#native-statistics') || study;
        if (statistics.firstElementChild !== details) {
          statistics.prepend(details);
          // Moving out of the modal changes the height of the study anchor.
          (study.querySelector(location.hash) || statistics).scrollIntoView({block:'start'});
        }
      } else if (introduction && introduction.previousElementSibling !== details) {
        introduction.before(details);
      }
    }
    placeGalleryCounts();
    const galleryPlacement = new MutationObserver(placeGalleryCounts);
    if (dialog) galleryPlacement.observe(dialog,{attributes:true,attributeFilter:['open']});
    if (study) galleryPlacement.observe(study,{childList:true});
    window.addEventListener('hashchange',placeGalleryCounts);
  }
  // Precise counts from the last verified public aggregate before cutover.
  const published = {at:Date.parse('2026-12-14T20:49:21.235Z'), siteVisits:634};
  const publishedPages = {'/':221, '/orca/gallery':6};
  const cacheKey = 'liveorca_last_counts:' + path;
  const siteCacheKey = 'liveorca_last_site_visits';
  const validCount = n => Number.isSafeInteger(n) && n >= 0;
  function cleanCoverage(value) {
    const resumedAt=typeof value?.resumedAt==='string' ? Date.parse(value.resumedAt) : NaN;
    const baselineAt=typeof value?.baselineAt==='string' ? Date.parse(value.baselineAt) : null;
    if (!Number.isFinite(resumedAt) || baselineAt!==null && (!Number.isFinite(baselineAt) || baselineAt>resumedAt)) return null;
    return {resumedAt:value.resumedAt,baselineAt:value.baselineAt??null,pageHasBaseline:value.pageHasBaseline===true,source:value.source==='blob'?'blob':'snapshot'};
  }
  function cachedRecord(key) {
    try {
      const record = JSON.parse(localStorage.getItem(key));
      if (Number.isFinite(record?.at)) return record;
    } catch { /* Browser storage can be unavailable. */ }
  }
  function savedCounts() {
    const page = cachedRecord(cacheKey);
    const localSite = cachedRecord(siteCacheKey);
    const pageMetrics = page?.metrics?.length === 4 && page.metrics.every(validCount) ? page.metrics : [];
    const site = [published, {at:page?.at, siteVisits:pageMetrics[2]}, localSite]
      .filter(record => validCount(record?.siteVisits)).sort((a,b) => b.at - a.at)[0];
    return {
      at:site.at,
      metrics:[null, null, site.siteVisits, pageMetrics[3] ?? publishedPages[path] ?? null],
      coverage:cleanCoverage(page?.coverage)
    };
  }
  const initial = savedCounts();
  let counted = false, timer, busy = false, metrics = initial.metrics, updatedAt = initial.at;
  let stale = true, missed = 0, coverage = initial.coverage;
  function render() {
    const zh = document.documentElement.lang.startsWith('zh');
    const copy = translations[zh ? 'zh' : 'en'];
    const number = new Intl.NumberFormat(zh ? 'zh-CN' : 'en-US');
    summaryTitle.textContent = copy.title;
    if (about) about.textContent = copy.about;
    details.toggleAttribute('data-live', !stale);
    if (aggregateLink) {
      aggregateLink.textContent = copy.byDevice;
      aggregateLink.parentElement.hidden = stale;
    }
    const locale=zh?'zh-CN':'en-US';
    const timestamp = new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'}).format(updatedAt);
    const day = new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'America/New_York'});
    const scope = coverage ? copy.resumed(day.format(Date.parse(coverage.resumedAt)),
      coverage.baselineAt ? day.format(Date.parse(coverage.baselineAt)) : null,coverage.pageHasBaseline,coverage.source) : '';
    note.textContent = [copy.definition,scope,stale ? `${copy.snapshot} · ${timestamp}. ${copy.stale}.` : ''].filter(Boolean).join(' ');
    cells.forEach(({term,value},index) => {
      term.textContent = copy.labels[index];
      value.textContent = (!stale || index >= 2) && validCount(metrics[index]) ? number.format(metrics[index]) : '—';
    });
    reading.textContent = stale
      ? `${number.format(metrics[2])} ${copy.visits} · ${copy.snapshot} ${timestamp}`
      : `${number.format(metrics[0])} ${copy.online} · ${number.format(metrics[2])} ${copy.visits}`;
  }
  render();
  const language = new MutationObserver(render);
  language.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  async function update() {
    clearTimeout(timer);
    if (document.hidden || busy) return;
    busy = true;
    try {
      const response = await fetch(endpoint,{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({path,session,view,count:!counted,...await deviceFields()}),
        signal:AbortSignal.timeout(8500), credentials:'omit'
      });
      if (!response.ok) throw new Error('Visitor activity unavailable');
      const {siteOnline,pageOnline,siteVisits,pageVisits,registered,coverage:nextCoverage} = await response.json();
      const next = [siteOnline,pageOnline,siteVisits,pageVisits];
      if (!next.every(validCount)) throw new Error('Invalid visitor counts');
      metrics = next;
      coverage = cleanCoverage(nextCoverage);
      updatedAt = Date.now();
      try {
        localStorage.setItem(cacheKey, JSON.stringify({metrics,at:updatedAt,coverage}));
        localStorage.setItem(siteCacheKey, JSON.stringify({siteVisits,at:updatedAt}));
      }
      catch { /* The current page can still retain its last reading. */ }
      stale = false;
      counted ||= registered !== false;
      missed = counted ? 0 : missed + 1;
    } catch {
      stale = true;
      missed++;
      const saved = savedCounts();
      if (saved.at > updatedAt) {
        metrics = saved.metrics;
        updatedAt = saved.at;
        coverage = saved.coverage;
      }
    } finally {
      busy = false;
      render();
      if (!document.hidden) {
        const interval = counted ? 55_000 : Math.min(55_000,6500*2**Math.min(4,Math.max(0,missed-1)));
        timer = setTimeout(update,interval + Math.random()*3500);
      }
    }
  }
  document.addEventListener('visibilitychange',update);
  window.addEventListener('pageshow',event => { if(event.persisted) update(); });
  update();
})();
