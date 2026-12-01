"""Publish this folder on vrontiki-cynth.vercel.app without losing the page the site showed before.

    keep    Read what the site serves now. Unless / is already this viewer, that page is the earlier page: it moves to
            /skeleton-atlas/ byte for byte, with every file it names in a src or href attribute. If / is already this
            viewer, the copy at /skeleton-atlas/ is kept as it is; the copy in this folder is used only when the site
            has neither. The deployment is written to $RUNNER_TEMP/site: this viewer at /, the earlier page, and a
            vercel.json that sends the viewer's data folders (parts/, geo/, metal/) to the GitHub Pages copy of this
            folder, so the upload stays under the 100 MB a Hobby CLI deployment may have.
    pages   Wait until GitHub Pages serves this commit's viewer (the data the deployment points to).
    link    Find the existing Vercel project (never create one) and link the deployment folder to it.
    verify  Read the site back. Fails only when a deployment was made and the site does not match it.

Every step writes $RUNNER_TEMP/evidence/report.json; if the earlier page differs from the copy in this folder, its bytes
are kept beside the report."""
import hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

SITE = os.environ.get('SITE', 'https://vrontiki-cynth.vercel.app').rstrip('/')
PAGES = os.environ.get('PAGES', 'https://eliguli712.github.io/Antiterrastrae/cynthiacetus-mount').rstrip('/')
PROJECT = os.environ.get('VERCEL_PROJECT', 'vrontiki-cynth')
HERE = Path(__file__).resolve().parent.parent                  # cynthiacetus-mount/
TMP = Path(os.environ.get('RUNNER_TEMP', '/tmp'))
OUT, EV = TMP / 'site', TMP / 'evidence'
MARK = b'<meta name="vrontiki-cynth" content="mount-viewer">'  # in the head of this viewer only
DATA = ('parts', 'geo', 'metal')
OLD = 'skeleton-atlas/'


def sha(b): return hashlib.sha256(b).hexdigest()


def get(url, tries=3):
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'vrontiki-cynth-publish/1', 'Cache-Control': 'no-cache'})
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.status, r.read(), {k.lower(): v for k, v in r.headers.items()}
        except urllib.error.HTTPError as e:
            return e.code, e.read(), {k.lower(): v for k, v in e.headers.items()}
        except Exception as e:                                   # network trouble: try again, then report it
            err = repr(e); time.sleep(5 * (i + 1))
    return None, b'', {'error': err}


def info(st, b, h):
    keep = ('content-type', 'etag', 'last-modified', 'age', 'x-vercel-id', 'x-vercel-cache', 'error')
    return dict(status=st, bytes=len(b), sha256=sha(b) if st == 200 else None, viewer=MARK in b,
                headers={k: h[k] for k in keep if k in h})


def load():
    p = EV / 'report.json'
    return json.loads(p.read_text()) if p.exists() else {}


def save(rep):
    EV.mkdir(parents=True, exist_ok=True)
    (EV / 'report.json').write_text(json.dumps(rep, indent=1, ensure_ascii=False))
    print(json.dumps(rep, indent=1, ensure_ascii=False)[:4000])


def keep():
    repo_old = (HERE / OLD / 'index.html').read_bytes()
    viewer = (HERE / 'index.html').read_bytes()
    rep = dict(site=SITE, pages=PAGES, commit=os.environ.get('GITHUB_SHA'), ref=os.environ.get('GITHUB_REF'),
               time=datetime.now(timezone.utc).isoformat(timespec='seconds'))
    st, body, h = get(SITE + '/')
    rep['root_before'] = info(st, body, h)
    base = None
    if st == 200 and MARK not in body:
        old, base, src = body, SITE + '/', 'live /'
    else:
        st2, b2, h2 = get(SITE + '/' + OLD)
        rep['grouped_print_before'] = info(st2, b2, h2)
        if st2 == 200 and MARK not in b2: old, base, src = b2, SITE + '/' + OLD, 'live /' + OLD
        else: old, src = repo_old, 'repository copy'
    # never replace a page that could not be read: a clean read, or an empty site (404), lets the deployment go on
    if st == 200 and MARK not in body: rep['can_deploy'] = True
    elif st == 200: rep['can_deploy'] = rep['grouped_print_before']['status'] in (200, 404)
    else: rep['can_deploy'] = st == 404
    files = {OLD + 'index.html': old}
    rep['old_page'] = dict(source=src, bytes=len(old), sha256=sha(old), same_as_repository_copy=old == repo_old, files=[], missing=[])
    if base:                                                     # files the earlier page loads itself
        refs = sorted(set(re.findall(rb'''(?:src|href)\s*=\s*["']([^"'#?]+)''', old)))
        for ref in refs:
            r = ref.decode('utf-8', 'replace').strip()
            if not r or re.match(r'^(?:[a-z][a-z0-9+.-]*:|//)', r, re.I): continue
            src_url = urllib.parse.urljoin(base, r); new_path = urllib.parse.urlparse(urllib.parse.urljoin(SITE + '/' + OLD, r)).path.lstrip('/')
            if not src_url.startswith(SITE + '/') or not new_path or new_path.endswith('/') or new_path == 'index.html' or new_path.split('/')[0] in DATA: continue
            s, b, _ = get(src_url)
            if s == 200: files[new_path] = b; rep['old_page']['files'].append(dict(path=new_path, bytes=len(b), sha256=sha(b)))
            else: rep['old_page']['missing'].append(dict(url=src_url, status=s))
    if not rep['old_page']['same_as_repository_copy']:          # keep the exact bytes with the report
        (EV / 'earlier-page').mkdir(parents=True, exist_ok=True)
        for p, b in files.items():
            q = EV / 'earlier-page' / p[len(OLD):] if p.startswith(OLD) else EV / 'earlier-page' / '_root' / p
            q.parent.mkdir(parents=True, exist_ok=True); q.write_bytes(b)
    # the deployment
    if OUT.exists():
        import shutil; shutil.rmtree(OUT)
    for p, b in files.items():
        q = OUT / p; q.parent.mkdir(parents=True, exist_ok=True); q.write_bytes(b)
    (OUT / 'index.html').write_bytes(viewer)
    cfg = dict(redirects=[dict(source='/%s/:file+' % d, destination='%s/%s/:file' % (PAGES, d), permanent=False) for d in DATA])
    (OUT / 'vercel.json').write_text(json.dumps(cfg, indent=1) + '\n')
    rep['deployment'] = dict(files={p: dict(bytes=len(b), sha256=sha(b)) for p, b in sorted(files.items())} | {'index.html': dict(bytes=len(viewer), sha256=sha(viewer))},
                             upload_bytes=sum(len(b) for b in files.values()) + len(viewer))
    save(rep)
    if rep['deployment']['upload_bytes'] > 95e6: raise SystemExit('the deployment would pass 95 MB')


def pages(limit=900):
    rep = load(); want = sha((HERE / 'index.html').read_bytes()); t0 = time.time()
    while True:
        st, b, h = get(PAGES + '/', tries=1)
        if st == 200 and sha(b) == want: break
        if time.time() - t0 > limit: break
        time.sleep(20)
    st2, b2, _ = get(PAGES + '/' + OLD, tries=2)
    st3, b3, _ = get(PAGES + '/geo/' + sorted(os.listdir(HERE / 'geo'))[0], tries=2)
    rep['pages'] = dict(viewer=st == 200 and sha(b) == want, earlier_page=st2 == 200 and b2 == (HERE / OLD / 'index.html').read_bytes(),
                        data=st3 == 200 and b3 == (HERE / 'geo' / sorted(os.listdir(HERE / 'geo'))[0]).read_bytes(), waited_s=int(time.time() - t0))
    save(rep)
    if not all(rep['pages'][k] for k in ('viewer', 'data')): raise SystemExit('GitHub Pages does not serve this viewer yet; the site is left as it is')


def link():
    rep = load()
    if not rep.get('can_deploy'): raise SystemExit('the page the site shows could not be read, so it is not replaced')
    token = os.environ.get('VERCEL_TOKEN')
    if not token: raise SystemExit('VERCEL_TOKEN is unavailable; add it as a repository Actions secret.')
    team = os.environ.get('VERCEL_ORG_ID', '')
    url = 'https://api.vercel.com/v9/projects/' + PROJECT + ('?' + urllib.parse.urlencode({'teamId': team}) if team.startswith('team_') else '')
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'Authorization': 'Bearer ' + token}), timeout=30) as r:
            project = json.load(r)
    except urllib.error.HTTPError as e:
        raise SystemExit('Existing Vercel project lookup failed with HTTP %d; check token access and scope (VERCEL_ORG_ID for a team).' % e.code)
    if project.get('name') != PROJECT or not project.get('id') or not project.get('accountId'):
        raise SystemExit('The existing Vercel project identity could not be verified.')
    settings = {k: project.get(k) for k in ('framework', 'buildCommand', 'outputDirectory', 'rootDirectory')}
    rep['vercel_project'] = dict(name=PROJECT, settings=settings); save(rep)
    odd = {k: v for k, v in settings.items() if v not in (None, '', '.', './')}
    if odd:                                                      # a static upload needs no framework, build or subfolder
        raise SystemExit('The project is set to %s; this static deployment needs none of these. Clear them in the project settings.' % odd)
    (OUT / '.vercel').mkdir(parents=True, exist_ok=True)
    (OUT / '.vercel' / 'project.json').write_text(json.dumps({'projectId': project['id'], 'orgId': project['accountId'], 'projectName': PROJECT}))
    print('Linked the existing %s Vercel project.' % PROJECT)


def verify():
    rep = load(); deployed = os.environ.get('DEPLOY_OUTCOME') == 'success'
    dep = rep.get('deployment', {}).get('files', {})
    time.sleep(10 if deployed else 0)
    st, b, h = get(SITE + '/'); st2, b2, h2 = get(SITE + '/' + OLD)
    g = sorted(os.listdir(HERE / 'geo'))[0]; st3, b3, _ = get(SITE + '/geo/' + g)
    after = dict(root=info(st, b, h), grouped_print=info(st2, b2, h2),
                 root_is_this_viewer=st == 200 and sha(b) == dep.get('index.html', {}).get('sha256'),
                 earlier_page_kept=st2 == 200 and sha(b2) == dep.get(OLD + 'index.html', {}).get('sha256'),
                 data_reachable=st3 == 200 and b3 == (HERE / 'geo' / g).read_bytes())
    rep['after'] = after; rep['deployed'] = deployed
    rep['outcome'] = 'deployed and verified' if deployed and all(after[k] for k in ('root_is_this_viewer', 'earlier_page_kept', 'data_reachable')) else \
                     ('deployed but not verified' if deployed else 'not deployed (no token, not main, or stopped before)')
    save(rep)
    if deployed and rep['outcome'] != 'deployed and verified': raise SystemExit(rep['outcome'])


if __name__ == '__main__':
    {'keep': keep, 'pages': pages, 'link': link, 'verify': verify}[sys.argv[1]]()
