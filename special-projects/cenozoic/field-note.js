import {t,esc,fmt} from './i18n.js?v=20261120b';
import {fixed} from './models.js?v=20261120b';

export const issue = new URL('whales-2026-12-18.html', import.meta.url).href;
const paragraphs = ps => ps.map(p => '<p>'+esc(p)+'</p>').join('');
const jump = id => '<button type="button" class="text-link" data-goto="'+id+'">'+id+'</button>';

export function fieldNote(p,profile,sources) {
 const g=p.geo, h=p.history, m=profile.measurements;
 const n=v=>v===null?t('unknown','unbekannt'):fmt(v,3);
 const measurement=(key,value,unit)=>`<tr><th scope="row">${key}</th><td>${value}${unit?' '+unit:''}</td></tr>`;
 const observations=[
    [t('Preserved teeth','Erhaltene Zähne'),'≥ '+profile.observations.preservedTeethMin,''],
    [t('Cochlear turns','Windungen der Hörschnecke'),n(profile.observations.cochlearTurns),''],
    [t('Cochlear length','Länge der Hörschnecke'),n(m.CL),'mm'],
    [t('Basal / apical radius','Radius an Basis / Spitze'),n(m.BR)+' / '+n(m.AR),'mm'],
    [t('Spiral ganglion canal width','Breite des Spiralganglionkanals'),n(m.GAN),'']
 ].map(a=>measurement(...a)).join('');
 return `<div id="detail-${p.id}" class="pair-detail field-note">
 <div class="eyebrow">P163 · ${t('Ocean gallery · Oligocene','Meeresgalerie · Oligozän')}</div>
 <h3 class="plate-title">${esc(p.title)}</h3>
 <div class="chron-grid">
 <section><h4>${t('Scientific evidence','Wissenschaftlicher Befund')} · L083</h4>
 ${paragraphs(g.story)}
 <h4>${t('Age inference','Altersbestimmung')}</h4>
 <p>${esc(g.ageBasis)} ${esc(g.ageSemantics)}</p>
 <p class="plate-time">τ = 100 × (66 − Ma) · ${t('relative years','relative Jahre')}<br>≈ 30 Ma : +${fixed(g.older)} · ≈ 26 Ma : +${fixed(g.younger)}</p>
 <p>${t('One narrative year spans 10,000 geological years. The 66 Ma boundary is a reference only. The absolute narrative epoch remains open.','Ein Erzähljahr entspricht 10.000 geologischen Jahren. Die Grenze bei 66 Ma dient nur als Bezugspunkt. Die absolute Erzählepoche bleibt offen.')}</p>
 </section>
 <section><h4>${t('Historical source','Historische Quelle')} · H163</h4>
 ${paragraphs(h.story)}
 <h4>${t('Dating the text','Datierung des Textes')}</h4>
 <p class="plate-time">${esc(h.displayDate)} · <i>De administrando imperio</i> 9</p>
 <p>${esc(h.dateBasis)} ${esc(h.limitation)}</p>
 <p>${t('On the historical axis','Auf der historischen Achse')}: H102 (${jump('P102')}) · <b>H163</b> · H103 (${jump('P103')}).</p></section>
 </div>
 <section class="cross-reading"><h4>${t('Artistic mapping · a new proposal','Künstlerische Zuordnung · neuer Vorschlag')}</h4>
 <p>${esc(p.comparison)}</p><p>${esc(p.boundary)}</p>
 <p>${t('This entry is filed between P093 and P094 on the geological axis. The fitted curves use the 160 main pairs.','Dieser Beitrag steht auf der geologischen Achse zwischen P093 und P094. Die angepassten Kurven beruhen auf den 160 Hauptpaaren.')}</p></section>
 <div class="chron-grid">
 <section><h4>${t('One juvenile · specimen','Ein Jungtier · Exemplar')} ${esc(g.specimen)}</h4>
 <table><caption>${t('Observed anatomy · Table S3 and Data S1','Beobachtete Anatomie · Tab. S3 und Data S1')}</caption><tbody>${observations}</tbody></table>
 <p>${t('The basal radius divided by the apical radius gives a ratio of 6.86 after rounding. A second simocetid, CCNHM 1000, has 2.39 turns. It is not a second specimen of this species.','Der Quotient aus basalem und apikalem Radius beträgt gerundet 6,86. Ein anderer Simocetide, CCNHM 1000, zeigt 2,39 Windungen. Er ist kein zweites Exemplar dieser Art.')}</p>
 <h4>${t('Model estimates','Modellschätzungen')}</h4>
 <p>${t('The estimated length of 2.25 m comes from skull width across the cheekbones. It is neither a measured body length nor an adult size.','Die geschätzte Länge von 2,25 m beruht auf der Breite zwischen den Jochbögen. Sie ist weder eine gemessene Körperlänge noch eine Angabe zur Größe erwachsener Tiere.')}</p>
 <p>${esc(g.inference)}</p><p>${esc(g.limitation)}</p>
 </section>
 <section><h4>${t('Comparative sequence · sensory mosaics','Vergleichsfolge · Sinnesmosaike')}</h4>
 <p>${jump('P089')} L009 · <strong>L083</strong> · ${jump('P115')} L035</p>
 <p>${t('The sequence follows interval midpoints, not ancestry. Compare the air sac fossae of Cotylocara macei in P115: the face offers clues about producing sound, the ear about receiving it.','Die Folge ordnet nach Intervallmitten, nicht nach Abstammung. Die Luftsackgruben von Cotylocara macei in P115 zeigen den Unterschied: Der Gesichtsschädel gibt Hinweise auf Schallerzeugung, das Ohr auf Schallempfang.')}</p>
 <p>${t('North Pacific','Nordpazifik')}: ${jump('P092')} <i>Olympicetus avitus</i>.<br>${t('Land gallery · overlapping window only','Landgalerie · nur zeitliche Überschneidung')}: ${jump('P091')} <i>Saadanius hijazensis</i>.</p>
 <h4>${t('Curatorial coding · ordinal levels / 4','Kuratorische Kodierung · Ordinalstufen / 4')}</h4>
 ${['functionaldentition','acousticstructures'].map(k=>'<p><b>'+n(profile.values[k])+'</b> · '+esc(t(profile.rationales[k].en,profile.rationales[k].de))+'</p>').join('')}
 <button class="text-link" data-sensory>${t('Compare the ear and teeth in the workspace','Ohr und Gebiss im Evolutionsraum vergleichen')}</button>
 </section></div>
 <section class="cross-reading"><h4>${t('Testable branch · not an observed history','Prüfbarer Zweig · keine beobachtete Entwicklung')}</h4>
 <p>${esc(p.branch.text)}</p><h4>${t('Open questions','Offene Fragen')}</h4><p>${esc(p.pending)}</p></section>
 <details class="plate-references"><summary>${t('Sources, data and access notes','Quellen, Daten und Leseumfang')}</summary><div class="chron-grid"><section><h4>L083 · ${t('Evolution','Evolution')}</h4>${sources(g.sources)}</section><section><h4>H163 · ${t('History','Geschichte')}</h4>${sources(h.sources)}</section></div></details>
 <p><a class="text-link" href="${issue}" lang="zh-Hans">鲸类演化与古生态研究周报 · 2026-12-18</a></p>
 <div class="pair-nav"><button data-step="-1" data-from="${p.id}">${t('Previous pair','Vorheriges Paar')}</button><button data-copy="${p.id}">${t('Copy record link','Eintragslink kopieren')}</button><button data-step="1" data-from="${p.id}">${t('Next pair','Nächstes Paar')}</button></div>
 </div>`;
}
