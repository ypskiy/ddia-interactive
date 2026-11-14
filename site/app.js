(() => {
'use strict';
const D = window.DDIA || { chapters: [], concepts: {}, relations: [], figures: {}, book: {} };
const DEMOS = window.DEMOS || [];
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const app = $('#app');

// ---------- static book structure ----------
const TITLES = { ch1: '数据系统架构中的权衡', ch2: '定义非功能性需求', ch3: '数据模型与查询语言', ch4: '存储与检索', ch5: '编码与演化',
  ch6: '复制', ch7: '分片', ch8: '事务', ch9: '分布式系统的麻烦', ch10: '一致性与共识', ch11: '批处理', ch12: '流处理', ch13: '流式系统的哲学', ch14: '做正确的事情' };
const PARTS = [
  { id: 'part-i', num: 'I', title: '数据系统基础', chapters: ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'], color: 'var(--p1)' },
  { id: 'part-ii', num: 'II', title: '分布式数据', chapters: ['ch6', 'ch7', 'ch8', 'ch9', 'ch10'], color: 'var(--p2)' },
  { id: 'part-iii', num: 'III', title: '衍生数据', chapters: ['ch11', 'ch12', 'ch13', 'ch14'], color: 'var(--p3)' },
];
for (const p of PARTS) { const bp = (D.book.parts || []).find((x) => x.id === p.id); if (bp) Object.assign(p, { summary: bp.summary, notesHtml: bp.notesHtml, roles: bp.chapterRoles || {}, titleEn: bp.titleEn }); }
const ALL = Object.keys(TITLES);
const CH = Object.fromEntries(D.chapters.map((c) => [c.id, c]));
const partOf = (ch) => PARTS.find((p) => p.chapters.includes(ch));
const CH_COLORS = { ch1: '#3b6fd8', ch2: '#5a8ef0', ch3: '#2a4fa0', ch4: '#4f7ec9', ch5: '#7aa2e8',
  ch6: '#d8582a', ch7: '#e88a3c', ch8: '#b93a1f', ch9: '#e0663f', ch10: '#c9781a',
  ch11: '#21915a', ch12: '#3fb47a', ch13: '#177048', ch14: '#6cc49a' };
const chTitle = (ch) => CH[ch]?.title || TITLES[ch];
const chNum = (ch) => +ch.slice(2);
const secOf = (ch, sid) => CH[ch]?.sections.find((s) => s.id === sid);
const conceptName = (id) => D.concepts[id]?.name || id;
const IMP = { 3: '核心', 2: '重要', 1: '细节' };
const REL = { 'is-a': '是一种', 'part-of': '组成部分', uses: '依赖', implements: '实现', solves: '解决', causes: '导致', contrasts: '对比', enables: '使可能', related: '相关' };
const REL_COLOR = { 'is-a': '#888', 'part-of': '#888', uses: '#4a7bd8', implements: '#4a7bd8', solves: '#2aa36a', enables: '#2aa36a', causes: '#d0473a', contrasts: '#e08a1e', related: '#aaa' };

// ---------- progress store ----------
const KEY = 'ddia-progress-v1';
let P;
try { P = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { P = {}; }
P.read ??= {}; P.quiz ??= {}; P.cards ??= {}; P.wrong ??= {}; P.prefs ??= {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch {} };
const isRead = (ch, sid) => !!P.read[`${ch}/${sid}`];
const chProgress = (ch) => {
  const c = CH[ch];
  if (!c) return 0;
  const n = c.sections.length;
  return n ? c.sections.filter((s) => isRead(ch, s.id)).length / n : 0;
};
const quizScore = (ch) => {
  const c = CH[ch];
  const a = P.quiz[ch] || {};
  if (!c) return null;
  const done = Object.keys(a).length;
  const right = Object.entries(a).filter(([i, v]) => c.quiz[i]?.answer === v).length;
  return { done, right, total: c.quiz.length };
};

// ---------- theme toggle (two-state, per dark-mode-toggle guide) ----------
const meta = $('meta[name="color-scheme"]');
const sysDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
$('#theme').addEventListener('click', () => {
  const stored = localStorage.getItem('color-scheme');
  const rendered = stored || (sysDark() ? 'dark' : 'light');
  const target = rendered === 'dark' ? 'light' : 'dark';
  const sys = sysDark() ? 'dark' : 'light';
  try { target === sys ? localStorage.removeItem('color-scheme') : localStorage.setItem('color-scheme', target); } catch {}
  meta.content = target === sys ? 'light dark' : target;
});
addEventListener('storage', (e) => { if (e.key === 'color-scheme') meta.content = e.newValue ?? 'light dark'; });

// ---------- router ----------
function route() {
  hidePop();
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  const navKey = seg[0] && /^ch\d+$/.test(seg[0]) ? 'home' : (seg[0] === 'c' ? 'concepts' : seg[0] || 'home');
  $$('.topnav a').forEach((a) => a.classList.toggle('on', a.dataset.nav === navKey));
  window.__graphStop?.();
  if (!seg.length) return home();
  const [a, b, c] = seg;
  if (/^ch\d+$/.test(a)) return chapter(a, b, c);
  if (a === 'preface') return preface();
  if (a.startsWith('part-')) return partPage(a);
  if (a === 'graph') return graphPage(b);
  if (a === 'concepts') return conceptsPage();
  if (a === 'c') return conceptPage(b);
  if (a === 'compare') return comparePage();
  if (a === 'review') return reviewPage(b);
  if (a === 'lab') return labPage(b);
  home();
}
addEventListener('hashchange', route);
const setTitle = (t) => { document.title = t ? `${t} · DDIA 互动学习版` : 'DDIA 互动学习版'; };
const top0 = () => scrollTo({ top: 0 });

// ---------- home ----------
function home() {
  setTitle('');
  const b = D.book || {};
  const totalSecs = D.chapters.reduce((n, c) => n + c.sections.length, 0);
  const readSecs = D.chapters.reduce((n, c) => n + c.sections.filter((s) => isRead(c.id, s.id)).length, 0);
  const qDone = D.chapters.reduce((n, c) => n + Object.keys(P.quiz[c.id] || {}).length, 0);
  const qTotal = D.chapters.reduce((n, c) => n + c.quiz.length, 0);
  app.innerHTML = `<div class="wrap">
  <section class="hero">
    <h1>${esc(b.title || '数据密集型应用系统设计（第二版）')}</h1>
    <p class="en">${esc(b.titleEn || 'Designing Data-Intensive Applications, 2nd Edition')}${b.authors ? ' · ' + esc(b.authors) : ''}</p>
    <p class="intro">${esc(b.intro || '')}</p>
    <div class="progress-total">
      <span>已读 ${readSecs} / ${totalSecs} 节</span><div class="bar" style="width:160px"><i style="width:${totalSecs ? (readSecs / totalSecs) * 100 : 0}%"></i></div>
      <span>自测 ${qDone} / ${qTotal} 题</span>
      <a href="#/preface">序言与阅读建议 →</a>
    </div>
  </section>
  <div class="how">
    <div class="card"><h3>速览 · 30 秒</h3><p>一句话、核心问题、必记结论、常见误区。先建立地图。</p></div>
    <div class="card"><h3>要点 · 5 分钟</h3><p>每节一句话 + 几条要点，按重要度标色。决定哪里值得细读。</p></div>
    <div class="card"><h3>深读</h3><p>整章重写的精读笔记，保留原书插图。虚线下划线的词点开就是概念卡片。</p></div>
    <div class="card"><h3>图谱 · 自测 · 复习</h3><p>概念之间怎么连起来；做题和记忆卡片检验自己是否真懂。</p></div>
  </div>
  ${PARTS.map((p) => `<section class="part" style="--pc:${p.color}">
    <div class="part-head"><h2>第 ${p.num} 部分 · ${esc(p.title)}</h2>${p.notesHtml ? `<a href="#/${p.id}">导言</a>` : ''}</div>
    ${p.summary ? `<p class="part-sum">${esc(p.summary)}</p>` : ''}
    <div class="chapters">${p.chapters.map((ch) => chCard(ch, p)).join('')}</div>
  </section>`).join('')}
  </div>`;
  top0();
}
function chCard(ch, p) {
  const c = CH[ch];
  if (!c) return `<div class="card ch-card pending"><span class="num">第 ${chNum(ch)} 章</span><h3>${esc(TITLES[ch])}</h3><span class="tag">整理中…</span></div>`;
  const pr = chProgress(ch);
  const qs = quizScore(ch);
  return `<a class="card ch-card" href="#/${ch}"><span class="num">第 ${chNum(ch)} 章</span><h3>${esc(c.title)}</h3>
    <span class="tag">${esc(c.tagline)}</span>
    ${p.roles?.[ch] ? `<span class="small muted">${esc(p.roles[ch])}</span>` : ''}
    <span class="meta"><span>${c.sections.length} 节 · ${c.conceptIds.length} 概念</span><div class="bar"><i style="width:${pr * 100}%"></i></div><span>${Math.round(pr * 100)}%</span>${qs.done ? `<span>测 ${qs.right}/${qs.total}</span>` : ''}</span></a>`;
}

function preface() {
  const b = D.book || {};
  setTitle('序言');
  app.innerHTML = `<div class="wrap"><div class="prose">
    <h1>序言与阅读建议</h1>
    ${b.audience ? `<h2>适合谁读</h2><ul>${b.audience.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${b.scope ? `<h2>讲什么，不讲什么</h2><ul>${b.scope.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${b.howToRead ? `<h2>怎么读</h2><p>${esc(b.howToRead)}</p>` : ''}
    ${b.prefaceHtml ? `<h2>序言笔记</h2>${b.prefaceHtml}` : ''}
    ${(b.glossary || []).length ? `<h2>术语表</h2><p class="muted small">原书术语表的改写版。完整概念库见 <a href="#/concepts">概念</a> 页。</p>
      <dl>${b.glossary.map((g) => `<dt><b>${esc(g.term)}</b> <span class="muted small">${esc(g.en || '')}</span>${D.concepts[g.conceptId] ? ` <a class="chip" data-c="${esc(g.conceptId)}">卡片</a>` : ''}</dt><dd style="margin:2px 0 12px 0">${esc(g.def)} ${(g.refs || []).map((r) => `<a href="${esc(r.href)}">${esc(r.label)}</a>`).join('，')}</dd>`).join('')}</dl>` : ''}
  </div></div>`;
  top0();
}
function partPage(id) {
  const p = PARTS.find((x) => x.id === id);
  if (!p) return home();
  setTitle(`第 ${p.num} 部分`);
  app.innerHTML = `<div class="wrap" style="--pc:${p.color}"><div class="prose"><p class="muted">第 ${p.num} 部分</p><h1>${esc(p.title)}</h1>${p.notesHtml || ''}</div>
    <div class="chapters" style="margin-top:30px">${p.chapters.map((ch) => chCard(ch, p)).join('')}</div></div>`;
  top0();
}

// ---------- chapter ----------
const TABS = [['overview', '速览', '30 秒'], ['outline', '要点', '5 分钟'], ['read', '深读', ''], ['graph', '图谱', ''], ['quiz', '自测', ''], ['cards', '卡片', '']];
let chState = { ch: null, tab: null };
function chapter(ch, b, c, force = false) {
  const C = CH[ch];
  if (!C) { app.innerHTML = `<div class="wrap"><h1>第 ${chNum(ch)} 章 · ${esc(TITLES[ch] || '')}</h1><p class="muted">这一章还在整理中。</p></div>`; return; }
  let tab = b || P.prefs.lastTab || 'overview';
  let target = null;
  if (b && !TABS.some((t) => t[0] === b)) { tab = 'read'; target = b; }
  if (tab === 'read' && c) target = c;
  P.prefs.lastTab = tab === 'read' || tab === 'overview' || tab === 'outline' ? tab : P.prefs.lastTab; save();
  const p = partOf(ch);
  setTitle(`第 ${C.num} 章 ${C.title}`);
  const same = chState.ch === ch && $('.ch-layout');
  const keepRead = same && chState.tab === 'read' && tab === 'read' && !force;
  if (!same) {
    app.innerHTML = `<div class="ch-layout" style="--pc:${p.color}">
      <aside class="toc" id="toc"></aside>
      <article class="ch-main">
        <header class="ch-head"><div class="num">第 ${p.num} 部分 · 第 ${C.num} 章</div><h1>${esc(C.title)}</h1><p class="en">${esc(C.titleEn || '')}</p><p class="tagline">${esc(C.tagline)}</p></header>
        <nav class="tabs" id="tabs"></nav>
        <div id="pane"></div>
      </article></div>`;
    $('#toc').addEventListener('click', (e) => { if (e.target.closest('a')) $('#toc').classList.remove('open'); });
  }
  chState = { ch, tab };
  renderToc(C);
  $('#tabs').innerHTML = TABS.map(([k, n, s]) => `<a href="#/${ch}/${k}" class="${k === tab ? 'on' : ''}">${n}${s ? `<small>${s}</small>` : ''}</a>`).join('') +
    (tab === 'read' || tab === 'outline' ? `<span class="spacer"></span><label><input type="checkbox" id="coreOnly" ${P.prefs.coreOnly ? 'checked' : ''}> ${tab === 'read' ? '折叠细节小节' : '只看核心与重要'}</label>` : '') +
    `<button class="btn small toc-btn" id="tocBtn" type="button">目录</button>`;
  $('#coreOnly')?.addEventListener('change', (e) => { P.prefs.coreOnly = e.target.checked; save(); chapter(ch, tab === 'read' ? 'read' : tab, undefined, true); });
  $('#tocBtn')?.addEventListener('click', () => $('#toc')?.classList.toggle('open'));
  const pane = $('#pane');
  if (tab !== 'read') tocObserver?.disconnect();
  if (!keepRead) {
    pane.onclick = null;
    ({ overview: tabOverview, outline: tabOutline, read: tabRead, graph: tabGraph, quiz: tabQuiz, cards: tabCards }[tab] || tabOverview)(C, pane);
  }
  if (target) {
    requestAnimationFrame(() => {
      const el = document.getElementById(`s-${ch}-${target}`);
      if (el) { el.classList.remove('folded'); el.scrollIntoView(); }
    });
  } else if (!same || tab !== 'read') top0();
}
function renderToc(C) {
  const p = partOf(C.id);
  const idx = ALL.indexOf(C.id);
  const prev = ALL[idx - 1], next = ALL[idx + 1];
  $('#toc').innerHTML = `<a class="toc-ch" href="#/${C.id}/overview">第 ${C.num} 章 ${esc(C.title)}</a>
    <ol>${C.sections.map((s) => `<li class="l${s.level} imp${s.importance} ${isRead(C.id, s.id) ? 'done' : ''}"><a href="#/${C.id}/read/${s.id}" data-sid="${s.id}"><span class="dot"></span><span>${esc(s.title)}</span></a></li>`).join('')}</ol>
    <div class="toc-legend"><span><i style="background:var(--pitfall)"></i>核心</span><span><i style="background:var(--tradeoff)"></i>重要</span><span><i style="background:var(--line)"></i>细节</span></div>
    <div class="ch-nav">${prev ? `<a class="btn" href="#/${prev}">← 第 ${chNum(prev)} 章</a>` : ''}${next ? `<a class="btn" href="#/${next}">第 ${chNum(next)} 章 →</a>` : ''}</div>`;
}

function cmpTable(t, ch) {
  return `<div class="cmp"><h3>${esc(t.title)}</h3>${t.section && ch ? `<div class="small muted">出自 <a href="#/${ch}/read/${t.section}">${esc(secOf(ch, t.section)?.title || '')}</a></div>` : ''}
  <div class="table-wrap" style="overflow-x:auto;margin-top:6px"><table><thead><tr>${t.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
  <tbody>${t.rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  ${t.note ? `<p class="note">${esc(t.note)}</p>` : ''}</div>`;
}
function mythCards(list, ch) {
  return `<div class="myths">${list.map((m) => `<button class="myth" type="button"><div class="myth-inner">
    <div class="myth-face myth-front"><b>常见误解</b>${esc(m.myth)}<span class="hint">点击翻面</span></div>
    <div class="myth-face myth-back"><b>实际上</b>${esc(m.truth)}${m.section && ch ? `<br><a class="small" href="#/${ch}/read/${m.section}">回原文笔记 →</a>` : ''}</div>
  </div></button>`).join('')}</div>`;
}
function bindMyths(root) { $$('.myth', root).forEach((b) => b.addEventListener('click', (e) => { if (e.target.closest('a')) return; b.classList.toggle('flip'); })); }

function tabOverview(C, pane) {
  const demos = DEMOS.filter((d) => d.ch === C.id);
  pane.innerHTML = `
    <div class="summary-box">${esc(C.summary)}</div>
    <div class="ov-sec"><h2>这一章回答什么问题</h2><ul class="qs-list">${C.coreQuestions.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></div>
    <div class="ov-sec"><h2>必记结论</h2><ol class="takeaways">${C.takeaways.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></div>
    ${C.pitfalls.length ? `<div class="ov-sec"><h2>常见误区 <span class="pill">先猜再翻</span></h2>${mythCards(C.pitfalls, C.id)}</div>` : ''}
    ${C.comparisons.length ? `<div class="ov-sec"><h2>对比表</h2>${C.comparisons.map((t) => cmpTable(t, C.id)).join('')}</div>` : ''}
    ${demos.length ? `<div class="ov-sec"><h2>交互演示</h2><div class="lab-list">${demos.map(demoCard).join('')}</div></div>` : ''}
    ${C.systems.length ? `<div class="ov-sec"><h2>本章出现的真实系统</h2><div class="sys-list">${C.systems.map((s) => `<div class="sys"><b>${esc(s.name)}</b><span>${esc(s.role)}</span></div>`).join('')}</div></div>` : ''}
    <div class="ch-end"><span></span><a class="btn primary" href="#/${C.id}/outline">看要点 →</a></div>`;
  bindMyths(pane);
}

function tabOutline(C, pane) {
  const only = P.prefs.coreOnly;
  pane.innerHTML = `<p class="muted small">点标题进入对应的深读笔记。左侧色条：红 = 核心，黄 = 重要，灰 = 细节。</p>
  <div class="outline">${C.sections.filter((s) => !only || s.importance >= 2).map((s) => `
    <div class="ol-item l${s.level} imp${s.importance} ${isRead(C.id, s.id) ? 'done' : ''}">
      <h3><a href="#/${C.id}/read/${s.id}">${esc(s.title)}</a><span class="imp-tag i${s.importance}">${IMP[s.importance]}</span>${isRead(C.id, s.id) ? '<span class="pill">已读</span>' : ''}</h3>
      ${s.gist ? `<p class="gist">${esc(s.gist)}</p>` : ''}
      ${s.points.length ? `<ul>${s.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    </div>`).join('')}</div>
  <div class="ch-end"><a class="btn" href="#/${C.id}/overview">← 速览</a><a class="btn primary" href="#/${C.id}/read">开始深读 →</a></div>`;
}

let tocObserver;
function tabRead(C, pane) {
  const fold = P.prefs.coreOnly;
  const demosBySec = {};
  for (const d of DEMOS.filter((d) => d.ch === C.id)) (demosBySec[d.section] ??= []).push(d);
  pane.innerHTML = `<div class="prose">
    ${C.introHtml ? `<div class="ch-intro">${C.introHtml}</div>` : ''}
    ${C.sections.map((s) => {
      const H = 'h' + s.level;
      const read = isRead(C.id, s.id);
      return `<section class="sec ${fold && s.importance === 1 ? 'folded' : ''}" id="s-${C.id}-${s.id}" data-sid="${s.id}">
        <div class="sec-h"><${H}>${esc(s.title)}</${H}><span class="imp-tag i${s.importance}">${IMP[s.importance]}</span>
          <span class="tools"><a href="https://ddia.vonng.com/${C.id}/#${s.id}" target="_blank" rel="noopener" title="在 ddia.vonng.com 查看原译文">原文 ↗</a>
          <button class="readbtn ${read ? 'on' : ''}" data-read="${s.id}" type="button">${read ? '✓ 已读' : '标为已读'}</button></span></div>
        ${s.gist ? `<p class="sec-gist">${esc(s.gist)}${fold && s.importance === 1 ? ` <button class="unfold" type="button">展开 ▾</button>` : ''}</p>` : ''}
        <div class="sec-body">${s.html}
        ${(demosBySec[s.id] || []).map((d) => `<div class="demo-slot" data-demo="${d.id}"><button class="btn primary" type="button">▶ 交互演示：${esc(d.title)}</button></div>`).join('')}
        </div>
      </section>`;
    }).join('')}
  </div>
  <div class="ch-end"><a class="btn" href="#/${C.id}/outline">← 要点</a><span><a class="btn" href="#/${C.id}/quiz">做自测题</a> <a class="btn primary" href="#/${C.id}/cards">记忆卡片 →</a></span></div>`;
  pane.onclick = (e) => {
    const rb = e.target.closest('[data-read]');
    if (rb) {
      const k = `${C.id}/${rb.dataset.read}`;
      if (P.read[k]) delete P.read[k]; else P.read[k] = Date.now();
      save();
      rb.classList.toggle('on', !!P.read[k]);
      rb.textContent = P.read[k] ? '✓ 已读' : '标为已读';
      renderToc(C); markCur();
      return;
    }
    const uf = e.target.closest('.unfold');
    if (uf) { uf.closest('.sec').classList.remove('folded'); uf.remove(); return; }
    const ds = e.target.closest('.demo-slot > button');
    if (ds) { const slot = ds.parentElement; const d = DEMOS.find((x) => x.id === slot.dataset.demo); if (d) { slot.innerHTML = ''; mountDemo(d, slot); } }
  };
  tocObserver?.disconnect();
  let cur = null;
  const markCur = () => { $$('#toc a[data-sid]').forEach((a) => a.classList.toggle('cur', a.dataset.sid === cur)); };
  tocObserver = new IntersectionObserver((ents) => {
    for (const en of ents) if (en.isIntersecting) { cur = en.target.dataset.sid; }
    markCur();
  }, { rootMargin: '-80px 0px -70% 0px' });
  $$('.sec', pane).forEach((s) => tocObserver.observe(s));
}

function tabGraph(C, pane) {
  const ids = new Set(C.conceptIds);
  const links = D.relations.filter((r) => r.ch === C.id || (ids.has(r.from) && ids.has(r.to)));
  for (const r of links) { ids.add(r.from); ids.add(r.to); }
  pane.innerHTML = `<p class="muted small">本章概念及其关系。灰色小点是其他章节的概念。点节点看卡片，拖动可调整布局，滚轮缩放。</p>
    <div class="graph-box card" style="height:640px;padding:0"><svg></svg></div>${legendHtml()}`;
  drawGraph($('.graph-box', pane), [...ids].map((id) => D.concepts[id]).filter(Boolean), links, { home: C.id, onClick: (n, ev) => showPop(n.id, ev.target) });
}

function tabQuiz(C, pane) {
  const ans = (P.quiz[C.id] ??= {});
  const render = () => {
    const s = quizScore(C.id);
    pane.innerHTML = `<div class="score"><b>得分 ${s.right} / ${s.total}</b><span class="muted">已答 ${s.done} 题</span><button class="btn" id="qreset" type="button">重做</button></div>
    <div class="quiz">${C.quiz.map((q, i) => quizItem(q, i, ans[i], C.id)).join('')}</div>`;
    $('#qreset').onclick = () => { P.quiz[C.id] = {}; save(); tabQuiz(C, pane); };
    pane.onclick = (e) => {
      const b = e.target.closest('.opt');
      if (!b || b.disabled) return;
      const i = +b.dataset.q, v = +b.dataset.o;
      ans[i] = v;
      const k = `${C.id}#${i}`;
      if (C.quiz[i].answer !== v) P.wrong[k] = Date.now(); else delete P.wrong[k];
      save();
      const el = b.closest('.q');
      el.outerHTML = quizItem(C.quiz[i], i, v, C.id);
      const sc = quizScore(C.id);
      $('.score b', pane).textContent = `得分 ${sc.right} / ${sc.total}`;
      $('.score .muted', pane).textContent = `已答 ${sc.done} 题`;
    };
  };
  render();
}
function quizItem(q, i, chosen, ch, label) {
  const done = chosen !== undefined;
  return `<div class="q"><div class="qn">${label || `第 ${i + 1} 题`}${q.section && ch ? ` · <a href="#/${ch}/read/${q.section}">${esc(secOf(ch, q.section)?.title || '')}</a>` : ''}</div>
    <div class="qt">${esc(q.q)}</div>
    <div class="opts">${q.options.map((o, j) => `<button class="opt ${done && j === q.answer ? 'right' : ''} ${done && j === chosen && j !== q.answer ? 'wrong' : ''}" data-q="${i}" data-ch="${ch}" data-o="${j}" ${done ? 'disabled' : ''} type="button">${'ABCD'[j]}. ${esc(o)}</button>`).join('')}</div>
    ${done ? `<div class="explain">${chosen === q.answer ? '✓ 答对了。' : `✗ 正确答案是 ${'ABCD'[q.answer]}。`}${esc(q.explain)}</div>` : ''}</div>`;
}

function tabCards(C, pane) { cardDeck(pane, C.flashcards.map((f, i) => ({ ...f, key: `${C.id}#${i}`, ch: C.id }))); }
function cardDeck(pane, deck) {
  const lvl = (c) => P.cards[c.key] ?? 0;
  let queue = [...deck].sort((a, b) => lvl(a) - lvl(b) || Math.random() - 0.5);
  let i = 0;
  const render = () => {
    const counts = [0, 0, 0, 0];
    deck.forEach((c) => counts[Math.min(3, lvl(c))]++);
    if (!queue.length) { pane.innerHTML = '<p class="muted">没有卡片。</p>'; return; }
    const c = queue[i % queue.length];
    pane.innerHTML = `<div class="score"><span>共 ${deck.length} 张</span><span class="pill">没记住 ${counts[0]}</span><span class="pill">模糊 ${counts[1]}</span><span class="pill">基本记住 ${counts[2]}</span><span class="pill">熟练 ${counts[3]}</span>
      <button class="btn" id="fcshuffle" type="button">打乱</button></div>
      <div class="fc-stage">
        <button class="fc" type="button"><div class="fc-inner">
          <div class="fc-face"><small>${c.ch ? `第 ${chNum(c.ch)} 章 · ` : ''}${i % queue.length + 1} / ${queue.length}</small>${esc(c.front)}</div>
          <div class="fc-face fc-back"><div>${esc(c.back)}${c.section && c.ch ? `<div class="small" style="margin-top:10px"><a href="#/${c.ch}/read/${c.section}">回到笔记 →</a></div>` : ''}</div></div>
        </div></button>
        <div class="fc-ctl"><button class="btn" data-r="0" type="button">没记住</button><button class="btn" data-r="1" type="button">模糊</button><button class="btn primary" data-r="2" type="button">记住了</button></div>
        <p class="small muted">点卡片翻面。按空格翻面，1/2/3 打分。</p>
      </div>`;
    $('.fc', pane).onclick = (e) => { if (!e.target.closest('a')) $('.fc', pane).classList.toggle('flip'); };
    $('#fcshuffle').onclick = () => { queue.sort(() => Math.random() - 0.5); i = 0; render(); };
    $$('[data-r]', pane).forEach((b) => (b.onclick = () => rate(+b.dataset.r)));
  };
  const rate = (r) => {
    const c = queue[i % queue.length];
    P.cards[c.key] = r === 2 ? Math.min(3, lvl(c) + 1) : r === 1 ? 1 : 0;
    save();
    if (r < 2) queue.push(c);
    i++;
    render();
  };
  window.__cardKeys = (e) => {
    if (!pane.isConnected || !$('.fc', pane)) return;
    if (e.target.matches('input, textarea')) return;
    if (e.key === ' ') { e.preventDefault(); $('.fc', pane).classList.toggle('flip'); }
    if (['1', '2', '3'].includes(e.key)) rate(+e.key - 1);
  };
  render();
}
addEventListener('keydown', (e) => window.__cardKeys?.(e));

// ---------- graph ----------
function legendHtml() {
  return `<div class="legend">${Object.entries(REL).map(([k, v]) => `<span><i style="background:${REL_COLOR[k]};${k === 'contrasts' ? 'height:0;border-top:2px dashed ' + REL_COLOR[k] + ';background:none' : ''}"></i>${v}</span>`).join('')}</div>`;
}
function primaryCh(n) { return n.views?.[0]?.ch || (n.mentions?.[0]?.[0]) || null; }
function drawGraph(box, nodes, links, opts = {}) {
  const svg = d3.select(box).select('svg');
  svg.selectAll('*').remove();
  const W = box.clientWidth || 800, H = box.clientHeight || 600;
  const byId = new Map(nodes.map((n) => [n.id, { ...n }]));
  const L = links.filter((l) => byId.has(l.from) && byId.has(l.to)).map((l) => ({ ...l, source: l.from, target: l.to }));
  const N = [...byId.values()];
  const deg = {};
  L.forEach((l) => { deg[l.from] = (deg[l.from] || 0) + 1; deg[l.to] = (deg[l.to] || 0) + 1; });
  const r = (n) => 4 + (n.importance || 1) * 2 + Math.sqrt(deg[n.id] || 0) * 1.6;
  const color = (n) => { const ch = primaryCh(n); if (opts.home && ch !== opts.home && !n.views?.some((v) => v.ch === opts.home)) return '#bbb'; return CH_COLORS[ch] || '#999'; };
  const defs = svg.append('defs');
  for (const [k, c] of Object.entries(REL_COLOR)) defs.append('marker').attr('id', 'arr-' + k).attr('viewBox', '0 -4 8 8').attr('refX', 8).attr('markerWidth', 6).attr('markerHeight', 6).attr('orient', 'auto').append('path').attr('d', 'M0,-4L8,0L0,4').attr('fill', c);
  const g = svg.append('g');
  const zoom = d3.zoom().scaleExtent([0.15, 4]).on('zoom', (e) => { g.attr('transform', e.transform); g.classed('zoomed', e.transform.k > 1.3); labelVis(e.transform.k); });
  svg.call(zoom);
  const link = g.append('g').selectAll('line').data(L).join('line').attr('class', 'link')
    .attr('stroke', (d) => REL_COLOR[d.type] || '#aaa').attr('stroke-dasharray', (d) => (d.type === 'contrasts' ? '4 3' : null))
    .attr('marker-end', (d) => (d.type === 'related' || d.type === 'contrasts' ? null : `url(#arr-${d.type})`));
  link.append('title').text((d) => `${conceptName(d.from)} → ${conceptName(d.to)}：${d.label || REL[d.type]}`);
  const node = g.append('g').selectAll('g').data(N).join('g').attr('class', 'node');
  node.append('circle').attr('r', r).attr('fill', color);
  node.append('text').text((d) => d.name).attr('x', (d) => r(d) + 3).attr('y', 4);
  node.append('title').text((d) => `${d.name}${d.views?.[0] ? '：' + d.views[0].def : ''}`);
  const labelVis = (k) => node.select('text').attr('display', (d) => (k > 1.2 || (d.importance || 1) >= (opts.labelMin ?? 2) || deg[d.id] >= 5 ? null : 'none'));
  labelVis(1);
  const sim = d3.forceSimulation(N)
    .force('link', d3.forceLink(L).id((d) => d.id).distance((l) => (l.type === 'related' ? 90 : 60)).strength(0.5))
    .force('charge', d3.forceManyBody().strength((d) => -90 - (deg[d.id] || 0) * 12))
    .force('center', d3.forceCenter(W / 2, H / 2))
    .force('collide', d3.forceCollide().radius((d) => r(d) + 6))
    .force('x', d3.forceX(W / 2).strength(0.03)).force('y', d3.forceY(H / 2).strength(0.03));
  sim.on('tick', () => {
    link.each(function (d) {
      const dx = d.target.x - d.source.x, dy = d.target.y - d.source.y, len = Math.hypot(dx, dy) || 1, rr = r(d.target) + 2;
      d3.select(this).attr('x1', d.source.x).attr('y1', d.source.y).attr('x2', d.target.x - (dx / len) * rr).attr('y2', d.target.y - (dy / len) * rr);
    });
    node.attr('transform', (d) => `translate(${d.x},${d.y})`);
  });
  node.call(d3.drag().on('start', (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
    .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; }).on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));
  const nbr = new Map(N.map((n) => [n.id, new Set([n.id])]));
  L.forEach((l) => { nbr.get(l.source.id ?? l.source)?.add(l.target.id ?? l.target); nbr.get(l.target.id ?? l.target)?.add(l.source.id ?? l.source); });
  const focus = (id) => {
    if (!id) { node.classed('faded', false).classed('hl', false); link.classed('faded', false); return; }
    const s = nbr.get(id) || new Set();
    node.classed('faded', (d) => !s.has(d.id)).classed('hl', (d) => d.id === id);
    link.classed('faded', (d) => d.source.id !== id && d.target.id !== id);
    node.filter((d) => s.has(d.id)).select('text').attr('display', null);
  };
  node.on('mouseenter', (e, d) => focus(d.id)).on('mouseleave', () => focus(opts.sticky?.() || null));
  node.on('click', (e, d) => { e.stopPropagation(); opts.onClick?.(d, e); });
  svg.on('click', () => opts.onBg?.());
  const api = {
    focus,
    center(id) { const n = N.find((x) => x.id === id); if (!n) return; svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity.translate(W / 2 - n.x * 1.4, H / 2 - n.y * 1.4).scale(1.4)); },
    search(q) { if (!q) { node.classed('faded', false); return; } const m = (d) => (d.name + ' ' + (d.en || '') + ' ' + d.id + ' ' + (d.aliases || []).join(' ')).toLowerCase().includes(q.toLowerCase()); node.classed('faded', (d) => !m(d)); node.filter(m).select('text').attr('display', null); link.classed('faded', true); },
    stop() { sim.stop(); },
  };
  window.__graphStop = () => sim.stop();
  return api;
}

function graphPage(focusId) {
  setTitle('知识图谱');
  const st = P.prefs.graph ??= { chs: ALL.filter((c) => CH[c]), minImp: 2 };
  app.innerHTML = `<div class="graph-page">
    <div class="graph-box"><svg></svg>
      <div class="graph-ctl">
        <input type="search" id="gq" placeholder="在图中查找概念">
        <select id="gimp"><option value="1">显示全部概念</option><option value="2">只显示重要及以上</option><option value="3">只显示核心概念</option></select>
        <div class="chfilter">${ALL.map((c) => `<button type="button" data-ch="${c}" class="${st.chs.includes(c) ? 'on' : ''}" style="color:${CH_COLORS[c]}" ${CH[c] ? '' : 'disabled'} title="${esc(chTitle(c))}">${chNum(c)}</button>`).join('')}</div>
        <button class="btn small" id="gall" type="button">全选</button>
      </div>
    </div>
    <aside class="graph-side" id="gside"></aside></div>`;
  $('#gimp').value = st.minImp;
  let sel = focusId || null;
  let api;
  const side = $('#gside');
  const sideDefault = () => {
    const n = Object.values(D.concepts).filter((c) => !c.stub).length;
    side.innerHTML = `<h3>全书知识图谱</h3><p class="muted">${n} 个概念，${D.relations.length} 条关系。颜色代表概念主要所在的章节（蓝：第一部分，橙红：第二部分，绿：第三部分）。</p>
    <p class="small">悬停节点看邻居；点击看详情；上方按钮按章节筛选。</p>${legendHtml()}
    <h4 style="margin-top:20px">连接最多的概念</h4><div class="sys-list">${hubList().map((c) => `<a class="chip" data-g="${c.id}">${esc(c.name)}</a>`).join('')}</div>`;
  };
  const sideNode = (id) => {
    const c = D.concepts[id];
    if (!c) return sideDefault();
    side.innerHTML = conceptBrief(c, true) + `<div class="foot" style="margin-top:14px"><a class="btn" href="#/c/${id}">完整概念页</a> <button class="btn" type="button" id="gclear">取消选择</button></div>`;
    $('#gclear').onclick = () => { sel = null; api.focus(null); sideDefault(); };
  };
  const draw = () => {
    const chs = new Set(st.chs);
    const nodes = Object.values(D.concepts).filter((c) => !c.stub && c.importance >= st.minImp && c.views.some((v) => chs.has(v.ch)));
    const ids = new Set(nodes.map((n) => n.id));
    if (sel && D.concepts[sel] && !ids.has(sel)) { nodes.push(D.concepts[sel]); ids.add(sel); }
    api = drawGraph($('.graph-box'), nodes, D.relations.filter((r) => ids.has(r.from) && ids.has(r.to)), {
      labelMin: st.minImp >= 2 ? 3 : 2, sticky: () => sel,
      onClick: (n) => { sel = n.id; api.focus(n.id); sideNode(n.id); },
      onBg: () => { sel = null; api.focus(null); sideDefault(); },
    });
    if (sel) setTimeout(() => { api.focus(sel); api.center(sel); sideNode(sel); }, 900); else sideDefault();
  };
  draw();
  $('#gq').addEventListener('input', (e) => api.search(e.target.value.trim()));
  $('#gimp').addEventListener('change', (e) => { st.minImp = +e.target.value; save(); draw(); });
  $$('.chfilter button').forEach((b) => b.addEventListener('click', () => {
    const c = b.dataset.ch;
    st.chs = st.chs.includes(c) ? st.chs.filter((x) => x !== c) : [...st.chs, c];
    b.classList.toggle('on'); save(); draw();
  }));
  $('#gall').onclick = () => { st.chs = ALL.filter((c) => CH[c]); save(); graphPage(sel); };
  side.addEventListener('click', (e) => { const g = e.target.closest('[data-g]'); if (g) { sel = g.dataset.g; api.focus(sel); api.center(sel); sideNode(sel); } });
}
function hubList() {
  const deg = {};
  D.relations.forEach((r) => { deg[r.from] = (deg[r.from] || 0) + 1; deg[r.to] = (deg[r.to] || 0) + 1; });
  return Object.entries(deg).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([id]) => D.concepts[id]).filter((c) => c && !c.stub);
}
function relsOf(id) {
  const out = D.relations.filter((r) => r.from === id), inc = D.relations.filter((r) => r.to === id);
  return { out, inc };
}
function conceptBrief(c, withRels) {
  const v = c.views[0];
  const { out, inc } = relsOf(c.id);
  const chs = [...new Set([...c.views.map((x) => x.ch), ...(c.mentions || []).map((m) => m[0])])].sort((a, b) => chNum(a) - chNum(b));
  return `<h4>${esc(c.name)}</h4><div class="en">${esc(c.en || '')}${c.aliases?.length ? ' · ' + esc(c.aliases.join('、')) : ''}</div>
    ${v ? `<p class="def">${esc(v.def)}</p><p class="detail">${esc(v.detail)}</p>` : `<p class="muted">（这个概念在其他章节中被提到，但没有单独展开。）</p>`}
    ${v ? `<div class="row"><b>主要讲解</b><a class="chip" href="#/${v.ch}/read/${v.section}">第 ${chNum(v.ch)} 章 · ${esc(secOf(v.ch, v.section)?.title || '')}</a></div>` : ''}
    ${chs.length > 1 ? `<div class="row"><b>出现于</b>${chs.map((ch) => `<a class="chip" href="#/${ch}/read/${(c.mentions.find((m) => m[0] === ch) || [, c.views.find((x) => x.ch === ch)?.section])[1] || ''}">第 ${chNum(ch)} 章</a>`).join('')}</div>` : ''}
    ${v?.systems?.length ? `<div class="row"><b>例子</b>${v.systems.map((s) => `<span class="pill">${esc(s)}</span>`).join('')}</div>` : ''}
    ${withRels && (out.length || inc.length) ? `<div class="row"><b>关联</b>${[...out.map((r) => [r.to, r]), ...inc.map((r) => [r.from, r])].slice(0, 16).map(([id, r]) => `<a class="chip" data-c="${esc(id)}" data-g="${esc(id)}" title="${esc(r.label || REL[r.type])}">${esc(conceptName(id))}</a>`).join('')}</div>` : ''}`;
}

// ---------- concept popover ----------
const pop = $('#pop');
const hasPop = 'showPopover' in HTMLElement.prototype;
if (!hasPop) pop.hidden = true;
function showPop(id, anchor) {
  const c = D.concepts[id];
  if (!c) return;
  pop.innerHTML = `<button class="close" type="button" aria-label="关闭">×</button>${conceptBrief(c, true)}
    <div class="foot"><a class="btn" href="#/c/${esc(id)}">概念页</a><a class="btn" href="#/graph/${esc(id)}">在图谱中查看</a></div>`;
  if (hasPop) { try { pop.showPopover(); } catch {} } else { pop.hidden = false; }
  const r = anchor.getBoundingClientRect();
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = Math.min(Math.max(8, r.left), innerWidth - pw - 8);
  let y = r.bottom + 8;
  if (y + ph > innerHeight - 8) y = Math.max(8, r.top - ph - 8);
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
}
function hidePop() {
  if (hasPop) { try { pop.hidePopover(); } catch {} } else { pop.hidden = true; }
}
document.addEventListener('click', (e) => {
  const cl = e.target.closest('a.cl, .chip[data-c]');
  if (cl && !e.target.closest('#gside')) { e.preventDefault(); showPop(cl.dataset.c, cl); return; }
  if (e.target.closest('#pop .close')) return hidePop();
  if (!e.target.closest('#pop')) hidePop();
  const img = e.target.closest('.fig img');
  if (img) {
    const f = img.closest('.fig');
    $('#lb-img').src = img.src;
    $('#lb-cap').textContent = f.querySelector('figcaption')?.textContent || '';
    $('#lightbox').showModal();
  }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') hidePop(); });
const lb = $('#lightbox');
if (!('closedBy' in HTMLDialogElement.prototype)) {
  lb.addEventListener('click', (e) => {
    if (e.target !== lb) return;
    const r = lb.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) lb.close();
  });
}

// ---------- concepts ----------
function conceptsPage() {
  setTitle('概念');
  const st = P.prefs.cfilter ??= { q: '', ch: '', imp: 1 };
  app.innerHTML = `<div class="wrap"><h1>概念库</h1><p class="muted">全书各章提炼出的概念。同一个概念在多章出现时会合并，点进去能看到每章的讲法。</p>
    <div class="filters"><input type="search" id="cq" placeholder="筛选：中文、英文或缩写" value="${esc(st.q)}">
      <select id="cch"><option value="">全部章节</option>${ALL.filter((c) => CH[c]).map((c) => `<option value="${c}">第 ${chNum(c)} 章 ${esc(chTitle(c))}</option>`).join('')}</select>
      <select id="cimp"><option value="1">全部</option><option value="2">重要及以上</option><option value="3">只看核心</option></select>
      <span class="muted small" id="ccount"></span></div>
    <div class="clist" id="clist"></div></div>`;
  $('#cch').value = st.ch; $('#cimp').value = st.imp;
  const draw = () => {
    const q = st.q.toLowerCase();
    let list = Object.values(D.concepts).filter((c) => !c.stub && c.importance >= st.imp && (!st.ch || c.views.some((v) => v.ch === st.ch)));
    if (q) list = list.filter((c) => [c.name, c.en, c.id, ...(c.aliases || []), c.views[0]?.def].join(' ').toLowerCase().includes(q));
    list.sort((a, b) => b.importance - a.importance || chNum(primaryCh(a)) - chNum(primaryCh(b)) || a.name.localeCompare(b.name, 'zh'));
    $('#ccount').textContent = `${list.length} 个`;
    $('#clist').innerHTML = list.map((c) => `<a class="card citem" href="#/c/${c.id}"><h4>${esc(c.name)} <span class="en">${esc(c.en || '')}</span>${c.importance === 3 ? '<span class="imp-tag i3">核心</span>' : ''}</h4>
      <p>${esc(c.views[0]?.def || '')}</p><p class="small" style="color:${CH_COLORS[primaryCh(c)]}">${c.views.map((v) => `第 ${chNum(v.ch)} 章`).filter((x, i, a) => a.indexOf(x) === i).join(' · ')}</p></a>`).join('');
  };
  $('#cq').addEventListener('input', (e) => { st.q = e.target.value; save(); draw(); });
  $('#cch').addEventListener('change', (e) => { st.ch = e.target.value; save(); draw(); });
  $('#cimp').addEventListener('change', (e) => { st.imp = +e.target.value; save(); draw(); });
  draw(); top0();
}
function conceptPage(id) {
  const c = D.concepts[id];
  if (!c) return conceptsPage();
  setTitle(c.name);
  const { out, inc } = relsOf(id);
  const group = (list, dir) => {
    const by = {};
    list.forEach((r) => (by[r.type] ??= []).push(r));
    return Object.entries(by).map(([t, rs]) => `<div class="rel-group"><b>${dir === 'out' ? REL[t] : '被' + REL[t]}</b>${rs.map((r) => { const o = dir === 'out' ? r.to : r.from; return `<a class="chip" href="#/c/${o}" title="${esc(r.label || '')}">${esc(conceptName(o))}</a> <span class="small muted">${esc(r.label || '')}</span>`; }).join('；')}</div>`).join('');
  };
  app.innerHTML = `<div class="wrap cdetail"><p><a href="#/concepts">← 概念库</a></p>
    <h1 style="margin-bottom:0">${esc(c.name)}</h1><p class="muted">${esc(c.en || '')}${c.aliases?.length ? ' · 也叫 ' + esc(c.aliases.join('、')) : ''}</p>
    <div class="views">${c.views.map((v) => `<div class="card"><div class="small" style="color:${CH_COLORS[v.ch]}">第 ${chNum(v.ch)} 章 · <a href="#/${v.ch}/read/${v.section}">${esc(secOf(v.ch, v.section)?.title || '')}</a></div>
      <p style="font-weight:550;margin:6px 0">${esc(v.def)}</p><p class="muted" style="margin:0">${esc(v.detail)}</p>
      ${v.systems?.length ? `<p class="small" style="margin:8px 0 0">${v.systems.map((s) => `<span class="pill">${esc(s)}</span>`).join(' ')}</p>` : ''}</div>`).join('') || '<p class="muted">这个概念没有单独展开讲解。</p>'}</div>
    ${out.length || inc.length ? `<h2>关系</h2>${group(out, 'out')}${group(inc, 'in')}` : ''}
    ${c.mentions?.length ? `<h2>在哪些小节出现</h2><ul>${c.mentions.map(([ch, s]) => `<li><a href="#/${ch}/read/${s}">第 ${chNum(ch)} 章 · ${esc(secOf(ch, s)?.title || s)}</a></li>`).join('')}</ul>` : ''}
    <h2>邻近概念</h2><div class="graph-box card" style="height:460px;padding:0"><svg></svg></div>${legendHtml()}</div>`;
  const ids = new Set([id, ...out.map((r) => r.to), ...inc.map((r) => r.from)]);
  const rels = D.relations.filter((r) => ids.has(r.from) && ids.has(r.to));
  const api = drawGraph($('.graph-box'), [...ids].map((x) => D.concepts[x]).filter(Boolean), rels, { labelMin: 1, onClick: (n) => { location.hash = `#/c/${n.id}`; } });
  setTimeout(() => api.focus(id), 50);
  top0();
}

// ---------- compare ----------
function comparePage() {
  setTitle('对比表');
  const all = D.chapters.flatMap((c) => c.comparisons.map((t) => ({ ...t, ch: c.id })));
  const extra = D.extras?.comparisons || [];
  app.innerHTML = `<div class="wrap"><h1>对比表</h1><p class="muted">全书所有"该选哪个"的问题，集中在这里。共 ${all.length + extra.length} 张。</p>
    <div class="filters"><input type="search" id="tq" placeholder="筛选表格"><select id="tch"><option value="">全部章节</option>${ALL.filter((c) => CH[c]).map((c) => `<option value="${c}">第 ${chNum(c)} 章 ${esc(chTitle(c))}</option>`).join('')}</select></div>
    <div id="tlist"></div></div>`;
  const draw = () => {
    const q = $('#tq').value.trim().toLowerCase(), ch = $('#tch').value;
    const list = [...(ch ? [] : extra.map((t) => ({ ...t, ch: null }))), ...all.filter((t) => !ch || t.ch === ch)].filter((t) => !q || JSON.stringify(t).toLowerCase().includes(q));
    let last = undefined;
    $('#tlist').innerHTML = list.map((t) => { const head = t.ch !== last ? `<h2 style="margin-top:36px">${t.ch ? `第 ${chNum(t.ch)} 章 · ${esc(chTitle(t.ch))}` : '跨章综合'}</h2>` : ''; last = t.ch; return head + cmpTable(t, t.ch); }).join('');
  };
  $('#tq').addEventListener('input', draw); $('#tch').addEventListener('change', draw);
  draw(); top0();
}

// ---------- review ----------
function reviewPage(sub = 'quiz') {
  setTitle('复习');
  const tabs = [['quiz', '混合测验'], ['wrong', '错题本'], ['cards', '记忆卡片'], ['myths', '误区挑战']];
  const st = P.prefs.review ??= { chs: ALL.filter((c) => CH[c]) };
  st.chs = st.chs.filter((c) => CH[c]);
  if (!st.chs.length) st.chs = ALL.filter((c) => CH[c]);
  const nWrong = Object.keys(P.wrong).length;
  app.innerHTML = `<div class="wrap"><h1>复习</h1>
    <div class="subtabs">${tabs.map(([k, n]) => `<a class="btn ${k === sub ? 'on' : ''}" href="#/review/${k}">${n}${k === 'wrong' && nWrong ? ` (${nWrong})` : ''}</a>`).join('')}</div>
    ${sub !== 'wrong' ? `<div class="filters"><span class="small muted">范围：</span><div class="chfilter">${ALL.map((c) => `<button type="button" data-ch="${c}" class="${st.chs.includes(c) ? 'on' : ''}" style="color:${CH_COLORS[c]}" ${CH[c] ? '' : 'disabled'} title="${esc(chTitle(c))}">${chNum(c)}</button>`).join('')}</div></div>` : ''}
    <div id="rv"></div></div>`;
  $$('.chfilter button').forEach((b) => b.addEventListener('click', () => {
    const c = b.dataset.ch;
    st.chs = st.chs.includes(c) ? st.chs.filter((x) => x !== c) : [...st.chs, c];
    save(); reviewPage(sub);
  }));
  const rv = $('#rv');
  const pool = st.chs.flatMap((ch) => CH[ch].quiz.map((q, i) => ({ q, i, ch })));
  if (sub === 'quiz' || sub === 'wrong') {
    let items = sub === 'wrong' ? Object.keys(P.wrong).map((k) => { const [ch, i] = k.split('#'); return CH[ch]?.quiz[+i] ? { q: CH[ch].quiz[+i], i: +i, ch } : null; }).filter(Boolean)
      : pool.sort(() => Math.random() - 0.5).slice(0, 10);
    const chosen = {};
    const draw = () => {
      const done = Object.keys(chosen).length, right = items.filter((it, k) => chosen[k] === it.q.answer).length;
      rv.innerHTML = items.length ? `<div class="score"><b>${right} / ${items.length}</b><span class="muted">${sub === 'wrong' ? '答对的题会自动移出错题本' : '从所选章节随机抽 10 题'}</span>${sub === 'quiz' ? '<button class="btn" id="again" type="button">换一批</button>' : ''}</div>
        <div class="quiz">${items.map((it, k) => quizItem(it.q, k, chosen[k], it.ch, `第 ${chNum(it.ch)} 章 · 第 ${it.i + 1} 题`)).join('')}</div>` : `<p class="muted">${sub === 'wrong' ? '错题本是空的。' : '所选章节没有题目。'}</p>`;
      $('#again') && ($('#again').onclick = () => reviewPage('quiz'));
    };
    rv.onclick = (e) => {
      const b = e.target.closest('.opt');
      if (!b || b.disabled) return;
      const k = +b.dataset.q, v = +b.dataset.o, it = items[k];
      chosen[k] = v;
      const key = `${it.ch}#${it.i}`;
      if (it.q.answer === v) delete P.wrong[key]; else P.wrong[key] = Date.now();
      (P.quiz[it.ch] ??= {})[it.i] = v;
      save(); draw();
    };
    draw();
  } else if (sub === 'cards') {
    cardDeck(rv, st.chs.flatMap((ch) => CH[ch].flashcards.map((f, i) => ({ ...f, key: `${ch}#${i}`, ch }))));
  } else if (sub === 'myths') {
    rv.innerHTML = st.chs.map((ch) => CH[ch].pitfalls.length ? `<h2>第 ${chNum(ch)} 章 · ${esc(chTitle(ch))}</h2>${mythCards(CH[ch].pitfalls, ch)}` : '').join('');
    bindMyths(rv);
  }
  top0();
}

// ---------- lab ----------
function demoCard(d) { return `<a class="card citem" href="#/lab/${d.id}"><h4>${esc(d.title)}</h4><p>${esc(d.desc || '')}</p><p class="small" style="color:${CH_COLORS[d.ch]}">第 ${chNum(d.ch)} 章${d.section ? ' · ' + esc(secOf(d.ch, d.section)?.title || '') : ''}</p></a>`; }
function mountDemo(d, el) {
  const box = document.createElement('div');
  box.className = 'demo';
  box.innerHTML = `<h3>${esc(d.title)}</h3><p class="muted small">${esc(d.desc || '')}</p><div class="demo-body"></div>`;
  el.appendChild(box);
  try { d.mount($('.demo-body', box), { esc, showPop }); } catch (err) { box.insertAdjacentHTML('beforeend', `<p class="muted">演示加载失败：${esc(err.message)}</p>`); }
}
function labPage(id) {
  setTitle('交互演示');
  if (id) {
    const d = DEMOS.find((x) => x.id === id);
    if (!d) return labPage();
    app.innerHTML = `<div class="wrap"><p><a href="#/lab">← 全部演示</a> · <a href="#/${d.ch}/read/${d.section || ''}">回到第 ${chNum(d.ch)} 章笔记</a></p><div id="dm"></div></div>`;
    mountDemo(d, $('#dm'));
  } else {
    app.innerHTML = `<div class="wrap"><h1>交互演示</h1><p class="muted">书里最难凭想象理解的几个机制，动手操作一遍。</p>
      ${DEMOS.length ? `<div class="lab-list">${DEMOS.map(demoCard).join('')}</div>` : '<p class="muted">演示整理中。</p>'}</div>`;
  }
  top0();
}

// ---------- search ----------
let IDX = null;
function buildIndex() {
  IDX = [];
  for (const c of Object.values(D.concepts)) if (!c.stub) IDX.push({ kind: '概念', title: c.name, sub: c.en, body: (c.aliases || []).join(' ') + ' ' + (c.views[0]?.def || ''), href: `#/c/${c.id}`, boost: 3 + c.importance });
  for (const ch of D.chapters) {
    IDX.push({ kind: `第 ${ch.num} 章`, title: ch.title, sub: ch.titleEn, body: ch.tagline, href: `#/${ch.id}`, boost: 6 });
    for (const s of ch.sections) IDX.push({ kind: `第 ${ch.num} 章`, title: s.title, sub: s.gist, body: s.points.join(' ') + ' ' + s.text, href: `#/${ch.id}/read/${s.id}`, boost: s.importance });
  }
  for (const d of DEMOS) IDX.push({ kind: '演示', title: d.title, sub: d.desc, body: '', href: `#/lab/${d.id}`, boost: 2 });
}
const qIn = $('#q'), qRes = $('#qres');
let qSel = 0, qHits = [];
function doSearch() {
  const q = qIn.value.trim().toLowerCase();
  if (!q) { qRes.hidden = true; return; }
  IDX ??= (buildIndex(), IDX);
  qHits = IDX.map((it) => {
    const t = it.title.toLowerCase(), s = (it.sub || '').toLowerCase(), b = it.body.toLowerCase();
    let sc = 0;
    if (t === q || s === q) sc = 100; else if (t.startsWith(q)) sc = 60; else if (t.includes(q)) sc = 40; else if (s.includes(q)) sc = 20; else if (b.includes(q)) sc = 8; else return null;
    return { it, sc: sc + it.boost };
  }).filter(Boolean).sort((a, b) => b.sc - a.sc).slice(0, 18).map((x) => x.it);
  qSel = 0;
  const hl = (s) => { const i = s.toLowerCase().indexOf(q); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)); };
  const snip = (it) => { if ((it.sub || '').toLowerCase().includes(q) || it.title.toLowerCase().includes(q)) return it.sub || ''; const i = it.body.toLowerCase().indexOf(q); return i < 0 ? it.sub || '' : '…' + it.body.slice(Math.max(0, i - 20), i + 50); };
  qRes.innerHTML = qHits.length ? qHits.map((it, i) => `<a href="${it.href}" class="${i === 0 ? 'sel' : ''}"><span class="qk">${esc(it.kind)}</span>${hl(it.title)}<span class="qs">${hl(snip(it))}</span></a>`).join('') : '<div class="muted small" style="padding:10px">没有找到</div>';
  qRes.hidden = false;
}
qIn.addEventListener('input', doSearch);
qIn.addEventListener('focus', doSearch);
qIn.addEventListener('keydown', (e) => {
  const as = $$('a', qRes);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); qSel = (qSel + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((a, i) => a.classList.toggle('sel', i === qSel)); as[qSel]?.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter' && as[qSel]) { location.hash = as[qSel].getAttribute('href'); qRes.hidden = true; qIn.blur(); }
  if (e.key === 'Escape') { qRes.hidden = true; qIn.blur(); }
});
qRes.addEventListener('click', () => { qRes.hidden = true; });
document.addEventListener('click', (e) => { if (!e.target.closest('.search')) qRes.hidden = true; });
addEventListener('keydown', (e) => { if (e.key === '/' && !e.target.matches('input, textarea, select')) { e.preventDefault(); qIn.focus(); } });

// ---------- PWA install & offline Service Worker ----------
(() => {
  const installBtn = $('#install-app');
  const installStatus = $('#install-status');
  const hasWebInstall = typeof Navigator !== 'undefined' && typeof Navigator.prototype.install === 'function';
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let deferredInstallPrompt;

  const setStatus = (msg) => { if (installStatus) installStatus.textContent = msg; };
  const syncInstallButton = () => {
    if (!installBtn) return;
    if (isStandalone()) { installBtn.hidden = true; return; }
    installBtn.hidden = !(hasWebInstall || deferredInstallPrompt);
  };

  if (installBtn) {
    syncInstallButton();
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      syncInstallButton();
    });
    addEventListener('appinstalled', () => {
      deferredInstallPrompt = undefined;
      installBtn.hidden = true;
      setStatus('已安装到设备，可从桌面或主屏幕直接打开。');
    });
    installBtn.addEventListener('click', async () => {
      if (installBtn.getAttribute('aria-disabled') === 'true') return;
      installBtn.setAttribute('aria-disabled', 'true');
      installBtn.textContent = '准备安装…';
      try {
        if (typeof navigator.install === 'function') {
          await navigator.install();
          installBtn.hidden = true;
        } else if (deferredInstallPrompt) {
          const promptEvent = deferredInstallPrompt;
          deferredInstallPrompt = undefined;
          await promptEvent.prompt();
          const { outcome } = await promptEvent.userChoice;
          if (outcome === 'accepted') setStatus('正在添加到主屏幕或桌面。');
          else setStatus('已取消安装。');
        }
      } catch (err) {
        if (err && err.name === 'AbortError') setStatus('安装已取消，随时可重新点击安装。');
        else setStatus('当前浏览器暂不支持一键安装，可通过浏览器菜单添加到主屏幕。');
      } finally {
        installBtn.removeAttribute('aria-disabled');
        installBtn.textContent = '安装应用';
        syncInstallButton();
      }
    });
  }

  if ('serviceWorker' in navigator) {
    addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    });
  }
})();

route();
})();
