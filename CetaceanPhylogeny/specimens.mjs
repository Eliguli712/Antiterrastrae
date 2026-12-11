import { labels, records } from "./specimen-data.mjs";

const params = new URL(location.href).searchParams;
const query = document.querySelector("#specimen-query");
const status = document.querySelector("#specimen-status");
const form = document.querySelector("#specimen-filters");
const list = document.querySelector("#specimen-records");
const count = document.querySelector("#specimen-count");
const localizedText = [...document.querySelectorAll("[data-zh]")].map(element => ({
  element,
  en: element.textContent,
  zh: element.dataset.zh,
}));
const languages = [...document.querySelectorAll("[data-lang]")];
let language = params.get("lang") === "zh" ? "zh" : "en";

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value != null) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function addParagraph(container, content, prefix) {
  if (!content) return;
  const paragraph = element("p");
  if (prefix) paragraph.append(element("strong", prefix, "measurement-label"));
  paragraph.append(content);
  container.append(paragraph);
}

function addVertebrae(container, rows) {
  const zh = language === "zh";
  const table = element("table");
  table.createCaption().textContent = zh ? "椎体实测尺寸（mm）" : "Measured centrum dimensions (mm)";
  const heading = table.createTHead().insertRow();
  const columns = zh ? ["椎骨", "长 CL", "宽 CW", "高 CH"] : ["Vertebra", "Length CL", "Width CW", "Height CH"];
  for (const text of columns) {
    const cell = element("th", text);
    cell.scope = "col";
    heading.append(cell);
  }
  const body = table.createTBody();
  for (const [en, chinese, ...dimensions] of rows) {
    const row = body.insertRow();
    const label = element("th", zh ? chinese : en);
    label.scope = "row";
    row.append(label);
    for (const value of dimensions) row.insertCell().textContent = value;
  }
  const wrapper = element("div", null, "table-wrap");
  wrapper.append(table);
  container.append(wrapper);
}

function normalize(value) {
  return value.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

const searchableRecords = records.map(record => ({
  record,
  searchable: [...Object.values(record).flat(2)].map(value => normalize(String(value))),
}));

function permalink(id) {
  const url = new URL(location.href);
  url.searchParams.delete("q");
  url.searchParams.delete("status");
  url.hash = id;
  return url.href;
}

function card(record) {
  const index = language === "zh" ? 1 : 0;
  const node = element("article", null, "card specimen-card");
  node.id = record.id;
  node.dataset.status = record.status;

  const head = element("header", null, "specimen-card-heading");
  const title = element("h3");
  const anchor = element("a", record.number, "specimen-number");
  anchor.href = permalink(record.id);
  title.append(anchor);
  const badges = element("span", labels[record.status][index], "specimen-status");
  head.append(title, badges);
  if (record.kind) head.append(element("span", labels[record.kind][index], "specimen-kind"));
  node.append(head);

  const name = element("p", null, "specimen-name");
  if (index) name.append(record.name, element("br"));
  const scientific = element("span", record.taxon, "scientific-name");
  scientific.lang = "la";
  name.append(scientific);
  node.append(name, element("p", record.context[index], "meta"));
  addParagraph(node, record.evidence[index]);
  addParagraph(node, record.measured?.[index], index ? "实测或记录" : "Measured or recorded");
  if (record.vertebrae) addVertebrae(node, record.vertebrae);
  addParagraph(node, record.estimated?.[index], index ? "估计" : "Estimate");
  const sourceLinks = element("ul", null, "specimen-sources");
  sourceLinks.setAttribute("aria-label", index ? "原始资料" : "Primary sources");
  for (const source of record.sources) {
    const item = element("li");
    const link = element("a", source[index]);
    link.href = source[2];
    item.append(link);
    sourceLinks.append(item);
  }
  node.append(sourceLinks);
  return node;
}

function renderRecords() {
  const term = normalize(query.value.trim());
  const matching = searchableRecords.filter(({ record, searchable }) => {
    const matchesStatus = !status.value || record.status === status.value;
    const matchesTerm = !term || searchable.some(value => value.includes(term));
    return matchesStatus && matchesTerm;
  });
  list.replaceChildren(...matching.map(({ record }) => card(record)));
  const zh = language === "zh";
  count.textContent = zh
    ? (matching.length ? `显示 ${matching.length} / ${records.length} 条记录` : "没有符合筛选条件的记录")
    : (matching.length ? `Showing ${matching.length} of ${records.length} records` : "No matching records");
}

function saveState() {
  const url = new URL(location.href);
  for (const [key, value] of [["lang", language], ["q", query.value.trim()], ["status", status.value]]) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  history.replaceState(null, "", url);
}

function applyLanguage() {
  document.documentElement.lang = language;
  document.title = language === "zh" ? "化石标本登记 | 鲸类系统发育图谱" : "Fossil specimen register | CetaceanPhylogeny";
  localizedText.forEach(({ element: node, ...text }) => { node.textContent = text[language]; });
  for (const button of languages) button.setAttribute("aria-pressed", button.dataset.lang === language);
  for (const link of document.querySelectorAll("[data-local]")) {
    const url = new URL(link.href);
    url.searchParams.set("lang", language);
    link.href = url.href;
  }
  renderRecords();
}

query.value = params.get("q") ?? "";
status.value = params.get("status") ?? "";
if (status.selectedIndex < 0) status.value = "";
for (const button of languages) {
  button.addEventListener("click", () => {
    language = button.dataset.lang;
    saveState();
    applyLanguage();
  });
}
form.addEventListener("submit", event => event.preventDefault());
function filtersChanged() {
  saveState();
  renderRecords();
}
query.addEventListener("input", filtersChanged);
status.addEventListener("change", filtersChanged);
form.addEventListener("reset", () => queueMicrotask(filtersChanged));

document.querySelector("main").addEventListener("click", event => {
  const link = event.target.closest("#zygophyseter a[href^='#'], #tooth-measurements a[href^='#'], #comparison-title + article a[href^='#']");
  if (!link || document.getElementById(link.hash.slice(1))) return;
  query.value = "";
  status.value = "";
  filtersChanged();
});

applyLanguage();
document.getElementById(location.hash.slice(1))?.scrollIntoView();
