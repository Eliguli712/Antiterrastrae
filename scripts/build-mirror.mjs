import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const required = ['cv.html', 'index.html', 'orca', 'game53', 'play.html', 'chart.html', 'story.html', 'field-guide.html', 'game-sitemap.xml', 'game-robots.txt', 'cv-de.html', 'cv-el.html', 'cv-zh.html', 'cv-zh-hant.html', 'assets', 'publications', 'cv.pdf', 'cv.docx', 'cv.md', 'fea_research', 'downloads', 'neuroscience.html', 'cynthiacetus.html', 'cynthiacetus-body.html', 'cynthiacetus-body-de.html', 'cynthiacetus-body-el.html', 'cynthiacetus-body-zh.html', 'cynthiacetus-legacy-opal.html', 'design/megalodon', 'design/livyatan.html', 'design/livyatan', 'design/giganimravus', 'special-projects', 'CetaceanPhylogeny', 'robots.txt', 'sitemap.xml', 'indexnow-verification.txt'];
for (const name of required) {
  if (!existsSync(join(root, name))) throw new Error('Missing source: ' + name);
}
// Both hosts serve the same source bytes, including titles and download links.
const cv = readFileSync(join(root, 'cv.html'), 'utf8');
const demo = readFileSync(join(root, 'index.html'), 'utf8');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const name of required.slice(2)) cpSync(join(root, name), join(out, name), { recursive: true });
// A named entry keeps relative archive assets in their directory after clean-URL redirects.
const researchDirectory = 'fea_research/high_res_meg_teeth';
writeFileSync(join(out, researchDirectory, 'archive.html'), readFileSync(join(root, researchDirectory, 'index.html')));
// A file-style URL keeps the gallery's relative media and module scope on Vercel.
const galleryDirectory = 'design/megalodon';
writeFileSync(join(out, galleryDirectory, 'gallery.html'), readFileSync(join(root, galleryDirectory, 'index.html')));
// Keep the English and German plates on one canonical, slashless route.
const catStudy = 'design/giganimravus';
const catIndex = join(out, catStudy, 'index.html');
writeFileSync(join(out,catStudy+'.html'),readFileSync(catIndex));
rmSync(catIndex);
cpSync(join(out,catStudy,'preview.jpg'),join(out,'assets/previews','giganimravus.jpg'));
// Static files win over host rewrites. Keep both domain roots virtual.
for(const name of ['robots.txt','sitemap.xml']){
 writeFileSync(join(out,'live-'+name),readFileSync(join(out,name)));
 rmSync(join(out,name));
}
writeFileSync(join(out, 'cv.html'), cv);
writeFileSync(join(out, 'antiterrastrae.html'), demo);
console.log('Built Eliguli: CV homepage, local prototype, publications and downloads.');


// Count only top-level pages. Embedded viewers are skipped by the client.
const visitorScript = '/assets/visitor-counts.js';
function instrumentPages(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) {
      instrumentPages(file);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      const html = readFileSync(file, 'utf8');
      if (html.includes(visitorScript) || html.includes('./visitor-counts.js') || ['play.html','chart.html', 'story.html', 'field-guide.html'].includes(entry.name)) continue;
      const tag = '<script defer src="' + visitorScript + '"></script>';
      const next = /<\/head\s*>/i.test(html)
        ? html.replace(/<\/head\s*>/i, tag + '</head>')
        : html + tag;
      writeFileSync(file, next);
    }
  }
}
const {speechAssets,releaseWeights} = await import('./speech-assets.mjs');
await speechAssets(root,out);
releaseWeights(out);
instrumentPages(out);
const {discover}=await import('./discover.mjs');
discover(out);

const {ledger}=await import('./release-ledger.mjs');
ledger(out);
