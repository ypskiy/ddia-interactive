// 构建脚本：把 content/*.md + content/*.json 组装成 site/data.js
// 用法：node tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { marked } = require(path.join(ROOT, 'site/vendor/marked.min.js'));
marked.setOptions({ gfm: true, breaks: false });

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const registry = JSON.parse(read('tools/concept_registry.json')).concepts;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- figures metadata (pre-extracted JSON or original source fallback) ----------
const figures = {};
if (exists('content/figures.json')) {
  Object.assign(figures, JSON.parse(read('content/figures.json')));
} else {
  for (let n = 1; n <= 14; n++) {
    const src = read(`source/ch${n}.md`);
    const re = /\{\{<\s*fig\s+([\s\S]*?)\/?\s*>\}\}/g;
    let m;
    while ((m = re.exec(src))) {
      const a = {};
      for (const [, k, v] of m[1].matchAll(/(\w+)="([^"]*)"/g)) a[k] = v;
      if (a.num) figures[a.num] = { num: a.num, src: 'fig/' + path.basename(a.src), caption: a.caption || '', ch: `ch${n}`, anchor: a.id, w: +a.width || 0, h: +a.height || 0 };
    }
  }
}

// ---------- markdown rendering ----------
const CALLOUT = { KEY: '核心洞见', TRADEOFF: '权衡', PITFALL: '误区', EXAMPLE: '例子', NOTE: '补充' };
let currentChapter = '';
const conceptNameHint = {}; // filled while loading JSON

function preprocess(md) {
  // protect code blocks
  const codes = [];
  md = md.replace(/```[\s\S]*?```/g, (c) => { codes.push(c); return `\u0000CODE${codes.length - 1}\u0000`; });
  md = md.replace(/^\{\{fig\s+(\d+-\d+)\s*(?:\|\s*(.*?))?\s*\}\}\s*$/gm, (_, num, hint) => {
    const f = figures[num];
    if (!f) return '';
    return `<figure class="fig" data-fig="${num}"><img loading="lazy" src="${f.src}" alt="图 ${num}"><figcaption><b>图 ${num}</b> ${esc(f.caption)}${hint ? `<span class="fig-hint">${esc(hint)}</span>` : ''}</figcaption></figure>`;
  });
  md = md.replace(/\[\[([^\]|\\]+?)(?:\\?\|([^\]]+))?\]\]/g, (_, id, text) => {
    id = id.trim();
    const label = text || conceptNameHint[id] || registry[id] || id;
    return `<a class="cl" data-c="${esc(id)}">${label}</a>`;
  });
  md = md.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codes[+i]);
  return md;
}

function render(md) {
  let html = marked.parse(preprocess(md));
  html = html.replace(/<blockquote>\s*<p>\[!(KEY|TRADEOFF|PITFALL|EXAMPLE|NOTE)\]\s*(?:<br>)?\s*/g, (_, t) =>
    `<blockquote class="callout callout-${t.toLowerCase()}"><div class="callout-tag">${CALLOUT[t]}</div><p>`);
  html = html.replace(/<p>\s*<\/p>/g, '');
  html = html.replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>');
  return html;
}

function plain(md) {
  return md.replace(/```[\s\S]*?```/g, ' ').replace(/\{\{fig[^}]*\}\}/g, ' ')
    .replace(/\[\[([^\]|\\]+?)(?:\\?\|([^\]]+))?\]\]/g, (_, id, t) => t || conceptNameHint[id.trim()] || registry[id.trim()] || id)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`>#|]/g, '').replace(/\[!\w+\]/g, '').replace(/\s+/g, ' ').trim();
}

const HEAD = /^(#{2,4})\s+(.*?)\s*\{#([^}]+)\}\s*$/;
function splitSections(md) {
  const lines = md.split('\n');
  const out = [];
  let intro = [];
  let cur = null;
  let inCode = false;
  for (const line of lines) {
    if (line.startsWith('```')) inCode = !inCode;
    const m = !inCode && line.match(HEAD);
    if (m) {
      cur = { level: m[1].length, title: m[2].trim(), id: m[3], md: [] };
      out.push(cur);
    } else if (cur) cur.md.push(line);
    else intro.push(line);
  }
  return { intro: intro.join('\n').trim(), sections: out.map((s) => ({ ...s, md: s.md.join('\n').trim() })) };
}

// ---------- assemble ----------
const chapters = [];
const concepts = {};
const relations = [];
const warnings = [];

for (let n = 1; n <= 14; n++) {
  const ch = `ch${n}`;
  if (!exists(`content/${ch}.json`) || !exists(`content/${ch}.md`)) { warnings.push(`${ch}: 尚未完成`); continue; }
  let data;
  try { data = JSON.parse(read(`content/${ch}.json`)); } catch (e) { warnings.push(`${ch}: JSON 错误 ${e.message}`); continue; }
  currentChapter = ch;
  for (const c of data.concepts) conceptNameHint[c.id] = conceptNameHint[c.id] || c.name;
  const { intro, sections } = splitSections(read(`content/${ch}.md`));
  const meta = Object.fromEntries((data.sections || []).map((s) => [s.id, s]));
  const secs = sections.map((s) => {
    const m = meta[s.id] || {};
    const figs = [...s.md.matchAll(/\{\{fig\s+(\d+-\d+)/g)].map((x) => x[1]);
    const links = [...new Set([...s.md.matchAll(/\[\[([^\]|\\]+?)(?:\\?\|[^\]]+)?\]\]/g)].map((x) => x[1].trim()))];
    return {
      id: s.id, level: s.level, title: s.title.replace(/[*`]/g, ''),
      gist: m.gist || '', points: m.points || [], importance: m.importance || 2,
      html: render(s.md), text: plain(s.md), figs, concepts: links,
      chars: (s.md.match(/[\u4e00-\u9fff]/g) || []).length,
    };
  });
  for (const c of data.concepts) {
    const entry = { ch, section: c.section, def: c.def, detail: c.detail, importance: c.importance || 2, systems: c.systems || [] };
    if (!concepts[c.id]) concepts[c.id] = { id: c.id, name: c.name, en: c.en || '', aliases: c.aliases || [], views: [] };
    const k = concepts[c.id];
    k.views.push(entry);
    for (const a of c.aliases || []) if (!k.aliases.includes(a)) k.aliases.push(a);
    if (!k.en && c.en) k.en = c.en;
  }
  for (const r of data.relations) relations.push({ ...r, ch });
  const { sections: _s, concepts: _c, relations: _r, ...rest } = data;
  chapters.push({ ...rest, introHtml: intro ? render(intro) : '', introText: plain(intro), sections: secs, conceptIds: data.concepts.map((c) => c.id) });
}

// stubs for referenced registry concepts
const referenced = new Set();
for (const r of relations) { referenced.add(r.from); referenced.add(r.to); }
for (const ch of chapters) for (const s of ch.sections) for (const c of s.concepts) referenced.add(c);
for (const id of referenced) {
  if (!concepts[id]) concepts[id] = { id, name: registry[id] || id, en: '', aliases: [], views: [], stub: true };
}
// primary view & mentions
for (const k of Object.values(concepts)) {
  k.views.sort((a, b) => b.importance - a.importance || +a.ch.slice(2) - +b.ch.slice(2));
  k.importance = k.views[0]?.importance || 1;
  k.mentions = [];
}
for (const ch of chapters) for (const s of ch.sections) for (const c of s.concepts) if (concepts[c]) concepts[c].mentions.push([ch.id, s.id]);

// dedupe relations
const seen = new Set();
const rels = [];
for (const r of relations) {
  const key = `${r.from}|${r.to}|${r.type}`;
  if (seen.has(key) || r.from === r.to) continue;
  seen.add(key);
  rels.push(r);
}

let book = {};
if (exists('content/book.json')) {
  try {
    book = JSON.parse(read('content/book.json'));
    if (book.prefaceNotes) book.prefaceHtml = render(book.prefaceNotes);
    for (const p of book.parts || []) if (p.notes) p.notesHtml = render(p.notes);
  } catch (e) { warnings.push('book.json 错误 ' + e.message); }
}
let extras = {};
if (exists('content/extras.json')) extras = JSON.parse(read('content/extras.json'));

const DDIA = { builtAt: new Date().toISOString(), book, chapters, concepts, relations: rels, figures, extras };
fs.writeFileSync(path.join(ROOT, 'site/data.js'), 'window.DDIA = ' + JSON.stringify(DDIA) + ';\n');
const size = fs.statSync(path.join(ROOT, 'site/data.js')).size;
console.log(`chapters ${chapters.length}, concepts ${Object.keys(concepts).length} (stubs ${Object.values(concepts).filter((c) => c.stub).length}), relations ${rels.length}, data.js ${(size / 1024).toFixed(0)} KB`);
for (const w of warnings) console.log('WARN', w);
