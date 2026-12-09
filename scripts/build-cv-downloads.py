"""Refresh the research CV downloads and their embedded HTML download links."""
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PORTFOLIO_START = '<!-- portfolio-profile:start -->'
PORTFOLIO_END = '<!-- portfolio-profile:end -->'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def main():
    markdown = (ROOT / 'cv.md').read_text()
    portfolio = markdown.split(PORTFOLIO_START, 1)[1].split(PORTFOLIO_END, 1)[0]
    portfolio_html = subprocess.run(['pandoc', '--from=markdown', '--to=html5'],
                                    input=portfolio, capture_output=True, text=True, check=True).stdout
    section_break = '\n```{=openxml}\n<w:p><w:r><w:br w:type="page"/></w:r></w:p>\n```\n'
    with tempfile.TemporaryDirectory() as directory:
        stage = Path(directory)
        subprocess.run(['pandoc', '--from=markdown', '--reference-doc=' + str(ROOT / 'cv.docx'),
                        '-o', str(stage / 'cv.docx')], input=markdown.replace(PORTFOLIO_END, section_break),
                       text=True, check=True)
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as playwright:
                chrome = (shutil.which('chromium') or shutil.which('chromium-browser')
                          or '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
                browser = playwright.chromium.launch(executable_path=chrome, headless=True,
                    args=['--no-sandbox', '--disable-dev-shm-usage'])
                page = browser.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}/cv.html', wait_until='networkidle')
                page.add_style_tag(content='''@media print {
                  .manuscripts, .exhibit-shortcuts, .liveorca-counts { display: none !important; }
                  .portable-portfolio { break-after: page; }
                  .portable-portfolio p { margin: 5px 0; }
                  .portable-portfolio h3 { margin-top: 9px; }
                  .portable-portfolio a { color: var(--accent); text-decoration: underline; }
                  .research-pub-list small, .research-pub-list .pub-state { margin-inline-start: .35em; }
                }''')
                page.evaluate('''portfolio => {
                  document.title='Eliguli Han | Research CV';
                  const profile=document.createElement('section');
                  profile.className='portable-portfolio';
                  profile.innerHTML=portfolio;
                  document.querySelector('#cv > .summary').after(profile);
                  for (const link of document.querySelectorAll('a[href]')) {
                    const url=new URL(link.href);
                    if(url.hostname==='127.0.0.1') link.href='https://eliguli712.github.io/Antiterrastrae'+url.pathname+url.search+url.hash;
                  }
                  const title=document.querySelector('.report-primary > summary strong');
                  const paper=document.querySelector('.report-primary .report-fulltext');
                  if(title&&paper){
                    const link=document.createElement('a'); link.href=paper.href;
                    title.replaceWith(link); link.append(title);
                  }
                }''', portfolio_html)
                page.pdf(path=str(stage / 'cv.pdf'), prefer_css_page_size=True, print_background=False)
                browser.close()
        finally:
            server.shutdown(); server.server_close()
        text = subprocess.run([shutil.which('pdftotext') or '/usr/bin/pdftotext', str(stage / 'cv.pdf'), '-'],
                              capture_output=True, text=True, check=True).stdout
        normalized = ' '.join(text.lower().split())
        compact = re.sub(r'\s+', '', normalized)
        assert 'researchpublications' in compact and 'workinprogress' in compact
        assert 'astraeuskrystallisia' in compact and 'xsci.2612.0011' in compact and 'xsci.2611.004y' in compact
        assert '223 pdf' not in normalized, 'The research CV must not print the entire works directory'
        assert (stage / 'cv.pdf').read_bytes().startswith(b'%PDF-')
        source = (ROOT / 'cv.html').read_text()
        files = [('docx', stage / 'cv.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
                 ('md', ROOT / 'cv.md', 'text/markdown;charset=utf-8'),
                 ('pdf', stage / 'cv.pdf', 'application/pdf')]
        for identifier, path, mime in files:
            value = f'data:{mime};base64,' + base64.b64encode(path.read_bytes()).decode()
            pattern = rf'(<a\b[^>]*id="download-{identifier}"[^>]*href=")[^"]*"'
            source, count = re.subn(pattern, lambda match: match[1] + value + '"', source)
            assert count == 1, f'Missing unique {identifier} CV download control'
        for name in ['cv.pdf', 'cv.docx']:
            shutil.copy2(stage / name, ROOT / name)
        (ROOT / 'cv.html').write_text(source)
    print('Updated English CV PDF, DOCX, Markdown and embedded download links')


if __name__ == '__main__':
    main()
