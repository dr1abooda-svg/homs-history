import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = dirname(fileURLToPath(import.meta.url));
const files = new Map();
const data = JSON.parse(readFileSync(resolve(root, "content.json"), "utf8"));
const { articles, sources, questions, periods, axes, releases } = data;
const byArticle = new Map(articles.map(a => [a.id, a]));
const byAxis = new Map(axes.map(a => [a.id, a]));
const number = n => n.toLocaleString("ar-EG");
const places = JSON.parse(readFileSync(resolve(root, "places.json"), "utf8"));
const events = JSON.parse(readFileSync(resolve(root, "events.json"), "utf8"));
const entities = JSON.parse(readFileSync(resolve(root, "entities.json"), "utf8"));
const documents = JSON.parse(readFileSync(resolve(root, "documents.json"), "utf8"));
const documentsBySource = new Map(documents.map(document => [document.source, document]));
const institutions = JSON.parse(readFileSync(resolve(root,"institutions.json"),"utf8"));
const institutionPath = id=>"institution-"+id+".html";
const comparisons = JSON.parse(readFileSync(resolve(root, "comparisons.json"), "utf8"));
const memory = JSON.parse(readFileSync(resolve(root, "memory.json"), "utf8"));
const glossary = JSON.parse(readFileSync(resolve(root, "glossary.json"), "utf8"));
const program = JSON.parse(readFileSync(resolve(root, "program.json"), "utf8"));
const batchAxisQuotas = new Map([
  ["urban", 5], ["people", 6], ["archaeology", 5], ["water", 4], ["trade", 4],
  ["institutions", 4], ["administration", 3], ["daily", 3], ["services", 3], ["memory", 3],
]);
const featuredAxes = [...batchAxisQuotas.keys()];
const axisQuota = (axis, batch) =>
  batchAxisQuotas.get(axis) + (axis === featuredAxes[(batch - 1) % featuredAxes.length] ? 10 : 0);
const siteUrl = "https://dr1abooda-svg.github.io/homs-history/";
const siteName = "أرشيف حمص";
const draftLink = (path, anchor = "") => `<a class="draft-link" href="contribute.html?material=${encodeURIComponent(path + anchor)}">أعدّ مسوّدة تصحيح</a>`;
const sectionNames = {
  articles: "الموسوعة",
  sources: "المصادر",
  questions: "قيد التحقيق",
  explore: "الخريطة والزمن",
  people: "الأعلام والعائلات",
  library: "مكتبة الوثائق",
  memory: "ذاكرة المدينة",
  glossary: "المعجم",
  method: "عن الأرشيف",
};

const html = value => String(value).replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const articlePath = id => `article-${id}.html`;
const sourcePath = id => `source-${id}.html`;
const questionPath = id => `question-${id}.html`;
const placePath = id => `place-${id}.html`;
const entityPath = id => `profile-${id}.html`;
const documentPath = id => `document-${id}.html`;
const documentTitle = source => documentsBySource.get(source.id)?.title ?? source.title;
const citedTitle = source => source.workTitle ?? source.title;
const periodsById = new Map(periods.map(period => [period.id, period]));
const sourcesById = new Map(sources.map(source => [source.id, source]));

const precisionNames = {day:"يوم محدد",month:"شهر",year:"سنة",range:"فترة",approx:"تقدير",disputed:"تاريخ مختلف عليه"};
const families=JSON.parse(readFileSync(resolve(root, "families.json"),"utf8"));
const byFamily=new Map(families.map(f=>[f.id,f]));
const familyResearch = JSON.parse(readFileSync(resolve(root, "family-research.json"), "utf8"));
const familyGrades = {
  original: "موثّق بالأصل",
  corroborated: "مؤيّد بمصادر مستقلة",
  single: "رواية من مصدر واحد",
  conflicting: "مختلف فيه",
};
const reportGrades = { ...familyGrades, unresolved: "قيد التحقيق" };
const witnessTypes = {
  original: "معاينة الأصل أو صورته",
  text: "معاينة نص المصدر",
  excerpt: "نقل عن الوثيقة",
  catalogue: "وصف فهرسي",
  oral: "شهادة شفوية",
  transcript: "تفريغ موقّت للتسجيل",
  contextual: "شاهد للسياق",
};
const familySections = {
  history: "التاريخ وأقدم الشواهد",
  origins: "الأصول وروايات القدوم",
  branches: "الفروع والقرابة",
  people: "الأعلام والشخصيات",
  places: "مواطن الحضور والانتشار",
};
const evidenceSections = {
  history: ["record", "note"],
  origins: ["journey"],
  branches: ["kin", "branch"],
};
const familyGaps = {
  history: "يُطلب شاهد مؤرّخ لتعيين أقدم ذكر للأسرة.",
  origins: "تاريخ القدوم في حاجة إلى شاهد يعيّنه.",
  branches: "يُذكر كلّ فرع متى تيسّر شاهد يسمّي طرفي الصلة.",
  people: "تُضاف التراجم عند ثبوت صلتها بالأسرة.",
  places: "تُعيّن مواطن الحضور بمقدار ما يدلّ عليها الشاهد.",
};
const surname = name => name.replace(/^ال/,"").replace(/[أإآ]/g,"ا");
families.sort((a,b)=>surname(a.name).localeCompare(surname(b.name),"ar"));
const familyPath = id => id + ".html";
const familyLink = id => `<a href="${familyPath(id)}">${html(byFamily.get(id).name)}</a>`;
const familyLabels = {record:"ذكر في شاهد", note:"قراءة في المصدر", kin:"خبر قرابة", branch:"خبر فرع", journey:"رواية القدوم"};
const filtersFamily = familyLabels;
function familyTags(family) {
  return [...new Set(family.evidence.map(evidence => evidence.kind))];
}
function familyText(evidence) {
  return evidence.info;
}
function familyCard(f){
  const groups=new Map();
  for(const e of f.evidence){
    const key=e.source+"-"+e.kind;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(e);
  }
  const rows=[...groups.values()].sort((a,b)=>Number(b[0].kind==="note")-Number(a[0].kind==="note")).map(items=>{
    const e=items[0],s=sourcesById.get(e.source);
    return `<li><span class="f-label">${html(familyLabels[e.kind])}</span>
      ${e.target?items.map(t=>familyLink(t.target)).join("، "):["alpha","index","blog"].includes(e.kind)?"":items.map(t=>html(familyText(t))).join(" ")}
      <a class="f-source" href="${sourcePath(e.source)}">${html(s.title)}</a></li>`;
  }).join("");
  const key=surname(f.name).charAt(0);
  const names=[f.name,...f.variants,...(f.lookupForms||[])];
  const related=f.articles.map(id=>`<a href="${articlePath(id)}">${html(byArticle.get(id).title)}</a>`);
  return `<details class="family-row" id="${f.id}" data-tags="${familyTags(f).join(" ")}" data-letter="${html(key)}"
    data-words="${html([...names,...f.evidence.flatMap(e=>[e.info,e.detail])].join(" "))}">
    <summary><strong>${html(f.name)}</strong><span>${html(f.evidence.find(e=>e.kind==="journey")?.info || familyLabels[f.evidence.find(e=>["historic","harna","margin","note","parent","roll"].includes(e.kind))?.kind||f.evidence[0].kind])}</span></summary>
    <div class="family-body">
      <a class="primary-link" href="${familyPath(f.id)}">اقرأ صفحة ${html(f.name)}</a>
      ${f.variants.length?`<p>صيغ للبحث · ${f.variants.map(html).join("، ")}</p>`:""}
      ${f.lookupForms?.length?`<p>صيغ للمقارنة · ${f.lookupForms.map(html).join("، ")}</p>`:""}
      <ul>${rows}</ul>
      ${f.see.length?`<p>قارن دون افتراض القرابة · ${f.see.map(familyLink).join("، ")}</p>`:""}
      ${related.length?`<p>للقراءة في السياق · ${related.join(" · ")}</p>`:""}
    </div></details>`;
}
const familyRecords=families.map(f=>{
  const tags=familyTags(f);
  const periods=new Set(f.articles.map(a=>byArticle.get(a).period));
  if(tags.includes("roll")||tags.includes("commons"))periods.add("modern");
  if(tags.includes("historic")||f.evidence.some(e=>e.kind==="harna"))periods.add("ottoman");
  if(tags.includes("index")||tags.includes("oral")||tags.includes("blog")||tags.includes("alpha"))periods.add("recent");
  const head=familyResearch[f.id]?.find(note=>note.section==="history") || f.evidence.find(e=>e.kind==="note")||f.evidence.find(e=>e.kind==="journey")||f.evidence[0];
  return {path:familyPath(f.id),title:f.name,text:head.text || familyText(head),group:"العائلات",periods:[...periods],places:[...new Set(f.evidence.map(e => e.place).filter(Boolean))],
    keywords:[...f.variants,...(f.lookupForms||[]),"آل "+f.name,"عائلة "+f.name,"أسرة "+f.name,...f.evidence.map(e=>familyText(e)),...(familyResearch[f.id]||[]).map(note=>note.text)].join("\n")};
});

function validateContent() {
  assert.equal(byFamily.size,families.length);
  assert.equal(program.length, 30);
  assert.ok(program.every((batch, index) => batch.batch === index + 1 && batch.target === 50));
  for (const batch of program) {
    assert.equal(axes.reduce((sum, axis) => sum + axisQuota(axis.id, batch.batch), 0), batch.target);
  }
  for (const axis of axes) {
    assert.equal(program.reduce((sum, batch) => sum + axisQuota(axis.id, batch.batch), 0), axis.target);
  }
  assert.equal(new Set(glossary.map(entry => entry.id)).size, glossary.length);
  for(const [id,notes] of Object.entries(familyResearch)) {
    assert.ok(byFamily.has(id) && notes.length, id);
    const assessedIds = new Set();
    for(const note of notes){
      assert.ok(Object.hasOwn(familySections,note.section) && note.text, id);
      validateReferences(note);
      if(note.profile) assert.ok(entities.some(entity=>entity.id===note.profile),id);
      if (note.relatedFamily) {
        assert.ok(note.relatedFamily !== id && byFamily.has(note.relatedFamily), id);
      }
      if (!note.assessment) continue;
      const {grade, witnesses, gap, question} = note.assessment;
      assert.match(note.id, /^[a-z][a-z0-9-]*$/);
      assert.ok(!assessedIds.has(note.id), `${id}: duplicate claim ${note.id}`);
      assessedIds.add(note.id);
      assert.ok(Object.hasOwn(familyGrades, grade) || (grade === "unresolved" && question), id);
      assert.deepEqual(witnesses.map(witness => witness.source), note.refs, id);
      assert.equal(new Set(note.refs).size, note.refs.length, id);
      for (const witness of witnesses) {
        assert.ok(Object.hasOwn(witnessTypes, witness.type) && witness.locator?.trim(), id);
      }
      if (grade === "original") assert.ok(witnesses.some(witness => witness.type === "original"), id);
      if (grade === "corroborated" || grade === "conflicting") {
        assert.ok(witnesses.filter(witness => witness.type !== "contextual").length >= 2, id);
      }
      if (question) {
        assert.ok(questions.some(entry => entry.id === question) && gap?.trim(), id);
      }
      if (["single", "conflicting"].includes(grade)) assert.ok(question, id);
    }
  }
  for(const f of families){
    assert.ok(f.evidence.length && f.articles.every(id=>byArticle.has(id)), f.id);
    assert.ok(f.see.every(id=>byFamily.has(id)&&id!==f.id),f.id);
    if (f.lookupForms) {
      assert.ok(f.lookupForms.every(form=>typeof form==="string"&&form.trim()),f.id);
      assert.equal(new Set([f.name,...f.variants,...f.lookupForms]).size,1+f.variants.length+f.lookupForms.length,f.id);
    }
    validateReferences({refs:f.evidence.map(e=>e.source)});
    for(const e of f.evidence) {
      assert.ok(Object.hasOwn(familyLabels,e.kind),f.id);
      if(e.target) assert.ok(e.target!==f.id && byFamily.has(e.target),f.id);
    }
  }
  for (const group of [axes, articles, sources, questions, periods, places, events, entities, institutions, families, memory.visuals, memory.testimonies, memory.pairs]) {
    assert.equal(new Set(group.map(entry => entry.id)).size, group.length, "Duplicate record ID");
    for (const entry of group) {
      assert.match(entry.id, /^[a-z][a-z0-9-]*$/);
      assert.ok(entry.title || entry.name, `Missing title for ${entry.id}`);
    }
  }
  assert.equal(new Set(articles.map(a => a.title)).size, articles.length);
  assert.equal(axes.reduce((sum, a) => sum + a.target, 0), 1500);
  assert.equal(releases.at(-1).edition, Number(data.version.split(".")[0]));
  for (const release of releases) {
    assert.equal(articles.filter(a => a.edition === release.edition).length, release.count);
  }
  for (const article of articles) {
    assert.ok(periodsById.has(article.period), article.id);
    assert.ok(program.some(batch => batch.batch === article.batch), article.id);
    assert.ok(byAxis.has(article.axis) && article.scope && article.summary && article.focus, article.id);
    assert.ok(releases.some(r => r.edition === article.edition), article.id);
    for (const axis of article.also || []) assert.ok(axis!==article.axis && byAxis.has(axis),article.id);
    assert.ok(!article.question || questions.some(q => q.id === article.question), article.id);
    assert.ok(article.related.length && article.related.every(id => id !== article.id && byArticle.has(id)), article.id);
    assert.ok(article.sections.length >= 3, article.id);
    assert.equal(new Set(article.sections.map(s => s.id)).size, article.sections.length, article.id);
    for (const section of article.sections) {
      assert.match(section.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
      assert.ok(section.title && section.text, article.id);
      assert.ok(Object.hasOwn(reportGrades, section.grade), article.id + "#" + section.id);
      validateReferences(section);
    }
  }
  for (const question of questions) {
    assert.ok(periodsById.has(question.period), question.id);
    validateReferences(question);
  }
  for (const source of sources) {
    assert.equal(new URL(source.url).protocol, "https:", source.id);
    assert.ok(source.locator && source.note, source.id);
    if (source.original) assert.ok(sourcesById.has(source.original) && source.original !== source.id && source.relation, source.id);
  }
  for (const place of places) {
    assert.ok(place.area === undefined || ["city", "near", "far", "unknown"].includes(place.area), place.id);
    if (place.lat == null) {
      assert.ok(place.lon == null && place.precision && !place.reference, place.id);
    } else {
      assert.ok(Number.isFinite(place.lat) && Math.abs(place.lat) <= 90, place.id);
      assert.ok(Number.isFinite(place.lon) && Math.abs(place.lon) <= 180, place.id);
      assert.ok(["www.openstreetmap.org","mapcarta.com"].includes(new URL(place.reference).hostname), place.id);
    }
    validateReferences({ ...place, refs: place.sources });
    for (const id of place.articles) assert.ok(articles.some(item => item.id === id), id);
    for (const id of place.questions) assert.ok(questions.some(item => item.id === id), id);
  }
  for (const event of events) {
    assert.ok(Number.isFinite(event.sort) && event.date && event.where, event.id);
    assert.ok(periodsById.has(event.period) && byAxis.has(event.axis) && Object.hasOwn(precisionNames,event.precision),event.id);
    assert.ok(event.precision !== "range" || Number.isInteger(event.until) && event.until >= Math.floor(event.sort), event.id);
    assert.ok(event.precision !== "day" || /^\d{4}-\d{2}-\d{2}$/.test(event.iso) && new Date(event.iso).toISOString().startsWith(event.iso),event.id);
    assert.ok(sourcesById.has(event.source), event.id);
    for (const id of event.places) assert.ok(places.some(item => item.id === id), id);
    if (event.article) assert.ok(articles.some(item => item.id === event.article), event.article);
    if (event.question) assert.ok(questions.some(item => item.id === event.question), event.question);
  }
  for (const entity of entities) {
    validateReferences(entity);
    assert.ok(periodsById.has(entity.period), entity.id);
    assert.ok(["شخص", "عائلة"].includes(entity.type), entity.id);
    for (const id of entity.places) assert.ok(places.some(item => item.id === id), id);
    for (const id of entity.events) assert.ok(events.some(item => item.id === id), id);
    for (const id of entity.articles) assert.ok(articles.some(item => item.id === id), id);
    for (const tie of entity.roles||[]) {
      assert.ok(tie.label && tie.detail && entity.refs.includes(tie.source),entity.id);
    }
    for (const relation of entity.links) {
      assert.ok(entities.some(item => item.id === relation.to), relation.to);
      assert.ok(sourcesById.has(relation.source), relation.source);
    }
  }
  assert.equal(new Set(documents.map(entry => entry.source)).size, documents.length, "Duplicate document");
  const documentIds = new Set(documents.map(entry => entry.source));
  assert.equal(documentIds.size, documents.length, "Duplicate document source ID");
  for (const source of sources) {
    if (source.workTitle !== undefined) assert.ok(typeof source.workTitle === "string" && source.workTitle.trim(), source.id);
  }
  for (const org of institutions) {
    for (const [key,group] of Object.entries({places,articles,people:entities,events})) {
      for (const ref of org[key]) assert.ok(group.some(e=>e.id===ref),org.id+" "+ref);
    }
    for (const ref of org.docs) assert.ok(documentIds.has(ref),org.id+" "+ref);
  }
  for (const document of documents) {
    assert.ok(sourcesById.has(document.source) && document.reading, document.source);
    if (document.title !== undefined) assert.ok(typeof document.title === "string" && document.title.trim(), document.source);
    if (document.columns) assert.ok(document.rows?.every(row => row.length === document.columns.length), document.source);
    if (document.image) assert.ok(existsSync(resolve(root, document.image.path)), document.image.path);
  }
  for (const comparison of comparisons) {
    assert.ok(documentIds.has(comparison.left.source) && documentIds.has(comparison.right.source), comparison.id);
    if (comparison.followup) assert.ok(questions.some(q => q.id === comparison.followup), comparison.id);
  }
  for (const pair of memory.pairs) {
    assert.ok(pair.title && pair.conclusion && pair.items.length===2,pair.id);
    for(const item of pair.items) assert.ok(item.detail && byArticle.get(item.article)?.sections.some(s=>s.refs.includes(item.source)),pair.id);
  }
  for (const entry of [...memory.visuals, ...memory.testimonies]) {
    assert.ok(sourcesById.has(entry.source), entry.source);
    assert.ok(places.some(place => place.id === entry.place), entry.place);
    if (entry.image) assert.ok(existsSync(resolve(root, entry.image.path)), entry.image.path);
    if (entry.article) assert.ok(articles.some(article => article.id === entry.article), entry.article);
  }
}

function validateReferences(record) {
  assert.ok(record.refs.length > 0, "Every historical section or question needs a source");
  for (const id of record.refs) assert.ok(sourcesById.has(id), `Missing source: ${id}`);
}

function page(path, title, description, body, { search = false, atlas = false, library = false } = {}) {
  const prefix = path.includes("/") ? "../" : "./";
  const current = path.startsWith("document-") ? "library" : (path.startsWith("profile-") || path.startsWith("family-") || path==="families.html" || path==="families-review.html") ? "people" : path.startsWith("place-") ? "explore" : path.startsWith("article-") ? "articles" :
    path.startsWith("source-") ? "sources" : path.startsWith("question-") ? "questions" : path.replace(".html", "");
  const nav = Object.entries(sectionNames).map(([id, name]) =>
    `<a href="${prefix}${id}.html"${current === id ? ' aria-current="true"' : ""}>${name}</a>`).join("");
  const canonical = path === "index.html" ? siteUrl : siteUrl + path;

  files.set(path, `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${html(description)}">
  ${path === "contribute.html" ? '<meta http-equiv="Content-Security-Policy" content="form-action \'none\'; connect-src \'none\'">' : ""}
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="data:,">
  <title>${html(title === siteName ? title : `${title} | ${siteName}`)}</title>
  <link rel="stylesheet" href="${prefix}archive.css">
  <link rel="stylesheet" href="${prefix}homs.css">
  ${atlas ? '<link rel="stylesheet" href="leaflet.css">' : ""}
  ${path === "families.html" ? '<script defer src="families.js"></script>' : ""}
  ${path === "memory.html" ? '<script defer src="memory.js"></script>' : ""}
  ${path === "articles.html" || path.startsWith("article-") || path === "people.html" ? '<script defer src="reading.js"></script>' : ""}
  ${search ? `<script defer src="${prefix}search.js"></script>` : ""}
  ${atlas ? '<script defer src="leaflet.js"></script><script defer src="explore.js"></script>' : ""}
  ${library ? '<script defer src="library.js"></script>' : ""}
  ${path === "contribute.html" ? '<script defer src="contribute.js"></script>' : ""}
</head>
<body>
  <a class="skip" href="#main">انتقل إلى المحتوى</a>
  <header class="masthead">
    <div class="shell header-row">
      <a class="brand" href="${prefix}" aria-label="أرشيف حمص، الرئيسية"><span class="brand-mark" aria-hidden="true">ح</span>أرشيف حمص</a>
      <nav aria-label="أقسام الأرشيف">${nav}</nav>
    </div>
  </header>
  <main class="shell" id="main">${body}${/^(article|source|document|question|place|family|profile)-/.test(path) ? `<div class="reading correction">${draftLink(path)}</div>` : ""}</main>
  <footer class="shell site-footer">
    <div class="footer-row"><a href="${prefix}method.html">منهج الأرشيف</a><a href="${prefix}contribute.html">أعدّ مسوّدة</a><a href="${prefix}releases.html">سجل الإصدارات</a></div>
  </footer>
</body>
</html>\n`.replace(/[ \t]+$/gm, ""));
}

function list(items, path) {
  return `<ul class="record-list">${items.map(item => `<li${item.lookup ? ` data-lookup="${html(item.lookup)}"` : ""}>
    <div class="record-meta">${html(item.topic ?? item.type ?? item.status)}</div>
    <a class="record-title" href="${path(item.id)}">${html(item.title)}</a>
    <p>${html(item.summary ?? `${item.by}، ${item.year}`)}</p>
  </li>`).join("")}</ul>`;
}

function heading(title, description) {
  return `<div class="page-heading"><h1>${html(title)}</h1><p>${html(description)}</p></div>`;
}

function citations(refs, fragment) {
  return `<ul class="citations" aria-label="شواهد هذه الفقرة">${refs.map(id =>
    `<li><a href="${sourcePath(id)}${fragment ? `#use-${fragment}` : ""}">${html(sourcesById.get(id).title)}</a></li>`).join("")}</ul>`;
}

function sourceUsage(sourceId) {
  return articles.flatMap(article => article.sections.flatMap(section =>
    section.refs.includes(sourceId) ? [{ article, section }] : []));
}

validateContent();

const orderedEvents = [...events].sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id));

function citationLine(source) {
  const edition = source.edition ? "، " + source.edition : "";
  const original = source.original ? " " + source.relation + " «" + citedTitle(sourcesById.get(source.original)) + "»." : "";
  return `${source.by}، «${citedTitle(source)}»، ${source.year}${edition}، ${source.locator}.${original} ${source.url}`;
}

function sourceRelations(source) {
  const links = sources.filter(other => other.original === source.id || other.id === source.original);
  if (!links.length) return "";
  return `<div><dt>صلة النسخ</dt><dd>${links.map(other => `<a href="${sourcePath(other.id)}">${html(other.title)}</a> · ${html(other.original === source.id ? other.relation : source.relation)} ${html(sourcesById.get(other.original === source.id ? source.id : other.id).title)}`).join("<br>")}</dd></div>`;
}

function copyCitation(source) {
  return `<div class="citation-tool">
    <label for="citation-${source.id}">الإحالة العلمية</label>
    <textarea id="citation-${source.id}" readonly rows="4">${html(citationLine(source))}</textarea>
    <button type="button" class="map-event" data-copy="citation-${source.id}" hidden>انسخ الإحالة</button>
    <p class="copy-status" role="status"></p>
  </div>`;
}

function documentImage(image) {
  if (!image) return "";
  return `<figure class="historical-image">
    <a href="${html(image.path)}"><img src="${html(image.path)}" alt="${html(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy"></a>
    <figcaption>${html(image.credit)} <a href="${html(image.creditUrl)}">المجموعة الرقمية</a> · <a href="${html(image.licenseUrl)}">شروط الإتاحة</a></figcaption>
  </figure>`;
}

function memoryCard(entry) {
  return `<article class="visual-entry" id="${entry.id}">
    <h3>${html(entry.title)}</h3>
    <p class="record-meta">${html(entry.kind)} · ${html(entry.date)}</p>
    ${documentImage(entry.image)}
    <p>${html(entry.note)}</p>
    <p><a href="${sourcePath(entry.source)}">بطاقة المصدر</a> · <a href="${placePath(entry.place)}">بطاقة المكان</a></p>
  </article>`;
}

page("memory.html", "ذاكرة المدينة", "خرائط وصور مرخّصة وشهادات منشورة عن حمص وجوارها.", `
  ${heading("ذاكرة المدينة", "تصفّح صور الأماكن والخرائط والشهادات، مع تاريخ كل مادة وموضعها وحقوق عرضها.")}
  <nav class="memory-links" aria-label="داخل ذاكرة المدينة">
    <a href="#pairs">قارن الشواهد</a><a href="#map-compare">الخرائط عبر الزمن</a><a href="#photographs">الصور والبطاقات</a><a href="#oral-history">الشهادات</a>
  </nav>
  <section class="period" id="pairs">
    <div class="section-heading"><h2>قارن الشواهد</h2><a href="library.html">مقارنات الوثائق</a></div>
    <div class="pair-switch" hidden><label for="pair-choice">اختر سؤالًا للمقارنة</label>
    <select id="pair-choice">${memory.pairs.map(p=>`<option value="${p.id}">${html(p.title)}</option>`).join("")}</select>
    <button type="button" class="map-event" id="all-pairs" aria-pressed="false">عرض الكل</button></div>
    <div id="pair-list" aria-live="polite">
    ${memory.pairs.map(p=>`<article class="evidence-pair" id="${p.id}">
      <span class="record-meta">${html(p.type)}</span><h3>${html(p.title)}</h3>
      <div class="compare-grid">${p.items.map(item=>{
        const source=sourcesById.get(item.source);
        return `<div class="compare-col"><h4>${html(source.title)}</h4><p class="record-meta">${html(source.by)} · ${html(source.year)}</p>
          <p>${html(item.detail)}</p>
          <a href="${sourcePath(item.source)}">بطاقة المصدر</a> · <a href="${articlePath(item.article)}">قراءة الملف</a></div>`;
      }).join("")}</div>
      <p class="pair-result"><strong>حدود المقارنة</strong> ${html(p.conclusion)}</p>
      <a href="#${p.id}">رابط هذه المقارنة</a>
    </article>`).join("")}</div>
  </section>
  <section class="period" id="map-compare">
    <div class="section-heading"><h2>الخرائط عبر الزمن</h2><a href="explore.html">افتح الخريطة التفاعلية</a></div>
    <p class="memory-note">ترد الخريطتان في تقريرين مختلفَي النطاق. يبيّن مفتاح كلّ خريطة ما تشمله والمقياس الذي قُرئت عليه.</p>
    <div class="compare-grid">${memory.visuals.filter(entry => entry.kind.includes("خريطة")).map(memoryCard).join("")}</div>
  </section>
  <section class="period" id="photographs">
    <div class="section-heading"><h2>الصور والبطاقات البريدية</h2></div>
    <p class="memory-note">تبيّن كل بطاقة مصدر المادة والتاريخ المتاح في سجلها. يقود الرابط إلى الجهة الحافظة.</p><div class="compare-grid">${memory.visuals.filter(entry => !entry.kind.includes("خريطة")).map(memoryCard).join("")}</div>
  </section>
  <section class="period" id="oral-history" ${memory.testimonies.length ? "" : "hidden"}>
    <div class="section-heading"><h2>الشهادات</h2></div>
    ${memory.testimonies.map(entry => `<article class="reading testimony" id="${entry.id}">
      <h3>${html(entry.title)}</h3><p>${html(entry.summary)}</p>
      <dl class="source-facts"><div><dt>تاريخ نشر الشهادة</dt><dd>${html(entry.published)}</dd></div>
      <div><dt>زمن الواقعة كما ترويها الشهادة</dt><dd>${html(entry.recalled)}</dd></div></dl>
      <p>${html(entry.access)}</p>
      <ul class="citations">
        <li><a href="${sourcePath(entry.source)}">بطاقة الشهادة وكيفية الرجوع إليها</a></li>
        <li><a href="${articlePath(entry.article)}">قراءة مادة الشهادة</a></li>
        <li><a href="${placePath(entry.place)}">المكان المرتبط</a></li>
      </ul>
    </article>`).join("")}
  </section>`);

function compareColumn(entry) {
  const source = sourcesById.get(entry.source);
  return `<div class="compare-col"><h3><a href="${documentPath(source.id)}">${html(documentTitle(source))}</a></h3>
    <p class="record-meta">${html(source.year)} · ${html(source.type)}</p>
    <p>${html(entry.finding)}</p><p class="record-meta">${html(source.locator)}</p>
    <p><a href="${sourcePath(source.id)}">بطاقة المصدر وحدود الشاهد</a></p></div>`;
}

function institutionLinks(field,id) {
  const links=institutions.filter(o=>o[field].includes(id));
  return links.length ? '<nav class="org-links" aria-label="مسارات المؤسسات"><strong>مسارات المؤسسات</strong> '+links.map(o=>'<a href="'+institutionPath(o.id)+'">'+html(o.title)+'</a>').join(' · ')+'</nav>' : "";
}

page("institutions.html","المؤسسات والخدمات","دليل للوصول من المؤسسة إلى وثائقها وأخبارها والأماكن والأشخاص المرتبطين بها.",
  heading("المؤسسات والخدمات","تتبّع مسار المدرسة أو الجمعية أو المرفق بين الوثيقة والحدث والمكان.")+
  list(institutions,institutionPath));

for(const org of institutions){
  const linked=org.articles.map(id=>byArticle.get(id));
  const trail=orderedEvents.filter(e=>org.events.includes(e.id));
  page(institutionPath(org.id),org.title,org.summary,`
    <div class="breadcrumbs"><a href="institutions.html">المؤسسات والخدمات</a><span>${html(org.type)}</span></div>
    ${heading(org.title,org.summary)}
    <div class="study">
      <aside>
        <h2>المكان</h2>
        ${org.places.map(id=>`<a class="place-ref" href="${placePath(id)}">${html(places.find(p=>p.id===id).name)}</a>`).join(" ")}
        ${org.people.length ? '<h2>أسماء في الشواهد</h2>'+entityLinks(entities.filter(e=>org.people.includes(e.id))) : ""}
        <h2>الفترات</h2>
        ${periods.filter(p=>linked.some(a=>a.period===p.id)).map(p=>`<a class="place-ref" href="#era-${p.id}">${html(p.name)}</a>`).join(" ")}
      </aside>
      <article class="reading">
        <h2>من مكتبة الوثائق</h2>
        <ul class="citations">${org.docs.map(id=>`<li><a href="${documentPath(id)}">${html(documentTitle(sourcesById.get(id)))}</a> · ${html(sourcesById.get(id).year)}</li>`).join("")}</ul>
        <h2>على الخط الزمني</h2>
        <ul class="citations">${trail.map(e=>`<li><a href="explore.html#event-${e.id}">${html(e.date)} · ${html(e.title)}</a><p>${html(e.description)}</p></li>`).join("")}</ul>
        ${periods.filter(p=>linked.some(a=>a.period===p.id)).map(p=>`<section id="era-${p.id}"><h2>${html(p.name)}</h2>${list(linked.filter(a=>a.period===p.id),articlePath)}</section>`).join("")}
      </article>
    </div>`);
}

page("library.html", "مكتبة الوثائق", "الوثائق والخرائط والجداول، مع مقارنة مصادر التاريخ المحلي وإحالات قابلة للنسخ.", `
  ${heading("مكتبة الوثائق", "اطّلع على مادة الشاهد وموضعه، وقارن ما تسجّله الوثائق عن المكان والاسم والحدث.")}
  <p><a class="primary-link" href="institutions.html">تصفّح مسارات المؤسسات</a></p>
  <section><div class="section-heading"><h2>الوثائق المتاحة</h2></div>
    ${list(documents.map(document => ({ ...sourcesById.get(document.source),
      title: documentTitle(sourcesById.get(document.source)),
      type: `${document.collection} · ${document.access}`, summary: document.reading,
    })), documentPath)}
  </section>
  <section class="period"><div class="section-heading"><h2>مقارنات المصادر</h2></div>
    ${comparisons.map(comparison => `<article class="comparison" id="${comparison.id}">
      <h3>${html(comparison.title)}</h3><p>${html(comparison.question)}</p>
      <div class="compare-grid">${compareColumn(comparison.left)}${compareColumn(comparison.right)}</div>
      <p class="synthesis">${html(comparison.synthesis)}</p>
      ${comparison.followup ? `<p><a href="${questionPath(comparison.followup)}">السؤال المرتبط في «قيد التحقيق»</a></p>` : ""}
      <p><a href="#${comparison.id}">رابط هذه المقارنة</a></p>
    </article>`).join("")}
  </section>`);

for (const document of documents) {
  const source = sourcesById.get(document.source);
  const related = comparisons.filter(comparison => [comparison.left.source, comparison.right.source].includes(source.id));
  page(documentPath(source.id), documentTitle(source), document.reading, `
    <div class="breadcrumbs"><a href="library.html">مكتبة الوثائق</a><span>${html(document.collection)}</span></div>
    ${heading(documentTitle(source), `${source.year} · ${document.access}`)}
    <article class="reading">
      ${institutionLinks("docs",source.id)}
      <h2>قراءة الشاهد</h2><p>${html(document.reading)}</p>
      ${document.image ? documentImage(document.image) : ""}
      ${document.columns ? `<div class="table-wrap" tabindex="0" role="region" aria-label="جدول البيانات"><table>
        <caption>${html(source.title)} · ${html(source.year)}</caption>
        <thead><tr>${document.columns.map(column => `<th scope="col">${html(column)}</th>`).join("")}</tr></thead>
        <tbody>${document.rows.map(row => `<tr><th scope="row">${html(row[0])}</th>${row.slice(1).map(cell => `<td>${html(cell)}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></div>` : ""}
      <h2>البطاقة والإحالة</h2>
      <p><a href="${sourcePath(source.id)}">فحص بطاقة المصدر</a> · <a href="${html(source.url)}" rel="noreferrer">افتح النسخة لدى الجهة الناشرة</a></p>
      ${copyCitation(source)}
      ${related.length ? `<h2>قارن مع مصادر أخرى</h2><ul class="citations">${related.map(comparison =>
        `<li><a href="library.html#${comparison.id}">${html(comparison.title)}</a></li>`).join("")}</ul>` : ""}
    </article>`, { library: true });
}

function entityLinks(items) {
  return items.length ? `<ul class="citations">${items.map(item =>
    `<li><a href="${entityPath(item.id)}">${html(item.name)}</a></li>`).join("")}</ul>` : "";
}

page("families.html","فهرس عائلات حمص","الأسماء والكنى والفروع وروايات القدوم من الكتب والوثائق المنقولة وشهادات الأهالي.",`
  <div class="breadcrumbs"><a href="people.html">الأعلام والعائلات</a><span>معجم الأسماء</span></div>
  ${heading("عائلات حمص", "ابحث باللقب أو الفرع أو موطن القدوم. افتح الاسم لتجد الشواهد، وتتبّع صلاته كما ترويها المصادر.")}
  <div class="family-intro">
    <section><h2>كيف نقرأ صلة الأسرة بالمدينة؟</h2><p>تُفتح الصفحة عند وجود شاهد يسمّي الأسرة ويبيّن صلتها بحمص. لكلّ خبر قراءة وسند ودرجة ثبوت.</p>
    <a href="method.html#family-documentation">درجات توثيق أخبار العائلات</a></section>
    <section><h2>حصيلة الفحص</h2><p>${number(families.length)} صفحة أسرة في هذه النسخة.</p><a href="families-review.html">القراءات والشواهد</a></section>
  </div>
  <div id="family-tools" hidden>
    <div class="family-fields"><label>الاسم أو الموطن أو تاريخ الذكر<input id="f-name" type="search" maxlength="100" autocomplete="off" placeholder="ابحث باسم مسنَد"></label>
    <label>نوع الشاهد<select id="f-kind"><option value="">كلّ الشواهد</option>${Object.entries(filtersFamily).map(([id,v])=>`<option value="${id}">${v}</option>`).join("")}</select></label>
    <button type="button" id="f-reset">عرض الجميع</button></div>
    <div id="f-letters" aria-label="أوائل الأسماء">${[...new Set(families.map(f=>surname(f.name).charAt(0)))].map(x=>`<button type="button" aria-pressed="false">${html(x)}</button>`).join("")}</div>
    <output id="f-count" aria-live="polite"></output>
  </div>
  <section id="families" aria-label="أسماء العائلات">${families.map(familyCard).join("")}</section>
  <p><a href="families.html">العودة إلى بداية الفهرس</a></p>`);

function familyPageEvidence(family, section) {
  const items = family.evidence.filter(evidence => evidenceSections[section]?.includes(evidence.kind));
  if(!items.length)return "";
  return `<ul class="family-proof">${items.map(evidence => {
    const source = sourcesById.get(evidence.source);
    const value = evidence.target ? familyLink(evidence.target) : html(familyText(evidence));
    const title = evidence.kind === "note" ? "" : `<strong>${html(familyLabels[evidence.kind])}</strong> `;
    return `<li>${title}${evidence.kind === "index" || evidence.kind === "alpha" || evidence.kind === "blog" ? "" : value}
      <a class="f-source" href="${sourcePath(source.id)}">${html(source.title)}</a></li>`;
  }).join("")}</ul>`;
}

function familyPlaceEvidence(family) {
  return family.evidence.filter(evidence => evidence.place).map(evidence => ({
    place: evidence.place, source: evidence.source, text: evidence.info
  }));
}

function renderFamilySection(family, id, title) {
  const notes = (familyResearch[family.id] || []).filter(note => note.section === id);
  const evidence = id === "places" ? familyPlaceEvidence(family) : familyPageEvidence(family, id);
  const references = notes.map(note => `<div class="family-reading"${note.id ? ` id="claim-${html(note.id)}"` : ""}><p>${html(note.text)}
    ${note.profile ? ` <a href="${entityPath(note.profile)}">بطاقة الشخصية</a>` : ""}
    ${note.relatedFamily ? ` · ${familyLink(note.relatedFamily)}` : ""}</p>
    ${note.assessment ? familyAssessment(note.assessment) : `<div class="proof">${citations(note.refs)}</div>`}</div>`).join("");
  return `<section id="${id}"><h2>${title}</h2>${references}${evidence}
    ${!references && (!evidence || id === "places") && familyGaps[id] ? `<p class="family-gap">${familyGaps[id]}</p>` : ""}</section>`;
}

function familyAssessment({grade, witnesses, gap, question}) {
  return `<div class="family-assessment">
    <p class="family-grade"><strong>${familyGrades[grade] || "قيد التحقيق"}</strong></p>
    <ul class="citations" aria-label="شواهد هذه المعلومة">${witnesses.map(({source, locator, type}) => `<li>
      <a href="${sourcePath(source)}">${html(sourcesById.get(source).title)}</a>
      <span> · ${witnessTypes[type]} · ${html(locator)}</span></li>`).join("")}</ul>
    ${gap ? `<p class="family-limitation"><strong>حدود التوثيق وفجوات البحث</strong><br>${html(gap)}
      ${question ? ` <a href="${questionPath(question)}">${html(questions.find(entry => entry.id === question).title)}</a>` : ""}</p>` : ""}
  </div>`;
}
for (const family of families) {
  const recorded = (familyResearch[family.id] || []).length;
  const description = familyRecords.find(record => record.path === familyPath(family.id)).text;
  const indexLink = "families.html#" + family.id;
  const refs = [...new Set([...family.evidence.map(e => e.source), ...(familyResearch[family.id] || []).flatMap(n => n.refs)])];
  const periodNote = recorded
    ? "قراءات للشواهد المتاحة وما يلزم للتحقق من تاريخ الاسم وفروعه وأماكن وروده."
    : "مواضع ورود الاسم في القوائم والشواهد المتاحة.";
  page(familyPath(family.id), family.name + " · عائلات حمص", description, `
    <div class="breadcrumbs"><a href="families.html">عائلات حمص</a><span>${html(family.name)}</span></div>
    <header class="page-heading family-heading">
      <p class="place-label">عائلات حمص</p>
      <h1>${html(family.name)}</h1><p>${periodNote}</p>
      ${family.variants.length ? `<p>صيغ وردت في المراجع · ${family.variants.map(html).join("، ")}</p>` : ""}
      ${family.lookupForms?.length ? `<p>صيغ للمقارنة في البحث · ${family.lookupForms.map(html).join("، ")}</p>` : ""}
    </header>
    <div class="study-layout family-layout">
      <aside aria-label="دليل الصفحة">
        <nav aria-label="أقسام الصفحة"><ul>
          ${Object.entries(familySections).map(([section,title])=>`<li><a href="#${section}">${title}</a></li>`).join("")}
          <li><a href="#family-refs">المراجع</a></li></ul>
        </nav>
        <a href="${indexLink}">موضع الاسم في الفهرس</a>
      </aside>
      <article class="reading family-study" aria-label="مواد الصفحة وشواهدها">
        ${Object.entries(familySections).map(([id,title])=>renderFamilySection(family,id,title)).join("")}
        <section id="family-refs"><h2>المراجع</h2>${citations(refs)}
          ${family.see.length ? `<p>أسماء للمقارنة · ${family.see.map(familyLink).join("، ")}</p>` : ""}
          ${family.articles.length ? `<h3>دراسات ذات صلة</h3><ul class="citations">${family.articles.map(id => `<li><a href="${articlePath(id)}">${html(byArticle.get(id).title)}</a></li>`).join("")}</ul>` : ""}
        </section>
      </article>
    </div>`);
}

const familyReviewNotes = Object.values(familyResearch).flat();
const familyReviewDescription = "حصيلة توثيق أخبار أسر حمص وفجوات التحقيق.";
const familyReviewGrades = [...Object.entries(familyGrades), ["unresolved", "قيد التحقيق"]];
const familyGradeCounts = Object.groupBy(familyReviewNotes.filter(note => note.assessment), note => note.assessment.grade);
page("families-review.html", "حصيلة توثيق عائلات حمص", familyReviewDescription, `
  ${heading("حصيلة توثيق عائلات حمص", "تُحصى الصفحات والقراءات والمصادر كلٌّ على حدة.")}
  <article class="reading">
    <dl class="source-facts">
      <div><dt>صفحات الأسر</dt><dd>${number(families.length)}</dd></div>
      <div><dt>القراءات المسندة</dt><dd>${number(familyReviewNotes.length)}</dd></div>
      <div><dt>بطاقات المصادر</dt><dd>${number(new Set(familyReviewNotes.flatMap(note => note.refs)).size)}</dd></div>
    </dl>
    <ul class="citations" aria-label="عدد القراءات بحسب درجة الثبوت">${familyReviewGrades.map(([grade,label]) => `<li>${label} · ${number(familyGradeCounts[grade]?.length ?? 0)}</li>`).join("")}</ul>
    <p><a href="families.html">فهرس العائلات</a> · <a href="method.html#family-documentation">كيف تُقرأ درجات التوثيق؟</a></p>
  </article>`);

page("people.html", "الأعلام والعائلات", "بطاقات لأعلام وجماعات وردت لها شواهد في مواد أرشيف حمص.", `
  ${heading("الأعلام والعائلات", "استكشف بطاقات الأسماء وعلاقاتها الموثّقة بالأماكن والأحداث والمصادر.")}
  <section class="f-feature"><h2><a href="families.html">فهرس عائلات حمص</a></h2>
  <p>${number(families.length)} مدخلًا للأسماء والكنى والفروع. ابحث في روايات القدوم، والشواهد المباشرة وما يرد في النقول.</p><a href="families.html">تصفّح الفهرس العائلي</a></section>
  <div class="profile-filter" hidden><label for="person-name">ابحث في الأسماء والمهن والمؤسسات</label>
    <input type="search" id="person-name" autocomplete="off"><output id="person-count"></output></div>
  ${["شخص", "عائلة"].map(type => `<section class="period"><div class="section-heading"><h2>${type === "شخص" ? "الأعلام" : "العائلات"}</h2></div>
    ${list(entities.filter(entity => entity.type === type).map(entity => ({
      ...entity, title: entity.name, type: periodsById.get(entity.period).name, lookup: [entity.name,...entity.aliases, entity.summary, entity.relation,...(entity.roles||[]).map(t=>t.label+" "+t.detail)].join(" "),
    })), entityPath)}</section>`).join("")}`);

for (const entity of entities) {
  page(entityPath(entity.id), entity.name, entity.summary, `
    <div class="breadcrumbs"><a href="people.html">الأعلام والعائلات</a><span>${html(entity.type)}</span></div>
    ${heading(entity.name, entity.summary)}
    <article class="reading">
      <dl class="source-facts">
        <div><dt>صيغ الاسم في الفهرس</dt><dd>${entity.aliases.map(html).join("، ")}</dd></div>
        <div><dt>المكان ودليل الصلة</dt><dd>${entity.places.map(id => `<a href="${placePath(id)}">${html(places.find(p => p.id === id).name)}</a>`).join("، ")}. ${html(entity.relation)}</dd></div>
      </dl>
      ${institutionLinks("people",entity.id)}
      ${entity.roles?.length ? `<h2>المهن والمؤسسات</h2><dl class="source-facts">${entity.roles.map(t=>`<div><dt>${html(t.label)}</dt><dd>${html(t.detail)} · <a href="${sourcePath(t.source)}">شاهد الصلة</a></dd></div>`).join("")}</dl>` : ""}
      <h2>المصادر</h2>${citations(entity.refs)}
      ${entity.links.length ? `<h2>علاقات موثّقة</h2><ul class="citations">${entity.links.map(link =>
        `<li><a href="${entityPath(link.to)}">${html(entities.find(target => target.id === link.to).name)}</a> · ${html(link.label)} · <a href="${sourcePath(link.source)}">دليل الصلة</a></li>`).join("")}</ul>` : ""}
      <h2>مواد مرتبطة</h2><ul class="citations">${entity.articles.map(id =>
        `<li><a href="${articlePath(id)}">${html(articles.find(item => item.id === id).title)}</a></li>`).join("")}
        ${entity.events.map(id => `<li><a href="explore.html#event-${id}">${html(events.find(event => event.id === id).title)}</a></li>`).join("")}</ul>
    </article>`);
}

function eventCards(items) {
  return items.map(event => `<article class="event" id="event-${event.id}" data-places="${html(event.places.join(" "))}"
    data-start="${event.sort}" data-end="${event.until ?? event.sort}" data-periods="${(event.periods||[event.period]).join(" ")}" data-axis="${event.axis}" data-precision="${event.precision}" data-period="${html(event.period)}" data-topic="${html(event.topic)}">
    <p class="event-date">${event.iso ? `<time datetime="${event.iso}">${html(event.date)}</time>` : html(event.date)} · ${precisionNames[event.precision]}</p>
    <span>${html(byAxis.get(event.axis).title)}</span>
    <h3>${html(event.title)}</h3>${institutionLinks("events",event.id)}<p>${html(event.description)}</p>
    <p class="record-meta">${html(event.where)} · ${html(event.topic)}</p>
    <ul class="citations">
      <li>تاريخ الشاهد · ${html(sourcesById.get(event.source).year)}<br><a href="${sourcePath(event.source)}">${html(sourcesById.get(event.source).title)}</a></li>
      ${event.article ? `<li><a href="${articlePath(event.article)}">اقرأ المقال</a></li>` : ""}
      ${event.question ? `<li><a href="${questionPath(event.question)}">تابع التحقيق</a></li>` : ""}
    </ul>
    ${event.places.some(id=>places.find(p=>p.id===id)?.lat != null) ? `<button class="map-event" type="button" hidden>اعرض المواضع على الخريطة</button>` : ""}
  </article>`).join("");
}

page("explore.html", "الخريطة والخط الزمني", "استكشف مواضع حمص وجوارها، واربط الأحداث والمصادر بالمكان والزمن.", `
  ${heading("الخريطة والخط الزمني", "اختر موضعًا أو فترة لقراءة أحداث حمص وجوارها، وراجع شاهد كل حدث.")}
  <section class="explore-map" aria-labelledby="place-heading">
    <div class="section-heading"><h2 id="place-heading">خريطة الأماكن</h2></div>
    <p>اختر طبقة الطرق أو المياه المعاصرة، أو افتح بطاقة موضع وراجِع تاريخه ودقّة إحداثياته. تبقى المواضع غير المعيّنة في الدليل النصّي.</p>
    <p class="record-meta">طبقات الطرق والمياه من <a href="https://www.openstreetmap.org/copyright">© مساهمي OpenStreetMap</a>، بلقطة بيانات مؤرّخة في ٢٠ كانون الأوّل ٢٠٢٦. <a href="assets/homs-basemap.geojson">تنزيل البيانات المرخّصة</a></p>
    <div id="map-choices" class="map-choices" hidden>
      <button id="show-map" type="button">افتح الخريطة التفاعلية</button>
      <button id="fit-map" type="button" hidden>عد إلى مدينة حمص</button>
      <button id="nearby-map" type="button" hidden>اعرض حمص وجوارها</button>
    </div>
    <p id="map-status" role="status" hidden></p>
    <div id="archive-map" role="region" aria-label="خريطة حمص وما يجاورها" tabindex="0" hidden></div>
    <p id="point-note" role="status"></p>
    <div id="place-tools" hidden><label for="place-name">دليل المواضع</label>
      <input type="search" id="place-name" placeholder="ابحث باسم المكان">
      <select id="place-area" aria-label="نطاق المكان"><option value="">كل المواضع</option><option value="city">داخل المدينة</option><option value="near">جوار حمص</option><option value="far">صلات أبعد</option><option value="unknown">بلا إحداثيات</option></select>
      <span id="place-count" role="status"></span></div>
    <div class="place-strip" aria-label="قائمة المواضع">${places.map(place => `<div class="place-chip" data-place="${place.id}"
      data-kind="${html(place.kind)}" data-area="${place.area ?? "near"}" data-lat="${place.lat ?? ""}" data-lon="${place.lon ?? ""}" data-radius="${place.radius ?? 0}" data-search="${html(place.aliases.join(" "))}">
        <a href="${placePath(place.id)}">${html(place.name)}</a>
        <span>${html(place.kind)} · ${place.lat == null ? "موضع غير معيّن" : place.radius ? "نطاق تقريبي" : "نقطة تمثيلية"}</span>
        <span>الملفات · ${number(place.articles.length)}</span>
        ${place.lat != null ? '<button type="button" class="locate" hidden>حدّد على الخريطة</button>' : ""}
        <button type="button" data-select-place="${place.id}" hidden>أحداث ${html(place.name)}</button>
      </div>`).join("")}</div>
  </section>
  <section class="timeline" aria-labelledby="timeline-heading">
    <div class="section-heading"><h2 id="timeline-heading">الخط الزمني</h2></div>
    <p>تُرتّب الفترات بحسب بدايتها والتقديرات في موضعها التقريبي. راجع تاريخ الشاهد أسفل كل واقعة. اختر مرشّحًا أو اجمع بين أكثر من واحد.</p>
    <button type="button" id="reset-timeline" class="map-event" hidden>أظهر كل الأحداث</button>
    <div id="timeline-filters" class="timeline-filters" hidden>
      <label>المكان<select id="event-place"><option value="">جميع المواضع</option>${places.map(place =>
        `<option value="${place.id}">${html(place.name)}</option>`).join("")}<option value="regional">نطاقات أوسع أو غير معيّنة</option></select></label>
      <label>الفترة<select id="event-period"><option value="">كل الفترات</option>${periods.map(period =>
        `<option value="${period.id}">${html(period.name)}</option>`).join("")}</select></label>
      <label>المحور<select id="event-axis"><option value="">كل المحاور</option>${axes.filter(a=>events.some(e=>e.axis===a.id)).map(a=>`<option value="${a.id}">${html(a.title)}</option>`).join("")}</select></label>
      <label>من سنة ميلادية<input type="number" id="event-from" inputmode="numeric"></label>
      <label>إلى سنة ميلادية<input type="number" id="event-to" inputmode="numeric"></label>
      <label>دقّة التاريخ<select id="event-precision"><option value="">كل التواريخ</option>${Object.entries(precisionNames).map(([id,v])=>`<option value="${id}">${v}</option>`).join("")}</select></label>
      <label>الموضوع<select id="event-topic"><option value="">كل الموضوعات</option>${[...new Set(events.map(e => e.topic))].map(topic =>
        `<option>${html(topic)}</option>`).join("")}</select></label>
    </div>
    <p id="timeline-status" role="status" hidden></p>
    <div class="event-stream">${eventCards(orderedEvents)}</div>
  </section>`, { atlas: true });

for (const place of places) {
  page(placePath(place.id), place.name, place.description, `
    <div class="breadcrumbs"><a href="explore.html">الخريطة والزمن</a><span>${html(place.kind)}</span></div>
    ${heading(place.name, place.description)}
    <div class="reading">
      <p><a class="primary-link" href="explore.html#place=${place.id}">${place.lat == null ? "المكان في الدليل" : "اعرض المكان وأحداثه"}</a></p>
      <dl class="source-facts">
        <div><dt>أسماء للبحث</dt><dd>${place.aliases.map(alias => `<bdi>${html(alias)}</bdi>`).join("، ")}</dd></div>
        <div><dt>دقّة الموضع</dt><dd>${html(place.precision || (place.radius ? "نطاق تمثيلي لا يرسم حدود الحي التاريخي." : "نقطة لتمثيل التجمّع المعاصر، تتغير حدود العمران عبر الزمن."))}</dd></div>
        ${place.reference ? `<div><dt>مصدر الإحداثيات المعاصرة</dt><dd><a href="${html(place.reference)}">${place.reference.includes("mapcarta.com") ? "GeoNames عبر Mapcarta" : "مساهمو OpenStreetMap"}</a></dd></div>` : ""}
      </dl>
      ${institutionLinks("places",place.id)}
      <h2>مواد مرتبطة بالمكان</h2>
      <ul class="citations">${place.articles.map(id => `<li><a href="${articlePath(id)}">${html(articles.find(a => a.id === id).title)}</a></li>`).join("")}
        ${place.questions.map(id => `<li><a href="${questionPath(id)}">${html(questions.find(q => q.id === id).title)}</a></li>`).join("")}
      </ul>
      ${entities.some(entity => entity.places.includes(place.id))
        ? `<h2>أعلام وعائلات</h2>${entityLinks(entities.filter(entity => entity.places.includes(place.id)))}` : ""}
      <h2>مراجع الملفات المرتبطة بالمكان</h2>
      <p>تشمل هذه القائمة شواهد المقارنة. قد يتناول المرجع موضعًا آخر في الدراسة نفسها. اتبع إحالة الفقرة لمعرفة ما يوثّقه مباشرة.</p>${citations(place.sources)}
      ${[...memory.visuals, ...memory.testimonies].some(entry => entry.place === place.id) ? `<h2>ذاكرة المكان</h2>
        <ul class="citations">${[...memory.visuals, ...memory.testimonies].filter(entry => entry.place === place.id).map(entry =>
          `<li><a href="memory.html#${entry.id}">${html(entry.title)}</a></li>`).join("")}</ul>` : ""}
    </div>`);
}

page("index.html", siteName, "موسوعة تاريخية موثّقة عن حمص، أهلها وعمرانها وذاكرتها.", `
  <section class="hero homs-hero">
    <div class="hero-copy">
      <p class="place-label">سورية</p>
      <h1>أرشيف حمص</h1>
      <p class="intro">لحمص في كتب البلدان خبر، وفي وثائقها أسماء بيوت وحارات، وفي صورها ملامح من حياة أهلها. اقرأ الخبر في موضعه وارجع إلى شاهده.</p>
      <form class="search-box" role="search" action="articles.html" method="get">
        <label for="home-search">ابحث في الأرشيف</label>
        <div><input type="search" name="q" id="home-search" placeholder="اسم حيّ، أسرة، وثيقة"><button>بحث</button></div>
      </form>
      <div class="home-links"><a href="topics.html">تصفّح المحاور</a><a href="program.html">برنامج الدراسات</a><a href="explore.html">افتح أطلس حمص</a></div>
    </div>
    <figure class="homs-plate">
      <a href="article-castle-view.html"><img src="assets/homs-matson-00153.jpg" alt="أسطح حمص ومآذنها في صورة تاريخية من القلعة" width="737" height="1024" fetchpriority="high"></a>
      <figcaption><a href="article-castle-view.html">حمص في صورة من القلعة</a><span>نحو ١٩٠٠–١٩٢٠ · <a href="source-matson-castle.html">مجموعة ماتسون</a></span></figcaption>
    </figure>
  </section>
  <div class="axis-bar"><a href="topics.html">محاور الموسوعة</a><span>${number(articles.length)} دراسة مكتملة</span><a href="releases.html">الإصدار <bdi>${html(data.version)}</bdi></a></div>
  <div class="home-sections">
    <section><div class="section-heading"><h2>من الموسوعة</h2><a href="articles.html">كلّ الدراسات</a></div>${list(articles.slice(-5).reverse(), articlePath)}</section>
    <aside><div class="section-heading"><h2>قيد التحقيق</h2><a href="questions.html">كلّ المسائل</a></div>${list(questions.slice(0,3), questionPath)}</aside>
  </div>`);

page("articles.html", "الموسوعة", "مقالات أرشيف حمص بحسب الحقبة والموضوع مع إحالات إلى مصادرها.", `
  ${heading("الموسوعة", "اقرأ عن المدينة وابحث في المقالات والأماكن والوثائق والشهادات والأسئلة المفتوحة.")}
  <p><a href="institutions.html">دليل المؤسسات والخدمات</a> · <a href="library.html">تصفّح الوثائق</a></p>
  <details id="saved" class="saved" hidden>
    <summary>مفضّلتي <span id="saved-count"></span></summary>
    <p id="saved-info" role="status"></p><ul class="record-list" id="saved-items"></ul>
  </details>
  <form class="search-box directory-search" role="search" action="articles.html" method="get">
    <label for="archive-search">ابحث بالاسم أو الموضوع</label>
    <div><input type="search" id="archive-search" name="q" placeholder="ابحث عن حمص أو العاصي"><button>بحث</button></div>
  </form>
  <div id="search-filters" class="timeline-filters" hidden>
    <label>نوع المادة<select id="search-kind"><option value="">كل المواد</option>${["المقالات","الأماكن","الأحداث","الأعلام","العائلات","المؤسسات","المصادر","الوثائق","الصور والخرائط","الشهادات","المقارنات","قيد التحقيق","المعجم"].map(name => `<option>${name}</option>`).join("")}</select></label>
    <label>الفترة<select id="search-period"><option value="">كل الفترات</option>${periods.map(period => `<option value="${period.id}">${html(period.name)}</option>`).join("")}</select></label>
    <label>المكان<select id="search-place"><option value="">جميع الأماكن</option>${places.map(place => `<option value="${place.id}">${html(place.name)}</option>`).join("")}</select></label>
    <label>الدفعة<select id="search-batch"><option value="">كل الدفعات</option>${program.filter(b=>articles.some(a=>a.batch===b.batch)).map(b=>`<option value="${b.batch}">${number(b.batch)}</option>`).join("")}</select></label>
    <label>درجة الثبوت<select id="search-grade"><option value="">كل الدرجات</option>${Object.entries(reportGrades).map(([id,label])=>`<option value="${id}">${label}</option>`).join("")}</select></label>
      <label>المحور<select id="search-axis"><option value="">كل المحاور</option>${axes.map(axis => `<option value="${axis.id}">${html(axis.title)}</option>`).join("")}</select></label>
    <label>المطابقة<select id="search-mode"><option value="">بالاسم وصِيَغه</option><option value="exact">العبارة الحرفية</option></select></label>
    <button id="clear-search" class="map-event" type="button">امسح البحث والمرشّحات</button>
  </div>
  <noscript><p>يمكن تصفّح المقالات حسب الحقبة أدناه. يتطلب البحث النصي تشغيل JavaScript.</p></noscript>
  <div id="search-results" hidden><p id="search-status" role="status"></p><div id="search-groups"></div></div>
  <div id="article-directory">
    <p><a class="primary-link" href="topics.html">تصفّح الملفات بحسب المحور</a></p>
    ${periods.map(period => `<section class="period" id="${period.id}"><div class="section-heading"><h2>${html(period.name)}</h2></div>
      <p>${html(period.note)}</p>${list(articles.filter(article => article.period === period.id), articlePath)}</section>`).join("")}
  </div>`, { search: true });

page("sources.html", "المصادر", "سجل المراجع والوثائق التي تسند مواد أرشيف حمص.", `
  ${heading("المصادر", "لكل مصدر بطاقة تُبيّن الجهة والموضع الذي عوين وحدود ما يشهد به.")}
  <div class="timeline-filters" id="ref-tools" hidden>
    <label>ابحث في المراجع<input id="ref-q" type="search" placeholder="المؤلف، الجهة، الصفحة، رقم الوثيقة"></label>
    <label>نوع المصدر<select id="ref-kind"><option value="">كل الأنواع</option>${[...new Set(sources.map(s=>s.type))].sort((a,b)=>a.localeCompare(b,"ar")).map(t=>`<option>${html(t)}</option>`).join("")}</select></label>
    <button type="button" class="map-event" id="ref-clear">عرض الكل</button>
  </div>
  <p id="ref-count" role="status">عدد البطاقات · ${number(sources.length)}</p>
  <div class="reference-directory">${sources.map(s=>{
    const studies = [...new Set(sourceUsage(s.id).map(u=>u.article))];
    return `<section id="ref-${s.id}" data-type="${html(s.type)}">
      <span class="record-meta">${html(s.type)} · ${html(s.year)}</span>
      <h2><a href="${sourcePath(s.id)}">${html(s.title)}</a></h2>
      <p>${html(s.by)}${s.edition ? " · "+html(s.edition) : ""}</p>
      <p class="locator">${html(s.locator)}</p>
      ${studies.length ? `<details><summary>الدراسات المستشهِدة · ${number(studies.length)}</summary><ul>${studies.map(a=>`<li><a href="${articlePath(a.id)}#section-${a.sections.find(p=>p.refs.includes(s.id)).id}">${html(a.title)}</a></li>`).join("")}</ul></details>` : ""}
    </section>`;
  }).join("")}</div>`, {library:true});

page("questions.html", "قيد التحقيق", "أسئلة تاريخية في أرشيف حمص تنتظر شاهدًا يحسمها.", `
  ${heading("قيد التحقيق", "هنا تُعرض الأسئلة التي لها إحالات قابلة للفحص. لكل سؤال بطاقة توضّح ما نعرفه والدليل الذي نبحث عنه.")}
  ${list(questions, questionPath)}`);

const glossaryGroups = Object.groupBy(glossary, entry => entry.category);
page("glossary.html", "معجم أرشيف حمص", "ألفاظ التحقيق والتاريخ والعمران والأسماء مع شواهدها.", `
  ${heading("معجم أرشيف حمص", "اقرأ اللفظ في بابه، أو اطلبه بالرسم الذي ورد في الشاهد.")}
  <p><a href="articles.html#kind=المعجم">ابحث في المعجم</a> · <a href="#alphabetical">الفهرس الهجائي</a></p>
  <div class="glossary-grid">${Object.entries(glossaryGroups).map(([category, entries]) => `
    <section><h2>${html(category)}</h2><ul class="citations">${entries.map(e => `<li><a href="#${e.id}">${html(e.display)}</a></li>`).join("")}</ul></section>`).join("")}</div>
  <section id="alphabetical" class="period"><h2>الفهرس الهجائي</h2>
    ${[...glossary].sort((a,b) => a.term.localeCompare(b.term,"ar")).map(e => `
      <article id="${e.id}" class="reading"><h3>${html(e.display)}</h3><p>${html(e.definition)}</p><p>${html(e.example)}</p>
        <p><a href="${html(e.path)}">موضع الشاهد</a> · <a href="#alphabetical">العودة إلى الفهرس</a></p></article>`).join("")}
  </section>`);

page("program.html", "برنامج الدراسات", "ثلاثون دفعة لتوثيق حمص وأهلها وعمرانها.", `
  ${heading("برنامج الدراسات", "يُعدّ كلّ معرّف لدراسة واحدة. تُحسب دراسة التأسيس ضمن دفعتها، وتُفهرس البطاقات والوثائق على حدة.")}
  <p>${number(articles.length)} دراسة من ${number(program.reduce((n,b) => n+b.target,0))} مستهدفة. <a href="topics.html">تقدّم المحاور العشرة</a></p>
  <div class="axis-grid">${program.map(batch => {
    const studies = articles.filter(a => a.batch === batch.batch);
    const coverage = axes.map(axis => ({
      axis,
      done: studies.filter(study => study.axis === axis.id).length,
      target: axisQuota(axis.id, batch.batch),
    }));
    const done = studies.length;
    const remaining = coverage.reduce((sum, row) => sum + Math.max(0, row.target - row.done), 0);
    const status = done === batch.target && remaining === 0 ? "مكتملة" : done ? "قيد العمل" : "في برنامج البحث";
    return `<section id="batch-${batch.batch}"><h2>${number(batch.batch)} · ${html(batch.title)}</h2>
      <p>${number(done)} من ${number(batch.target)} · ${status}</p>
      <p>${html(batch.evidence)}. ${html(batch.check)}</p>
      <details><summary>حصة المحاور${done && remaining ? ` · بقي ${number(remaining)} لاستيفائها` : ""}</summary>
        <ul>${coverage.map(({axis, done, target}) => `<li><a href="topics.html#${axis.id}">${html(axis.title)}</a> · ${number(done)} من ${number(target)}</li>`).join("")}</ul>
      </details>
      ${done ? `<details><summary>دراسات الدفعة</summary>
        <ul>${studies.map(study => `<li><a href="${articlePath(study.id)}">${html(study.title)}</a></li>`).join("")}</ul>
      </details>` : ""}</section>`;
  }).join("")}</div>`);

page("contribute.html", "أعدّ مسوّدة مساهمة", "صحّح خبرًا أو أضف مرجعًا في مسوّدة تبقى على جهازك.", `
  ${heading("أعدّ مسوّدة مساهمة", "تُنشأ المسوّدة على جهازك. ويمكنك تعديلها ونسخها أو طباعتها.")}
  <form id="draft-form" class="reading draft-form" method="dialog" autocomplete="off">
    <p id="draft-context" hidden></p>
    <label>نوع المساهمة<select name="kind"><option>تصحيح معلومة أو رابط</option><option>إضافة مرجع</option><option>تعليق</option><option>وصف صورة</option><option>وصف وثيقة</option></select></label>
    <label>العنوان <input name="title" required maxlength="180"></label>
    <label>نصّ المساهمة وموضع التصحيح <textarea name="body" rows="5" required maxlength="6000"></textarea></label>
    <label>المكان أو التاريخ التقريبي <input name="where" maxlength="180"></label>
    <label>رابط المرجع <input name="reference" type="url" maxlength="500"></label>
    <label>وصف المرفق والجهة الحافظة <input name="material" maxlength="400"></label>
    <label>الاسم الذي تودّ نسب المساهمة إليه <input name="credit" maxlength="180"></label>
    <label>وسيلة اتصال اختيارية <input name="contact" maxlength="180"></label>
    <fieldset><legend>أوجه الإذن عند تسليم المادّة</legend>
      <label><input name="permissions" type="checkbox" value="المراجعة الخاصة"> المراجعة الخاصة</label>
      <label><input name="permissions" type="checkbox" value="حفظ الأصل"> حفظ الأصل</label>
      <label><input name="permissions" type="checkbox" value="عرض ما أملك حقّ نشره بعد الاعتماد"> عرض ما أملك حقّ نشره بعد الاعتماد</label>
    </fieldset>
    <button id="draft-make" type="button" hidden>أنشئ المسوّدة</button>
    <noscript><p>يتطلّب إنشاء المسوّدة تشغيل البرمجة في المتصفّح. يمكنك نسخ الحقول يدويًّا.</p></noscript>
    <section id="draft-result" hidden>
      <label>المسوّدة <textarea id="draft-text" dir="auto" rows="10"></textarea></label>
      <button type="button" id="draft-copy">انسخ</button> <button type="button" id="draft-print">اطبع</button> <button type="button" id="draft-save">نزّل نصًّا</button>
    </section>
    <button type="reset" id="draft-clear" hidden>امسح</button>
    <p id="draft-status" role="status"></p>
  </form>`);

page("method.html", "عن الأرشيف", "منهج البحث والتوثيق والخصوصية في أرشيف حمص.", `
  ${heading("عن الأرشيف", "موسوعة عربية عن مدينة حمص في وسط سورية، من أقدم العصور إلى اليوم.")}
  <article class="reading">
    <section id="family-documentation"><h2>توثيق أخبار العائلات</h2>
      <p>تُقدّر درجة التوثيق لكل خبر. قد يثبت موقع سكن شخص وتبقى صلته بفرع من العائلة قيد البحث.</p>
      <dl>
        <dt>${familyGrades.original}</dt><dd>عُوين نص الوثيقة الأصلية أو صورتها، ويدل الموضع المحدد فيها على المعلومة.</dd>
        <dt>${familyGrades.corroborated}</dt><dd>تتفق مصادر مستقلة على المعلومة نفسها. يُنسب تكرار النقل في مواقع عدة إلى مصدره المشترك.</dd>
        <dt>${familyGrades.single}</dt><dd>ترد المعلومة في شاهد واحد. يظهر اسم المصدر وموضع الخبر والفجوة التي تبقى بعد قراءته.</dd>
        <dt>${familyGrades.conflicting}</dt><dd>تتباين الشواهد. تُعرض مواضع الاختلاف وما يمكن الرجوع إليه لحسمه.</dd>
        <dt>قيد التحقيق</dt><dd>تورد القراءة شواهد على أجزاء من الخبر، أو تعرض صلة أو مطابقة تحتاج إلى شاهد إضافي. توضّح حدود التوثيق ما بقي مفتوحًا.</dd>
        <dt>قيد التحقيق</dt><dd>سؤال مفتوح يرافق الخبر. يقود الرابط إلى مادة البحث والوثيقة أو القرينة المطلوبة.</dd>
      </dl>
      <p>تُظهر بطاقة الشاهد إن كنا عاينا النص أو اطلعنا على نقل أو وصف فهرسي. يتسع تطبيق هذا العرض مع مراجعة العائلات على دفعات.</p>
    </section>
    <section><h2>كيف نقرأ الشاهد؟</h2><p>يشير كل مقال إلى موضع محدّد في وثيقة أو كتاب أو جدول منشور. نميّز النص الذي عوين أمامنا من النقل عن طبعة أو ملخّص، ونوثّق تاريخ المصدر وتاريخ الواقعة كلًّا على حدة. تُراجَع التهجئات بحسب الجغرافيا والسياق الإداري والزمني.</p></section>
    <section><h2>نطاق المدينة والجوار</h2><p>يُحمل اسم حمص على معناه في كل شاهد. ويُعرف بالسياق إن كان المراد المدينة أو الجند أو القضاء أو المحافظة. تُذكر المواضع المجاورة عند ثبوت صلتها بالمدينة.</p></section>
    <section><h2>الحقوق وخصوصية الأفراد</h2><p>نعرض المواد التي تسمح شروطها بالعرض ونحيل إلى الجهة الحافظة عندما يكون الأصل مقيّدًا. تُراجع الروايات والأسماء بعناية، وتُميّز الإشارات المحتملة من العلاقات الموثقة.</p></section>
    <section><h2>التحرير</h2><p>تحفظ النقول رسمها، وتُكتب خلاصات الدراسات بفصحى تاريخية سورية. ويُثبت لكلّ خبر سند ومبلغ دلالة.</p></section>
    <section><h2>المسوّدات وقائمة القراءة</h2><p>تُحفظ القائمة على جهاز القارئ. وتتيح صفحة المساهمة إنشاء مسوّدة ونسخها أو طباعتها محليًّا.</p><p><a href="contribute.html">أعدّ مسوّدة مساهمة</a></p></section>
  </article>`);

page("topics.html", "محاور الموسوعة", "دليل موضوعي لملفات المدينة وجوارها.", `
  ${heading("محاور الموسوعة", "تُحسب الدراسة مرة واحدة في محورها الرئيسي. وتظهر روابط إضافية تحت المحاور المتصلة بها.")}
  <p>برنامج الدراسات · ${number(articles.length)} دراسة من ${number(axes.reduce((s,a)=>s+a.target,0))} مستهدفة. تعرض الأرقام عدد الدراسات مقابل هدف كل محور. تبقى <a href="families.html">مداخل العائلات</a> و<a href="questions.html">أسئلة التحقيق</a> خارج هذا العدّ.</p>
  <div class="axis-grid">${axes.map(axis => {
    const items = articles.filter(a => a.axis === axis.id);
    const connected = articles.filter(a=>a.also?.includes(axis.id));
    return `<section id="${axis.id}"><h2>${html(axis.title)} <small>${number(items.length)} من ${number(axis.target)}</small></h2>
      ${items.length ? `<ul>${items.map(a => `<li><a href="${articlePath(a.id)}">${html(a.title)}</a></li>`).join("")}</ul>` : "<p>البحث جارٍ في هذا المحور.</p>"}
      ${connected.length?`<details><summary>من محاور أخرى · ${number(connected.length)}</summary><ul>${connected.map(a=>`<li><a href="${articlePath(a.id)}">${html(a.title)}</a></li>`).join("")}</ul></details>`:""}</section>`;
  }).join("")}</div>`);

page("releases.html", "سجل الإصدارات", "تغييرات الموسوعة منذ بدء التوسّع.", `
  ${heading("سجل الإصدارات", "بدأ العمل بخمس دراسات تأسيسية. تحسب الدراسة مرة واحدة عند اكتمالها، وتُفهرس بطاقات المصادر والأماكن على حدة.")}
  <article class="reading">${[...releases].reverse().map(r => `<section id="edition-${r.edition}">
    <h2>الإصدار ${number(r.edition)}</h2><p>${html(r.notes)}</p>
    ${r.count ? `<p>الملفات المكتملة في الدفعة · ${number(r.count)}</p>` : `<p><a href="families.html">تصفح صفحات العائلات</a></p>`}
    <ul>${articles.filter(a => a.edition === r.edition).map(a => `<li><a href="${articlePath(a.id)}">${html(a.title)}</a></li>`).join("")}</ul>
    </section>`).join("")}</article>`);

for (const article of articles) {
  const axis = byAxis.get(article.axis);
  const question = questions.find(q => q.id === article.question);
  const familyRefs=families.filter(f=>f.articles.includes(article.id));
  const localPlaces = places.filter(p => p.articles.includes(article.id));
  page(articlePath(article.id), article.title, article.summary, `
    <div class="breadcrumbs"><a href="articles.html">الموسوعة</a><a href="topics.html#${axis.id}">${html(axis.title)}</a><span>${html(periodsById.get(article.period).name)}</span></div>
    <header class="page-heading study-heading"><h1>${html(article.title)}</h1><p><strong>الخلاصة</strong> · ${html(article.summary)}</p></header>
    <div class="save-actions" hidden><button type="button" class="map-event" id="save-file" data-save="${article.id}" aria-pressed="false">أضف إلى المفضّلة</button>
      <a href="articles.html#saved">مفضّلتي</a><span id="saved-info" role="status"></span></div>
    <div class="study">
      <aside><span class="record-meta">${html(article.scope)}</span><a class="place-ref" href="program.html#batch-${article.batch}">الدفعة ${number(article.batch)}</a><h2>${html(article.focus)}</h2>
        <nav aria-label="فقرات الدراسة"><ol>${article.sections.map(s => `<li><a href="#section-${s.id}">${html(s.title)}</a></li>`).join("")}</ol></nav>
        ${(article.also||[]).map(id=>`<a class="place-ref" href="topics.html#${id}">${html(byAxis.get(id).title)}</a>`).join(" ")}
        ${localPlaces.map(p => `<a class="place-ref" href="${placePath(p.id)}">${html(p.name)}</a>`).join(" ")}
      </aside>
      <article class="reading" aria-label="الدراسة والشواهد">${article.sections.map(section =>
        `<section id="section-${section.id}"><h2>${html(section.title)}</h2><p>${html(section.text)}</p>
          <div class="proof"><span>الشواهد</span>${citations(section.refs, `${article.id}-${section.id}`)}
          <a class="grade-summary" href="method.html#family-documentation">${reportGrades[section.grade]}</a>
          ${glossary.filter(e => e.path === articlePath(article.id) + "#section-" + section.id).map(e => `<a href="glossary.html#${e.id}">${html(e.display)} في المعجم</a>`).join(" ")}
          ${draftLink(articlePath(article.id), "#section-" + section.id)}</div></section>`).join("")}
        ${question ? `<p class="research-link">قيد التحقيق · <a href="${questionPath(question.id)}">${html(question.title)}</a></p>` : ""}
        ${familyRefs.length?`<details class="family-help"><summary>أسماء ذات صلة في فهرس العائلات · ${number(familyRefs.length)}</summary><p>${familyRefs.map(f=>familyLink(f.id)).join(" · ")}</p></details>`:""}
        ${entities.some(entity => entity.articles.includes(article.id)) ? `<h2>أعلام وعائلات</h2>${entityLinks(entities.filter(entity => entity.articles.includes(article.id)))}` : ""}
        ${events.some(e=>e.article===article.id) ? `<h2>في الخط الزمني</h2><ul>${orderedEvents.filter(e=>e.article===article.id).map(e=>`<li><a href="explore.html#event-${e.id}">${html(e.date)} · ${html(e.title)}</a></li>`).join("")}</ul>` : ""}
        ${memory.pairs.filter(p=>p.items.some(s=>s.article===article.id)).map(p=>`<p class="research-link">قارن الشواهد · <a href="memory.html#${p.id}">${html(p.title)}</a></p>`).join("")}
        ${institutionLinks("articles",article.id)}
        <h2>ملفات متصلة</h2>${list(article.related.map(id => byArticle.get(id)), articlePath)}
      </article>
    </div>`);
}

for (const source of sources) {
  page(sourcePath(source.id), source.title, source.note, `
    <div class="breadcrumbs"><a href="sources.html">المصادر</a><span>${html(source.type)}</span></div>
    ${heading(source.title, source.by)}
    ${families.some(f=>(f.evidence.some(e=>e.source===source.id)||familyResearch[f.id]?.some(n=>n.refs.includes(source.id))))?`<details class="family-help"><summary>الأسماء المرتبطة بهذا الشاهد في فهرس العائلات</summary><p>${families.filter(f=>f.evidence.some(e=>e.source===source.id)||familyResearch[f.id]?.some(n=>n.refs.includes(source.id))).map(f=>familyLink(f.id)).join(" · ")}</p></details>`:""}
    <div class="reading">
      <dl class="source-facts">
        <div><dt>التاريخ</dt><dd>${html(source.year)}</dd></div>
        ${source.edition ? `<div><dt>النسخة</dt><dd>${html(source.edition)}</dd></div>` : ""}
        ${sourceRelations(source)}
        <div><dt>موضع الشاهد</dt><dd>${html(source.locator)}</dd></div>
        <div><dt>ما أمكن التحقق منه</dt><dd>${html(source.note)}</dd></div>
      </dl>
      <p><a class="primary-link" href="${html(source.url)}" rel="noreferrer">افتح المصدر لدى الجهة الناشرة</a></p>
      ${documents.some(doc => doc.source === source.id) ? `<p><a href="${documentPath(source.id)}">قراءة الشاهد ومقارناته في مكتبة الوثائق</a></p>` : ""}
      ${copyCitation(source)}
      <h2>مواضع الإحالة إلى المصدر</h2>
      <ul class="citations">${sourceUsage(source.id).map(({ article, section }) =>
        `<li id="use-${article.id}-${section.id}"><a href="${articlePath(article.id)}#section-${section.id}">${html(article.title)} · ${html(section.title)}</a>
          <div class="return-note">موضع الشاهد · ${html(source.locator)} <a href="${html(source.url)}" rel="noreferrer">افتح الأصل المنشور</a></div></li>`).join("")}
        ${questions.filter(question => question.refs.includes(source.id)).map(question =>
          `<li><a href="${questionPath(question.id)}">${html(question.title)}</a></li>`).join("")}
      </ul>
      ${entities.some(entity => entity.refs.includes(source.id)) ? `<h2>أعلام وعائلات في الفهرس</h2>${entityLinks(entities.filter(entity => entity.refs.includes(source.id)))}` : ""}
    </div>`, { library: true });
}

for (const question of questions) {
  page(questionPath(question.id), question.title, question.summary, `
    <div class="breadcrumbs"><a href="questions.html">قيد التحقيق</a><span>${html(question.status)}</span></div>
    ${heading(question.title, question.summary)}
    <article class="reading"><section><h2>ما الذي يحسم السؤال؟</h2><p>${html(question.next)}</p></section>
    <section><h2>إحالات للفحص</h2>${citations(question.refs)}</section></article>`);
}

const searchRecords = [
  { path:"families-review.html", title:"حصيلة توثيق عائلات حمص", text:familyReviewDescription,
    group:"العائلات", periods:[], places:["homs"], keywords:"دفعات التحقيق حجج المحاكم دفتر المشاع مراجعة الأنساب" },
  ...familyRecords,
  ...glossary.map(e => ({path:`glossary.html#${e.id}`,title:e.display,text:e.definition,group:"المعجم",periods:[],places:[],keywords:`${e.category}\n${e.keywords}\n${e.example}`})),
  ...articles.map(entry => ({ path: articlePath(entry.id), title: entry.title, text: entry.summary, group: "المقالات",
    periods: [entry.period], places: places.filter(place => place.articles.includes(entry.id)).map(place => place.id),
    keywords: [entry.topic, entry.scope, entry.focus, periodsById.get(entry.period).name, ...entry.sections.flatMap(s => [s.title,s.text])].join("\n") })),
  ...sources.map(entry => ({ path: sourcePath(entry.id), title: entry.title, text: entry.note, group: "المصادر",
    periods: [...new Set([...articles.filter(a => a.sections.some(s => s.refs.includes(entry.id))), ...events.filter(e => e.source === entry.id)].map(item => item.period))],
    places: places.filter(place => place.sources.includes(entry.id)).map(place => place.id),
    keywords: `${entry.by} ${entry.year} ${entry.edition || ""} ${entry.locator}` })),
  ...questions.map(entry => ({ path: questionPath(entry.id), title: entry.title, text: entry.summary, group: "قيد التحقيق",
    periods: [entry.period], places: places.filter(place => place.questions.includes(entry.id)).map(place => place.id),
    keywords: entry.next })),
  ...places.map(entry => ({ path: placePath(entry.id), title: entry.name, text: entry.description, group: "الأماكن",
    periods: [...new Set(articles.filter(article => entry.articles.includes(article.id)).map(article => article.period))], places: [entry.id],
    keywords: entry.aliases.join(" ") })),
  ...institutions.map(o=>({path:institutionPath(o.id),title:o.title,text:o.summary,group:"المؤسسات",
    periods:[...new Set(o.articles.map(id=>byArticle.get(id).period))],places:o.places,
    keywords:[o.type,...o.people.map(id=>entities.find(e=>e.id===id).name)].join(" ")})),
  ...entities.map(entry => ({ path: entityPath(entry.id), title: entry.name, text: entry.summary,
    group: entry.type === "شخص" ? "الأعلام" : "العائلات", periods: [entry.period], places: entry.places,
    keywords: [...entry.aliases,entry.relation,...(entry.roles||[]).map(t=>t.label+" "+t.detail)].join(" ") })),
  ...events.map(entry => ({ path: `explore.html#event-${entry.id}`, title: entry.title, text: entry.description,
    group: "الأحداث", periods: entry.periods || [entry.period], places: entry.places, keywords: `${entry.date} ${entry.topic} ${entry.where} ${sourcesById.get(entry.source).year} ${precisionNames[entry.precision]}` })),
  ...documents.map(entry => {
    const related = articles.filter(article => article.sections.some(section => section.refs.includes(entry.source)));
    const source = sourcesById.get(entry.source);
    return { path: documentPath(entry.source), title: documentTitle(source), text: entry.reading, group: "الوثائق",
      periods: [...new Set(related.map(article => article.period))],
      places: places.filter(place => place.sources.includes(entry.source) || place.articles.some(id => related.some(article => article.id === id))).map(place => place.id),
      keywords: `${entry.collection} ${source.year} ${source.locator}` };
  }),
  ...memory.visuals.map(entry => ({ path: `memory.html#${entry.id}`, title: entry.title, text: entry.note, group: "الصور والخرائط",
    periods: [entry.period ?? "recent"], places: [entry.place], keywords: `${entry.kind} ${entry.date}` })),
  ...memory.pairs.map(p=>({ path:"memory.html#"+p.id, title:p.title,text:p.conclusion,group:"المقارنات",
    periods:[...new Set(p.items.map(x=>byArticle.get(x.article).period))],
    places:places.filter(place=>p.items.some(x=>place.articles.includes(x.article))).map(x=>x.id),
    keywords:p.items.map(x=>x.detail).join(" ")})),
  ...memory.testimonies.map(entry => ({ path: `memory.html#${entry.id}`, title: entry.title, text: entry.summary, group: "الشهادات",
    periods: ["recent"], places: [entry.place], keywords: `${entry.published} ${entry.recalled}` })),
];
const relatedAxes = new Map();
for (const article of articles) {
  const targets = [articlePath(article.id), ...article.sections.flatMap(s => s.refs.flatMap(id => [sourcePath(id),documentPath(id)]))];
  if (article.question) targets.push(questionPath(article.question));
  for (const path of targets) {
    if (!relatedAxes.has(path)) relatedAxes.set(path, new Set());
    for (const a of [article.axis,...(article.also||[])]) relatedAxes.get(path).add(a);
  }
}
for (const record of searchRecords) {
  const linked = [...institutions.filter(o=>record.path===institutionPath(o.id)), ...places.filter(p => record.path === placePath(p.id)), ...entities.filter(e => record.path === entityPath(e.id))];
  const axes = new Set(relatedAxes.get(record.path));
  if(record.path.startsWith("family-"))axes.add("people");
  for (const id of linked.flatMap(x => x.articles)) axes.add(byArticle.get(id).axis);
  const event = events.find(e => record.path === `explore.html#event-${e.id}`);
  const memoryItem = [...memory.visuals, ...memory.testimonies].find(m => record.path === `memory.html#${m.id}`);
  if (event) axes.add(event.axis);
  const pair=memory.pairs.find(p=>record.path==="memory.html#"+p.id);
  if(pair) for(const item of pair.items) axes.add(byArticle.get(item.article).axis);
  const ref = memoryItem?.source;
  if (ref) for (const axis of relatedAxes.get(sourcePath(ref)) || []) axes.add(axis);
  record.axes = [...axes];
  const study = articles.find(article => record.path === articlePath(article.id));
  if (study) {
    record.batch = study.batch;
    record.grades = [...new Set(study.sections.map(section => section.grade))];
  } else if (record.path.startsWith("question-")) {
    record.grades = ["unresolved"];
  } else {
    record.grades = (familyResearch[record.path.replace(/\.html$/, "")] ?? []).map(note => note.assessment?.grade).filter(Boolean);
  }
}
files.set("search-index.json", JSON.stringify(searchRecords));
files.set("names.json", JSON.stringify(places.map(({id,name,aliases}) => ({id,name,aliases}))));
files.set("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...files.keys()].filter(path => path.endsWith(".html")).map(path =>
  `  <url><loc>${siteUrl}${path === "index.html" ? "" : path}</loc></url>`).join("\n")}
</urlset>`);
files.set("sitemap.txt", [...files.keys()].filter(path => path.endsWith(".html")).map(path => siteUrl + (path === "index.html" ? "" : path)).join("\n") + "\n");
files.set(".nojekyll", "");

const verify = process.argv.includes("--check");
for (const [path, content] of files) {
  if (path.endsWith(".html")) {
    for (const [, link] of content.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (link.startsWith("https://") || link === "data:,") continue;
      const url = new URL(link, siteUrl + path);
      assert.ok(url.href.startsWith(siteUrl), `Link outside archive from ${path}: ${link}`);
      const relativePath = url.pathname.slice(new URL(siteUrl).pathname.length) || "index.html";
      assert.ok(files.has(relativePath) || existsSync(resolve(root, relativePath)), `Broken link from ${path}: ${link}`);
      if (relativePath === "explore.html" && url.hash.startsWith("#place=")) {
        const place = new URLSearchParams(url.hash.slice(1)).get("place");
        assert.ok(places.some(item => item.id === place), `Unknown map place: ${link}`);
      } else if (relativePath === "articles.html" && new URLSearchParams(url.hash.slice(1)).get("kind") === "المعجم") {
        assert.ok(glossary.length, "The glossary search needs indexed entries");
      } else if (url.hash) {
        assert.ok(files.get(relativePath)?.includes(`id="${url.hash.slice(1)}"`), `Missing anchor from ${path}: ${link}`);
      }
    }
  }
  const target = resolve(root, path);
  if (verify) {
    assert.ok(existsSync(target), `Missing generated file: ${path}`);
    assert.equal(readFileSync(target, "utf8").replace(/\r\n/g, "\n"), content, `Stale generated file: ${path}`);
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}
console.log(`${verify ? "Verified" : "Generated"} ${files.size} files from ${articles.length} articles, ${sources.length} sources and ${questions.length} open questions`);
