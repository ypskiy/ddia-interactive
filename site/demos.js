(() => {
'use strict';

if (!document.getElementById('demo-styles')) {
  const st = document.createElement('style');
  st.id = 'demo-styles';
  st.textContent = `
  .dm-grid { display: grid; gap: 12px; }
  .dm-2col { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
  .dm-box { border: 1px solid var(--line); border-radius: 8px; padding: 12px; background: var(--bg); }
  .dm-box h4 { margin: 0 0 8px; font-size: 14px; color: var(--fg2); display: flex; justify-content: space-between; align-items: center; }
  .dm-bars { display: grid; gap: 8px; }
  .dm-barrow { display: grid; grid-template-columns: 90px 1fr 56px; gap: 8px; align-items: center; font-size: 13px; }
  .dm-track { height: 14px; background: var(--bg3); border-radius: 99px; overflow: hidden; }
  .dm-fill { height: 100%; background: var(--accent); border-radius: 99px; transition: width .2s; }
  .dm-fill.warn { background: var(--tradeoff); }
  .dm-fill.bad { background: var(--bad); }
  .dm-fill.ok { background: var(--ok); }
  .dm-nodes { display: flex; flex-wrap: wrap; gap: 8px; }
  .dm-node { border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; background: var(--bg); min-width: 112px; font-size: 13px; transition: .15s; }
  .dm-node.down { opacity: .45; border-style: dashed; background: var(--bg3); }
  .dm-node.w { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
  .dm-node.r { border-color: var(--ok); box-shadow: inset 0 0 0 1px var(--ok); }
  .dm-node.both { border-color: var(--tradeoff); box-shadow: inset 0 0 0 2px var(--tradeoff); }
  .dm-kv { font-family: var(--mono); font-size: 12.5px; display: flex; justify-content: space-between; gap: 8px; padding: 2px 6px; border-radius: 4px; background: var(--bg3); margin: 3px 0; }
  .dm-kv.tomb { text-decoration: line-through; color: var(--bad); }
  .dm-kv.hit { background: color-mix(in srgb, var(--ok) 20%, var(--bg)); outline: 1px solid var(--ok); }
  .dm-hex { display: flex; flex-wrap: wrap; gap: 4px; font-family: var(--mono); font-size: 12px; }
  .dm-tok { padding: 2px 6px; border-radius: 4px; border: 1px solid var(--line); background: var(--bg); }
  .dm-tok.tag { border-color: var(--accent); color: var(--accent); }
  .dm-tok.val { border-color: var(--ok); }
  .dm-badge { display: inline-block; font-size: 12px; padding: 2px 8px; border-radius: 99px; font-weight: 600; }
  .dm-badge.ok { background: color-mix(in srgb, var(--ok) 15%, transparent); color: var(--ok); }
  .dm-badge.bad { background: color-mix(in srgb, var(--bad) 15%, transparent); color: var(--bad); }
  .dm-badge.warn { background: color-mix(in srgb, var(--tradeoff) 15%, transparent); color: var(--tradeoff); }
  .dm-timeline { display: grid; gap: 6px; }
  .dm-step { display: grid; grid-template-columns: 44px 1fr 1fr; gap: 8px; font-size: 13px; align-items: stretch; }
  .dm-step > div { padding: 6px 8px; border-radius: 6px; border: 1px solid var(--line); background: var(--bg); }
  .dm-step.cur > div:not(:first-child) { border-color: var(--accent); background: var(--accent-bg); }
  .dm-step.done > div:not(:first-child) { opacity: .85; }
  .dm-dots { display: flex; flex-wrap: wrap; gap: 3px; }
  .dm-dot { width: 16px; height: 16px; border-radius: 3px; font-size: 10px; display: grid; place-items: center; background: var(--bg3); color: var(--fg2); font-family: var(--mono); }
  .dm-dot.moved { background: var(--bad); color: #fff; font-weight: 700; }
  .dm-chart { display: flex; align-items: flex-end; gap: 10px; height: 120px; padding-top: 18px; border-bottom: 1px solid var(--line); }
  .dm-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; }
  .dm-col-bar { width: 70%; max-width: 44px; background: var(--accent); border-radius: 4px 4px 0 0; min-height: 2px; transition: height .2s; position: relative; }
  .dm-col-bar.late { background: var(--tradeoff); }
  .dm-col-val { font-size: 11px; font-family: var(--mono); margin-bottom: 2px; }
  .dm-col-lbl { font-size: 11.5px; color: var(--fg2); margin-top: 4px; }
  `;
  document.head.appendChild(st);
}

// 1. Ch2: Tail Latency Amplification
const demoTailLatency = {
  id: 'tail-latency',
  title: '扇出与尾部延迟放大模拟器',
  desc: '看单次用户请求并行调用 k 个后端服务时，最慢的那个节点如何把 p99 放大。',
  ch: 'ch2',
  section: 'sec_introduction_percentiles',
  mount(el, { esc }) {
    el.innerHTML = `<div class="ctrl">
      <label>单次请求并行扇出 k=<b id="tl-kv">50</b> <input id="tl-k" type="range" min="1" max="100" value="50"></label>
      <label>单节点 p50=<b id="tl-p50v">10</b>ms <input id="tl-p50" type="range" min="5" max="40" value="10"></label>
      <label>单节点 p99=<b id="tl-p99v">200</b>ms <input id="tl-p99" type="range" min="50" max="600" step="10" value="200"></label>
      <button class="btn primary" id="tl-run" type="button">重采样 1,000 次请求</button>
    </div>
    <div id="tl-out"></div>`;
    const kEl = el.querySelector('#tl-k'), p50El = el.querySelector('#tl-p50'), p99El = el.querySelector('#tl-p99');
    const out = el.querySelector('#tl-out');
    function sampleOne(p50, p99) {
      const u = Math.random();
      if (u < 0.90) return Math.max(2, p50 * (0.5 + u));
      if (u < 0.99) return p50 * 1.5 + ((u - 0.90) / 0.09) * (p99 - p50 * 1.5);
      return p99 + Math.pow(Math.random(), 2) * p99 * 1.8;
    }
    const pct = (arr, q) => arr[Math.min(arr.length - 1, Math.floor(arr.length * q))];
    function run() {
      const k = +kEl.value, p50 = +p50El.value, p99 = +p99El.value;
      el.querySelector('#tl-kv').textContent = k;
      el.querySelector('#tl-p50v').textContent = p50;
      el.querySelector('#tl-p99v').textContent = p99;
      const singles = [], totals = [];
      let slowHits = 0;
      const sampleReq = [];
      for (let i = 0; i < 1000; i++) {
        let mx = 0;
        for (let j = 0; j < k; j++) {
          const v = sampleOne(p50, p99);
          if (i === 0) sampleReq.push(v);
          if (j === 0) singles.push(v);
          if (v > mx) mx = v;
        }
        totals.push(mx);
        if (mx >= p99) slowHits++;
      }
      singles.sort((a, b) => a - b);
      totals.sort((a, b) => a - b);
      const theo = (1 - Math.pow(0.99, k)) * 100;
      const sp = [pct(singles, 0.5), pct(singles, 0.95), pct(singles, 0.99)];
      const tp = [pct(totals, 0.5), pct(totals, 0.95), pct(totals, 0.99)];
      const mxV = Math.max(tp[2], p99 * 1.5, 100);
      const bar = (lbl, val, cls = '') => `<div class="dm-barrow"><span>${esc(lbl)}</span><div class="dm-track"><div class="dm-fill ${cls}" style="width:${Math.min(100, (val / mxV) * 100).toFixed(1)}%"></div></div><b>${val.toFixed(0)} ms</b></div>`;
      out.innerHTML = `<div class="dm-grid">
        <div class="dm-box">
          <span>理论慢请求概率（至少 1 个节点落在最慢 1%）：<b>${theo.toFixed(1)}%</b> ｜ 本次实测 ≥ ${p99}ms 占比：<span class="dm-badge ${slowHits / 10 > 20 ? 'bad' : 'warn'}">${(slowHits / 10).toFixed(1)}%</span></span>
        </div>
        <div class="dm-2col">
          <div class="dm-box"><h4>单节点耗时分布</h4><div class="dm-bars">${bar('单节点 p50', sp[0], 'ok')}${bar('单节点 p95', sp[1])}${bar('单节点 p99', sp[2], 'warn')}</div></div>
          <div class="dm-box"><h4>用户聚合请求（等最慢的那个）</h4><div class="dm-bars">${bar('聚合 p50', tp[0], tp[0] >= p99 ? 'bad' : '')}${bar('聚合 p95', tp[1], tp[1] >= p99 ? 'bad' : 'warn')}${bar('聚合 p99', tp[2], 'bad')}</div></div>
        </div>
        <div class="dm-box"><h4>第 1 次用户请求的 ${k} 个并行子调用（红块代表拖慢整批的慢节点）</h4>
          <div class="dm-dots">${sampleReq.map((v, idx) => `<span class="dm-dot ${v >= p99 ? 'moved' : ''}" title="调用 #${idx + 1}: ${v.toFixed(0)}ms">${v >= p99 ? '!' : ''}</span>`).join('')}</div>
        </div>
      </div>`;
    }
    [kEl, p50El, p99El].forEach((x) => x.addEventListener('input', run));
    el.querySelector('#tl-run').addEventListener('click', run);
    run();
  },
};

// 2. Ch4: LSM-Tree Engine Sandbox
const demoLsmEngine = {
  id: 'lsm-engine',
  title: 'LSM 树写入、布隆过滤器与 SSTable 压实沙盒',
  desc: '观察追加 WAL、Memtable 排序刷盘、墓碑删除、布隆过滤器剪枝和后台合并压实的全过程。',
  ch: 'ch4',
  section: 'constructing-and-merging-sstables',
  mount(el, { esc }) {
    const TOMB = '__TOMBSTONE__';
    let wal = ['SET city=Beijing', 'SET port=5432', 'SET mode=wal', 'SET tier=hot', 'SET city=Shanghai'];
    let mem = { mode: 'wal', tier: 'hot' };
    let segments = [
      { id: 1, data: { city: 'Shanghai', port: '5432', role: 'primary' } },
    ];
    let nextSeg = 2;
    let trace = '提示：Memtable 满 4 个键会自动刷盘生成新的 SSTable 段。';
    let hitLoc = null;

    el.innerHTML = `<div class="ctrl">
      <input id="lsm-k" type="text" placeholder="键 key" value="city" style="width:110px">
      <input id="lsm-v" type="text" placeholder="值 value" value="Shenzhen" style="width:120px">
      <button class="btn primary" id="lsm-set" type="button">写入 Set</button>
      <button class="btn" id="lsm-del" type="button">删除（墓碑）</button>
      <button class="btn" id="lsm-get" type="button">查找 Get</button>
      <button class="btn" id="lsm-flush" type="button">刷盘 Flush</button>
      <button class="btn" id="lsm-cmp" type="button">合并压实 Compact</button>
      <button class="btn" id="lsm-rst" type="button">重置</button>
    </div>
    <div id="lsm-out"></div>`;

    const sortedEntries = (obj) => Object.keys(obj).sort().map((k) => [k, obj[k]]);
    const flushMem = () => {
      if (!Object.keys(mem).length) return;
      const snap = {};
      for (const [k, v] of sortedEntries(mem)) snap[k] = v;
      segments.unshift({ id: nextSeg++, data: snap });
      mem = {};
      wal = [];
      trace = `Memtable 已刷盘为 SSTable 段 #${nextSeg - 1}，并清空对应 WAL。`;
    };
    const render = () => {
      const memList = sortedEntries(mem);
      el.querySelector('#lsm-out').innerHTML = `<div class="dm-grid">
        <div class="log">${esc(trace)}</div>
        <div class="dm-2col">
          <div class="dm-box"><h4>1. 磁盘预写日志 WAL（防崩溃）</h4>
            <div class="log" style="max-height:110px">${wal.length ? esc(wal.join('\n')) : '（当前 Memtable 为空，旧 WAL 已回收）'}</div>
          </div>
          <div class="dm-box"><h4>2. 内存有序表 Memtable（${memList.length}/4）</h4>
            ${memList.length ? memList.map(([k, v]) => `<div class="dm-kv ${v === TOMB ? 'tomb' : ''} ${hitLoc === 'mem:' + k ? 'hit' : ''}"><span>${esc(k)}</span><span>${v === TOMB ? '墓碑 TOMBSTONE' : esc(v)}</span></div>`).join('') : '<span class="muted small">（空）</span>'}
          </div>
        </div>
        <div class="dm-box"><h4>3. 磁盘 SSTable 段（从新到旧排列，含布隆过滤器摘要）</h4>
          <div class="dm-nodes">
            ${segments.length ? segments.map((s) => {
              const keys = Object.keys(s.data).sort();
              return `<div class="dm-node" style="min-width:190px;flex:1">
                <div><b>段 #${s.id}</b> <span class="pill">BF: ${esc(keys.join(','))}</span></div>
                ${keys.map((k) => `<div class="dm-kv ${s.data[k] === TOMB ? 'tomb' : ''} ${hitLoc === `seg${s.id}:${k}` ? 'hit' : ''}"><span>${esc(k)}</span><span>${s.data[k] === TOMB ? '墓碑' : esc(s.data[k])}</span></div>`).join('')}
              </div>`;
            }).join('') : '<span class="muted small">（暂无 SSTable 段）</span>'}
          </div>
        </div>
      </div>`;
    };

    const getKey = () => el.querySelector('#lsm-k').value.trim();
    const getVal = () => el.querySelector('#lsm-v').value.trim();

    el.querySelector('#lsm-set').onclick = () => {
      const k = getKey(), v = getVal();
      if (!k) return;
      hitLoc = null;
      wal.push(`SET ${k}=${v}`);
      mem[k] = v;
      trace = `已追加 WAL 并将 ${k}=${v} 写入有序 Memtable。`;
      if (Object.keys(mem).length >= 4) flushMem();
      render();
    };
    el.querySelector('#lsm-del').onclick = () => {
      const k = getKey();
      if (!k) return;
      hitLoc = null;
      wal.push(`DEL ${k}`);
      mem[k] = TOMB;
      trace = `已向 Memtable 写入 ${k} 的墓碑记录（不能直接删旧 SSTable，旧文件不可变）。`;
      if (Object.keys(mem).length >= 4) flushMem();
      render();
    };
    el.querySelector('#lsm-get').onclick = () => {
      const k = getKey();
      if (!k) return;
      hitLoc = null;
      const steps = [];
      if (k in mem) {
        hitLoc = 'mem:' + k;
        const v = mem[k];
        steps.push(`1. 查 Memtable → 命中！${v === TOMB ? '见到墓碑，返回：已删除(Not Found)' : '返回最新值 "' + v + '"'}`);
        trace = steps.join('\n');
        return render();
      }
      steps.push('1. 查 Memtable → 未找到');
      let found = false;
      for (const s of segments) {
        if (k in s.data) {
          hitLoc = `seg${s.id}:${k}`;
          const v = s.data[k];
          steps.push(`2. 查段 #${s.id}：布隆过滤器放行 → 稀疏索引定位 → ${v === TOMB ? '见到墓碑！停止查找（已删除）' : '命中值 "' + v + '"'}`);
          found = true;
          break;
        } else {
          steps.push(`2. 查段 #${s.id}：布隆过滤器判定肯定不存在 → 直接跳过磁盘读！`);
        }
      }
      if (!found) steps.push('结果：键不存在。');
      trace = steps.join('\n');
      render();
    };
    el.querySelector('#lsm-flush').onclick = () => { hitLoc = null; flushMem(); render(); };
    el.querySelector('#lsm-cmp').onclick = () => {
      hitLoc = null;
      if (segments.length <= 1 && !Object.keys(segments[0]?.data || {}).some((k) => segments[0].data[k] === TOMB)) {
        trace = '目前只有一个干净的段，无需压实。多写入几次或用墓碑删除后再试。';
        return render();
      }
      const merged = {};
      let dropped = 0;
      for (const s of segments) {
        for (const [k, v] of Object.entries(s.data)) {
          if (!(k in merged)) merged[k] = v; else dropped++;
        }
      }
      let tombDropped = 0;
      for (const k of Object.keys(merged)) {
        if (merged[k] === TOMB) { delete merged[k]; tombDropped++; }
      }
      const clean = {};
      for (const k of Object.keys(merged).sort()) clean[k] = merged[k];
      segments = Object.keys(clean).length ? [{ id: nextSeg++, data: clean }] : [];
      trace = `后台归并压实完成：合并成段 #${nextSeg - 1}，清理了 ${dropped} 条被覆盖的旧值、${tombDropped} 个墓碑记录，磁盘空间已回收。`;
      render();
    };
    el.querySelector('#lsm-rst').onclick = () => {
      wal = ['SET city=Beijing', 'SET port=5432', 'SET mode=wal', 'SET tier=hot', 'SET city=Shanghai'];
      mem = { mode: 'wal', tier: 'hot' };
      segments = [{ id: 1, data: { city: 'Shanghai', port: '5432', role: 'primary' } }];
      nextSeg = 2; hitLoc = null;
      trace = '已重置演示数据。';
      render();
    };
    render();
  },
};

// 3. Ch5: Protobuf Wire & Evolution Lab
const demoProtobufWire = {
  id: 'protobuf-wire',
  title: 'JSON vs Protocol Buffers 字节拆解与模式演化实验台',
  desc: '实时编码书中经典示例，逐字节拆解字段标签与 Varint，并测试三种模式修改的兼容性。',
  ch: 'ch5',
  section: 'sec_encoding_protobuf',
  mount(el, { esc }) {
    el.innerHTML = `<div class="ctrl">
      <label>userName (tag 1): <input id="pb-name" type="text" value="Martin" style="width:100px"></label>
      <label>favoriteNumber (tag 2): <input id="pb-num" type="number" value="1337" style="width:86px"></label>
      <label>interests (tag 3): <input id="pb-int" type="text" value="daydreaming, hacking" style="width:190px"></label>
    </div>
    <div class="ctrl">
      <span class="small muted">模式演化实验：</span>
      <button class="btn" data-ev="add" type="button">1. 新增可选字段 email (tag=4)</button>
      <button class="btn" data-ev="rename" type="button">2. 把 userName 改名为 fullName (tag=1)</button>
      <button class="btn" data-ev="retag" type="button">3. 把 favoriteNumber 的 tag 从 2 改成 5</button>
    </div>
    <div id="pb-out"></div>`;

    const enc = new TextEncoder();
    const varint = (n) => {
      const out = [];
      let v = BigInt.asUintN(64, BigInt(Math.trunc(n)));
      while (v >= 0x80n) { out.push(Number((v & 0x7fn) | 0x80n)); v >>= 7n; }
      out.push(Number(v));
      return out;
    };
    const hex = (b) => b.toString(16).padStart(2, '0');
    let evo = 'none';

    function draw() {
      const name = el.querySelector('#pb-name').value;
      const num = parseInt(el.querySelector('#pb-num').value || '0', 10);
      const ints = el.querySelector('#pb-int').value.split(',').map((s) => s.trim()).filter(Boolean);
      const obj = { userName: name, favoriteNumber: num, interests: ints };
      const jsonStr = JSON.stringify(obj);
      const jsonBytes = enc.encode(jsonStr).length;

      const chunks = [];
      const addStr = (tag, label, str) => {
        const bytes = [...enc.encode(str)];
        const head = [...varint((tag << 3) | 2), ...varint(bytes.length)];
        chunks.push({ tag, kind: 'len-delim', head, payload: bytes, desc: `tag=${tag} (${label}) 长度=${bytes.length} "${str}"` });
      };
      const addVarint = (tag, label, val) => {
        const head = varint((tag << 3) | 0);
        const body = varint(val);
        chunks.push({ tag, kind: 'varint', head, payload: body, desc: `tag=${tag} (${label}) varint=${val}` });
      };
      if (name) addStr(1, evo === 'rename' ? 'fullName' : 'userName', name);
      if (!Number.isNaN(num)) addVarint(evo === 'retag' ? 5 : 2, 'favoriteNumber', num);
      for (const it of ints) addStr(3, 'interests', it);
      if (evo === 'add') addStr(4, 'email', 'm@example.com');

      const pbTotal = chunks.reduce((a, c) => a + c.head.length + c.payload.length, 0);
      const evoMsg = {
        none: '<span class="dm-badge ok">基线模式</span> 字节流里根本没有字段名，全靠字段标签（field tag）定位。',
        add: '<span class="dm-badge ok">向后 & 向前均兼容</span> 旧代码读新数据：看到不认识的 tag=4，按 wire_type=2 读出长度直接整段跳过；新代码读旧数据：缺少 tag=4，用默认值填充。',
        rename: '<span class="dm-badge ok">完全兼容</span> 二进制字节流里根本不存 userName / fullName 字符串！只要 tag=1 和类型不变，两边照常互通。',
        retag: '<span class="dm-badge bad">破坏性变更！</span> 旧代码还在读 tag=2，新数据写到了 tag=5，两边互相不认识对方写的 favoriteNumber，数据会直接丢字段。'
      }[evo];

      el.querySelector('#pb-out').innerHTML = `<div class="dm-grid">
        <div class="dm-2col">
          <div class="dm-box"><h4>JSON 编码（共 <b>${jsonBytes}</b> 字节）</h4><pre style="margin:0;white-space:pre-wrap">${esc(jsonStr)}</pre></div>
          <div class="dm-box"><h4>Protobuf 编码（共 <b>${pbTotal}</b> 字节，省了 ${Math.round((1 - pbTotal / Math.max(1, jsonBytes)) * 100)}%）</h4>
            <div class="dm-hex">${chunks.map((c) => `<span class="dm-tok tag" title="${esc(c.desc)}">${c.head.map(hex).join(' ')}</span><span class="dm-tok val" title="${esc(c.desc)}">${c.payload.map(hex).join(' ')}</span>`).join('')}</div>
            <ul class="small muted" style="margin:8px 0 0;padding-left:18px">${chunks.map((c) => `<li><code>${c.head.map(hex).join(' ')}</code> + <code>${c.payload.map(hex).join(' ')}</code> → ${esc(c.desc)}</li>`).join('')}</ul>
          </div>
        </div>
        <div class="dm-box"><h4>演化诊断</h4><p style="margin:0">${evoMsg}</p></div>
      </div>`;
    }

    ['#pb-name', '#pb-num', '#pb-int'].forEach((s) => el.querySelector(s).addEventListener('input', draw));
    el.querySelectorAll('[data-ev]').forEach((b) => b.addEventListener('click', () => { evo = b.dataset.ev; draw(); }));
    draw();
  },
};

// 4. Ch6: Leaderless Quorum & Read Repair
const demoQuorum = {
  id: 'quorum-sandbox',
  title: '无主复制法定人数（w + r > n）与读修复沙盒',
  desc: '调节副本数 n、写入确认数 w、读取查询数 r，点节点模拟宕机，观察读写交集与读修复过程。',
  ch: 'ch6',
  section: 'sec_replication_quorum_condition',
  mount(el, { esc }) {
    let n = 5, w = 3, r = 3, globalVer = 1;
    let nodes = Array.from({ length: n }, (_, i) => ({ id: i + 1, up: true, ver: 1, val: 'v1' }));
    let lastW = new Set(), lastR = new Set();
    let msg = '初始 5 个副本都存着 v1。点任意副本可切换“在线/宕机”。';

    el.innerHTML = `<div class="ctrl">
      <label>n=<select id="q-n"><option value="3">3</option><option value="5" selected>5</option><option value="7">7</option></select></label>
      <label>w=<select id="q-w"></select></label>
      <label>r=<select id="q-r"></select></label>
      <button class="btn primary" id="q-write" type="button">写入新版本</button>
      <button class="btn" id="q-read" type="button">仲裁读（含读修复）</button>
      <button class="btn" id="q-rst" type="button">恢复全部在线</button>
    </div>
    <div id="q-out"></div>`;

    const fillSelects = () => {
      const wSel = el.querySelector('#q-w'), rSel = el.querySelector('#q-r');
      wSel.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === w ? 'selected' : ''}>${i + 1}</option>`).join('');
      rSel.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === r ? 'selected' : ''}>${i + 1}</option>`).join('');
    };
    const render = () => {
      const okQuorum = w + r > n;
      const alive = nodes.filter((x) => x.up).length;
      const tolW = n - w, tolR = n - r;
      el.querySelector('#q-out').innerHTML = `<div class="dm-grid">
        <div class="dm-box">
          <span>条件检查：<code>w (${w}) + r (${r}) = ${w + r}</code> ${okQuorum ? '>' : '≤'} <code>n (${n})</code> →
            ${okQuorum ? '<span class="dm-badge ok">满足法定人数交集</span>' : '<span class="dm-badge bad">可能读到旧值！无保证交集</span>'}
            ｜ 写入可容忍宕机 <b>${tolW}</b> 台，读取可容忍宕机 <b>${tolR}</b> 台（当前在线 ${alive}/${n}）
          </span>
        </div>
        <div class="dm-nodes">
          ${nodes.map((nd) => {
            const isW = lastW.has(nd.id), isR = lastR.has(nd.id);
            const cls = !nd.up ? 'down' : isW && isR ? 'both' : isW ? 'w' : isR ? 'r' : '';
            const tag = !nd.up ? '已宕机' : isW && isR ? '读写交集' : isW ? '刚写入' : isR ? '刚读取' : '未命中';
            return `<button class="dm-node ${cls}" data-nd="${nd.id}" type="button" style="text-align:left">
              <div><b>副本 #${nd.id}</b> <span class="pill">${tag}</span></div>
              <div class="dm-kv"><span>版本</span><b>${esc(nd.val)} (v${nd.ver})</b></div>
            </button>`;
          }).join('')}
        </div>
        <div class="log">${esc(msg)}</div>
      </div>`;
      el.querySelectorAll('[data-nd]').forEach((b) => b.addEventListener('click', () => {
        const nd = nodes.find((x) => x.id === +b.dataset.nd);
        nd.up = !nd.up;
        msg = `副本 #${nd.id} 已切换为 ${nd.up ? '在线' : '宕机'}。`;
        render();
      }));
    };

    el.querySelector('#q-n').onchange = (e) => {
      n = +e.target.value;
      w = Math.min(w, Math.floor(n / 2) + 1);
      r = Math.min(r, Math.floor(n / 2) + 1);
      globalVer = 1;
      nodes = Array.from({ length: n }, (_, i) => ({ id: i + 1, up: true, ver: 1, val: 'v1' }));
      lastW.clear(); lastR.clear();
      fillSelects();
      render();
    };
    el.querySelector('#q-w').onchange = (e) => { w = +e.target.value; render(); };
    el.querySelector('#q-r').onchange = (e) => { r = +e.target.value; render(); };
    el.querySelector('#q-write').onclick = () => {
      const ups = nodes.filter((x) => x.up);
      if (ups.length < w) {
        msg = `写入失败：当前只有 ${ups.length} 台在线，凑不够 w=${w} 个确认！`;
        return render();
      }
      globalVer++;
      lastW.clear(); lastR.clear();
      const chosen = ups.slice(0, w);
      for (const nd of chosen) { nd.ver = globalVer; nd.val = 'v' + globalVer; lastW.add(nd.id); }
      msg = `已向在线的 ${chosen.map((x) => '#' + x.id).join(', ')} 写入最新版本 v${globalVer}（收到 ${w} 个确认）。`;
      render();
    };
    el.querySelector('#q-read').onclick = () => {
      const ups = nodes.filter((x) => x.up);
      if (ups.length < r) {
        msg = `读取失败：只有 ${ups.length} 台在线，达不到 r=${r}！`;
        return render();
      }
      lastR.clear();
      const sorted = [...ups].sort((a, b) => a.ver - b.ver);
      const chosen = w + r <= n ? sorted.slice(0, r) : ups.slice(-r);
      let maxV = 0;
      for (const nd of chosen) { lastR.add(nd.id); if (nd.ver > maxV) maxV = nd.ver; }
      const stale = chosen.filter((nd) => nd.ver < maxV);
      if (stale.length) {
        for (const nd of stale) { nd.ver = maxV; nd.val = 'v' + maxV; }
        msg = `查询了 ${chosen.map((x) => '#' + x.id).join(', ')}：返回最新版本 v${maxV}，同时发现副本 ${stale.map((x) => '#' + x.id).join(', ')} 版本落后，已后台触发【读修复 Read Repair】补齐到 v${maxV}！`;
      } else if (maxV < globalVer) {
        msg = `警报！因为 w+r ≤ n，这次只查到了 ${chosen.map((x) => '#' + x.id).join(', ')}，全部返回了旧值 v${maxV}，没读到已写入的 v${globalVer}！`;
      } else {
        msg = `查询了 ${chosen.map((x) => '#' + x.id).join(', ')}：全部一致返回最新版本 v${maxV}。`;
      }
      render();
    };
    el.querySelector('#q-rst').onclick = () => {
      nodes.forEach((x) => (x.up = true));
      msg = '所有副本已恢复在线（注意之前宕机错过的写入尚未修复，试着读一下）。';
      render();
    };
    fillSelects();
    render();
  },
};

// 5. Ch7: Sharding Rebalance Comparison
const demoSharding = {
  id: 'sharding-rebalance',
  title: '哈希取模 vs 固定分片数再平衡对比',
  desc: '同时对 60 个键做集群扩缩容，直观对比 hash(key) % N 为何引发灾难性数据大搬家。',
  ch: 'ch7',
  section: 'sec_sharding_hash',
  mount(el, { esc }) {
    const TOTAL_KEYS = 60;
    const FIXED_SHARDS = 24;
    const hash = (k) => (k * 2654435761) >>> 0;
    let N = 3;

    const mapMod = (n) => Array.from({ length: TOTAL_KEYS }, (_, k) => hash(k) % n);
    const jumpHash = (s, n) => {
      let key = BigInt(s + 1) & 0xffffffffffffffffn;
      let b = -1, j = 0;
      while (j < n) {
        b = j;
        key = (key * 2862933555777941757n + 1n) & 0xffffffffffffffffn;
        const denom = Number((key >> 33n) + 1n);
        j = Math.floor(((b + 1) * 2147483648) / denom);
      }
      return b;
    };
    const ownerTable = (n) => Array.from({ length: FIXED_SHARDS }, (_, s) => jumpHash(s, n));
    const mapFixed = (n) => {
      const owners = ownerTable(n);
      return Array.from({ length: TOTAL_KEYS }, (_, k) => owners[hash(k) % FIXED_SHARDS]);
    };

    let prevMod = mapMod(N), prevFixed = mapFixed(N);
    let movedMod = new Set(), movedFixed = new Set();

    el.innerHTML = `<div class="ctrl">
      <span>当前节点数 N = <b id="sh-n">${N}</b>（共 ${TOTAL_KEYS} 个键，固定分片方案划为 ${FIXED_SHARDS} 个逻辑分片）</span>
      <button class="btn primary" id="sh-add" type="button">扩容 +1 节点</button>
      <button class="btn" id="sh-sub" type="button">缩容 -1 节点</button>
      <button class="btn" id="sh-rst" type="button">重置</button>
    </div>
    <div id="sh-out"></div>`;

    const drawBoxes = (arr, moved, title) => {
      const buckets = Array.from({ length: N }, () => []);
      arr.forEach((node, k) => buckets[node].push(k));
      const pct = Math.round((moved.size / TOTAL_KEYS) * 100);
      return `<div class="dm-box">
        <h4>${esc(title)} <span class="dm-badge ${pct > 40 ? 'bad' : 'ok'}">迁移 ${moved.size}/${TOTAL_KEYS} (${pct}%)</span></h4>
        <div class="dm-grid">${buckets.map((ks, idx) => `<div>
          <div class="small muted">节点 ${idx}（${ks.length} 键）</div>
          <div class="dm-dots">${ks.map((k) => `<span class="dm-dot ${moved.has(k) ? 'moved' : ''}" title="key #${k}">${k}</span>`).join('')}</div>
        </div>`).join('')}</div>
      </div>`;
    };
    const render = () => {
      el.querySelector('#sh-n').textContent = N;
      el.querySelector('#sh-out').innerHTML = `<div class="dm-2col">
        ${drawBoxes(prevMod, movedMod, '策略 A：hash(key) % N')}
        ${drawBoxes(prevFixed, movedFixed, '策略 B：固定分片 + 一致性迁移')}
      </div>
      <p class="small muted" style="margin-top:8px">红底白字代表本次扩缩容后不得不跨节点搬迁的键。在真实系统里，80% 数据同时迁移会瞬间打满网络和磁盘带宽。</p>`;
    };
    const change = (delta) => {
      const nextN = Math.max(2, Math.min(8, N + delta));
      if (nextN === N) return;
      N = nextN;
      const curMod = mapMod(N), curFixed = mapFixed(N);
      movedMod = new Set(curMod.map((v, i) => (v !== prevMod[i] ? i : -1)).filter((x) => x >= 0));
      movedFixed = new Set(curFixed.map((v, i) => (v !== prevFixed[i] ? i : -1)).filter((x) => x >= 0));
      prevMod = curMod; prevFixed = curFixed;
      render();
    };
    el.querySelector('#sh-add').onclick = () => change(1);
    el.querySelector('#sh-sub').onclick = () => change(-1);
    el.querySelector('#sh-rst').onclick = () => {
      N = 3; prevMod = mapMod(3); prevFixed = mapFixed(3); movedMod = new Set(); movedFixed = new Set(); render();
    };
    render();
  },
};

// 6. Ch8: Transaction Isolation & Anomaly Timeline Lab
const demoIsolation = {
  id: 'isolation-lab',
  title: '事务隔离级别与并发异常时间线实验室',
  desc: '单步推进书中的四个经典并发场景，对比不同隔离级别如何放过、阻塞或中止并发事务。',
  ch: 'ch8',
  section: 'sec_transactions_isolation_levels',
  mount(el, { esc }) {
    const SCENARIOS = {
      dirty: {
        name: '1. 脏读与脏写（买车改邮件）',
        init: '未读计数 unread = 2；最新邮件未入库',
        steps: [
          ['T1', 'INSERT 邮件 "新消息"（尚未提交）', '—'],
          ['T2', '—', 'SELECT 邮件列表（读到未提交邮件？）'],
          ['T1', 'UPDATE unread = 3 → 随后发生异常 ROLLBACK！', '—'],
          ['T2', '—', '显示了后来被回滚的幽灵邮件（且计数对不上）'],
        ],
        results: {
          ru: ['bad', '发生脏读！T2 看到了 T1 还没提交、后来又回滚的数据。'],
          rc: ['ok', '已防住脏读：读已提交只让 T2 读到已提交版本，不会见到未提交的半成品。'],
          si: ['ok', '已防住脏读与脏写：MVCC 快照隔离完全屏蔽未提交事务。'],
          '2pl': ['ok', '已防住：T1 持有写锁，T2 必须等 T1 提交或回滚后才能读。'],
          ssi: ['ok', '已防住：SSI 基于快照隔离，从不读未提交修改。'],
        },
      },
      readskew: {
        name: '2. 读偏差 / 不可重复读（Alice 跨账户转账 $100）',
        init: 'Account1 = $500, Account2 = $500（总额 $1000）',
        steps: [
          ['T2', '—', 'SELECT Account1 → 读到 $500'],
          ['T1', '转账：Account1 减 $100 → $400', '—'],
          ['T1', '转账：Account2 加 $100 → $600 并 COMMIT', '—'],
          ['T2', '—', 'SELECT Account2 → 读到 $600（总额变成 $1100！）'],
        ],
        results: {
          ru: ['bad', '发生读偏差！T2 跨过转账提交边界，把转账前的 $500 和转账后的 $600 凑在一起，多凭空看出 $100。'],
          rc: ['bad', '依然发生读偏差！读已提交只保证每条 SELECT 看到最新已提交值，两条 SELECT 之间数据变了不管。'],
          si: ['ok', '已防住（MVCC）：T2 全程只读开始时刻的一致性快照（$500 + $500 = $1000）。'],
          '2pl': ['ok', '已防住：T2 读完 Account1 加读锁，T1 修改 Account1 阻塞，直到 T2 读完两个账户提交。'],
          ssi: ['ok', '已防住：基于快照隔离，T2 看到一致的 $500 + $500。'],
        },
      },
      lostupdate: {
        name: '3. 丢失更新（计数器并发读-改-写）',
        init: 'counter = 42',
        steps: [
          ['T1', 'SELECT counter → 读到 42', '—'],
          ['T2', '—', 'SELECT counter → 读到 42'],
          ['T1', '应用算 42+1=43，UPDATE counter=43, COMMIT', '—'],
          ['T2', '—', '应用算 42+1=43，UPDATE counter=43, COMMIT'],
        ],
        results: {
          ru: ['bad', '发生丢失更新！两次加 1，结果只变成 43，T1 的更新被静默覆盖。'],
          rc: ['bad', '依然发生丢失更新！普通读不加排他锁，两个读-改-写互相覆盖。'],
          si: ['warn', '多数快照隔离（如 MySQL RR）防不住应用层的读-改-写丢失更新；PostgreSQL 的 RR 会自动检测写写冲突并中止 T2。'],
          '2pl': ['ok', '已防住（或靠 SELECT FOR UPDATE / 原子 UPDATE counter=counter+1）：锁保证串行更新，最终 44。'],
          ssi: ['ok', '已防住：检测到读写依赖冲突后，SSI 自动中止 T2 让应用层重试，最终得到 44。'],
        },
      },
      writeskew: {
        name: '4. 写偏差（至少 1 名值班医生：Alice 与 Bob 同时请假）',
        init: 'on_call = { Alice: true, Bob: true }（业务规则：至少留 1 人）',
        steps: [
          ['T1', 'SELECT count(*) WHERE on_call=true → 看到 2 人', '—'],
          ['T2', '—', 'SELECT count(*) WHERE on_call=true → 看到 2 人'],
          ['T1', '判断安全，UPDATE Alice SET on_call=false, COMMIT', '—'],
          ['T2', '—', '判断安全，UPDATE Bob SET on_call=false, COMMIT'],
        ],
        results: {
          ru: ['bad', '发生写偏差！值班人数变成 0，且两人改的是不同行（Alice vs Bob），连普通行锁也救不了。'],
          rc: ['bad', '发生写偏差！两事务都基于旧前提各自修改不同行，互不冲突地双双提交。'],
          si: ['bad', '快照隔离也防不住！因为 Alice 和 Bob 是两行不同记录，不存在写-写冲突，MVCC 照样放行，医院无医生值班。'],
          '2pl': ['ok', '已防住：配合谓词锁或索引范围锁（对 on_call=true 查询范围加共享锁），T1 或 T2 必须阻塞等待甚至触发死锁回滚一方。'],
          ssi: ['ok', '已防住（无需堵死读取）：SSI 跟踪到 T1/T2 的查询前提都被对方修改失效（rw-antidependency），允许第一个提交，强制第二个中止重来！'],
        },
      },
    };
    const LEVELS = [
      ['ru', '读未提交'],
      ['rc', '读已提交'],
      ['si', '快照隔离 (MVCC)'],
      ['2pl', '两阶段锁 (2PL)'],
      ['ssi', '可串行化快照隔离 (SSI)'],
    ];
    let scKey = 'writeskew', lvKey = 'si', step = 0;

    el.innerHTML = `<div class="ctrl">
      <select id="iso-sc">${Object.entries(SCENARIOS).map(([k, v]) => `<option value="${k}" ${k === scKey ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>
      <select id="iso-lv">${LEVELS.map(([k, v]) => `<option value="${k}" ${k === lvKey ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
      <button class="btn primary" id="iso-next" type="button">下一步 →</button>
      <button class="btn" id="iso-all" type="button">运行到底</button>
      <button class="btn" id="iso-rst" type="button">重置</button>
    </div>
    <div id="iso-out"></div>`;

    const render = () => {
      const sc = SCENARIOS[scKey];
      const [status, verdict] = sc.results[lvKey];
      el.querySelector('#iso-out').innerHTML = `<div class="dm-grid">
        <div class="dm-box"><b>初始状态：</b>${esc(sc.init)}</div>
        <div class="dm-timeline">
          <div class="dm-step" style="font-weight:700"><div>时序</div><div>事务 T1</div><div>事务 T2</div></div>
          ${sc.steps.map((s, idx) => `<div class="dm-step ${idx < step ? 'done' : idx === step - 1 ? 'cur' : ''}">
            <div>t${idx + 1}</div>
            <div style="${idx < step ? '' : 'opacity:.35'}">${esc(s[1])}</div>
            <div style="${idx < step ? '' : 'opacity:.35'}">${esc(s[2])}</div>
          </div>`).join('')}
        </div>
        ${step >= sc.steps.length ? `<div class="dm-box"><span class="dm-badge ${status}">${status === 'ok' ? '正确阻止异常' : status === 'warn' ? '视实现而定' : '并发异常发生'}</span> <span style="margin-left:6px">${esc(verdict)}</span></div>` : `<p class="small muted">当前已执行 ${step}/${sc.steps.length} 步，继续推进查看在「${esc(LEVELS.find((x) => x[0] === lvKey)[1])}」下的最终结果。</p>`}
      </div>`;
    };
    el.querySelector('#iso-sc').onchange = (e) => { scKey = e.target.value; step = 0; render(); };
    el.querySelector('#iso-lv').onchange = (e) => { lvKey = e.target.value; render(); };
    el.querySelector('#iso-next').onclick = () => { step = Math.min(SCENARIOS[scKey].steps.length, step + 1); render(); };
    el.querySelector('#iso-all').onclick = () => { step = SCENARIOS[scKey].steps.length; render(); };
    el.querySelector('#iso-rst').onclick = () => { step = 0; render(); };
    render();
  },
};

// 7. Ch9: Lease Expiration, GC Pause & Fencing Token
const demoFencing = {
  id: 'fencing-token',
  title: '租约过期、GC 暂停与隔离令牌（Fencing Token）模拟器',
  desc: '重现图 9-3 与图 9-4：进程暂停醒来后以为自己还握着锁，存储层校验单调递增令牌才挡得住迟到写入。',
  ch: 'ch9',
  section: 'sec_distributed_fencing_tokens',
  mount(el, { esc }) {
    let step = 0, checkToken = true;
    const STEPS = [
      { title: '初始状态', lock: '空闲（当前最高令牌 32）', c1: '空闲', c2: '空闲', store: '文件数据：安全（最高见过令牌 32）', log: '准备开始。点“下一步”按时间顺序推进。' },
      { title: '1. 客户端 1 拿到租约', lock: '租约授予 C1，发放单调令牌 #33（TTL 10s）', c1: '持有租约（令牌 #33）', c2: '等待锁', store: '文件数据：安全（最高令牌 32）', log: '锁服务授予客户端 1 租约，并配发递增的 fencing token = 33。' },
      { title: '2. 客户端 1 遭遇 15 秒 GC 暂停', lock: 'C1 租约已过 10s 到期自动释放！', c1: 'Stop-The-World GC 暂停中…（停在发写请求前）', c2: '检测到锁已释放，申请新租约', store: '文件数据：安全（最高令牌 32）', log: '危险发生：C1 在校验过“租约没过期”之后突然卡死 15 秒。锁服务不知道它死活，超时后收回租约。' },
      { title: '3. 客户端 2 拿到租约并完成写入', lock: '租约授予 C2，发放更高令牌 #34', c1: '仍被 GC 冻结，不知道自己租约已过期', c2: '携带令牌 #34 写入文件 → 成功', store: '文件数据：C2 的合法新状态（最高见过令牌 34）', log: '客户端 2 拿到新租约和令牌 #34，顺利把合法数据写入存储服务。' },
    ];
    el.innerHTML = `<div class="ctrl">
      <label><input id="ft-chk" type="checkbox" checked> 存储服务器校验 Fencing Token</label>
      <button class="btn primary" id="ft-next" type="button">下一步 →</button>
      <button class="btn" id="ft-rst" type="button">重置</button>
    </div>
    <div id="ft-out"></div>`;

    const render = () => {
      let s;
      if (step < 4) s = STEPS[step];
      else {
        s = checkToken
          ? { title: '4. 客户端 1 苏醒并发起迟到写入（已启用令牌校验）', lock: '租约仍在 C2 名下（#34）', c1: '从 GC 苏醒，自以为锁还有效，发写请求（携带令牌 #33）', c2: '正常运行', store: '收到写入(token=33) → 33 < 34，直接拒绝！文件安然无恙', log: '保护生效！尽管 C1 自己完全不知道租约早过期了，存储服务一比对 33 < 已受理最高令牌 34，当场拒绝了这次僵尸写入。' }
          : { title: '4. 客户端 1 苏醒并发起迟到写入（未校验令牌！）', lock: '租约仍在 C2 名下（#34）', c1: '从 GC 苏醒，发写请求（未带令牌或存储未校验）', c2: '正常运行，但文件已被暗中改坏', store: '覆盖写入成功！C2 刚写好的数据被僵尸进程覆盖损坏！', log: '数据损坏！客户端 1 在卡死前刚刚检查过租约还剩好几秒，醒来根本意识不到时间过了 15 秒。光靠客户端自查租约绝对挡不住这种覆盖。' };
      }
      el.querySelector('#ft-out').innerHTML = `<div class="dm-grid">
        <div class="dm-box"><b>步骤 ${step}/4：${esc(s.title)}</b></div>
        <div class="dm-nodes">
          <div class="dm-node" style="flex:1"><b>锁服务</b><div class="small muted">${esc(s.lock)}</div></div>
          <div class="dm-node" style="flex:1"><b>客户端 1</b><div class="small muted">${esc(s.c1)}</div></div>
          <div class="dm-node" style="flex:1"><b>客户端 2</b><div class="small muted">${esc(s.c2)}</div></div>
          <div class="dm-node ${step === 4 ? (checkToken ? 'r' : 'down') : ''}" style="flex:1"><b>存储服务</b><div class="small muted">${esc(s.store)}</div></div>
        </div>
        <div class="log">${esc(s.log)}</div>
      </div>`;
    };
    el.querySelector('#ft-chk').onchange = (e) => { checkToken = e.target.checked; render(); };
    el.querySelector('#ft-next').onclick = () => { step = Math.min(4, step + 1); render(); };
    el.querySelector('#ft-rst').onclick = () => { step = 0; render(); };
    render();
  },
};

// 8. Ch12: Event Time vs Processing Time Windows
const demoStreamWindows = {
  id: 'stream-windows',
  title: '事件时间 vs 处理时间与滞留事件窗口模拟器',
  desc: '注入断网重连后迟到的滞留事件，对比两种时间切窗的真实差异与水位线处理策略。',
  ch: 'ch12',
  section: 'sec_stream_time',
  mount(el, { esc }) {
    const BUCKETS = ['10:00', '10:01', '10:02', '10:03', '10:04'];
    let wmMin = 1;
    let policy = 'update';
    let procCounts = [12, 14, 13, 15, 4];
    let evtCounts = [12, 14, 13, 15, 4];
    let lateAdded = 0;
    let dropped = 0;
    let updated = 0;
    let log = '正常情况下每分钟约产生 12~15 条事件。点“模拟断网重连”，把 10 条产生于 10:01 的迟到事件在 10:04 送达系统。';

    el.innerHTML = `<div class="ctrl">
      <label>水位线宽限时间：<select id="sw-wm"><option value="0">0 分钟（严格截止）</option><option value="1" selected>1 分钟</option><option value="3">3 分钟（宽容）</option></select></label>
      <label>超期滞留事件策略：<select id="sw-pol"><option value="update" selected>发出修正结果</option><option value="drop">直接丢弃</option></select></label>
      <button class="btn primary" id="sw-late" type="button">模拟断网重连（补送 10 条 10:01 滞留事件）</button>
      <button class="btn" id="sw-norm" type="button">追加正常 10:04 事件</button>
      <button class="btn" id="sw-rst" type="button">重置</button>
    </div>
    <div id="sw-out"></div>`;

    const chart = (counts, lateIdx, title) => {
      const mx = Math.max(25, ...counts);
      return `<div class="dm-box"><h4>${esc(title)}</h4>
        <div class="dm-chart">${counts.map((v, i) => `<div class="dm-col">
          <span class="dm-col-val">${v}</span>
          <div class="dm-col-bar ${i === lateIdx && lateAdded ? 'late' : ''}" style="height:${Math.round((v / mx) * 85)}%"></div>
          <span class="dm-col-lbl">${BUCKETS[i]}</span>
        </div>`).join('')}</div>
      </div>`;
    };
    const render = () => {
      const closedBoundary = 4 - wmMin;
      el.querySelector('#sw-out').innerHTML = `<div class="dm-grid">
        <div class="dm-2col">
          ${chart(procCounts, 4, '按处理时间切窗（服务器收到时刻）')}
          ${chart(evtCounts, 1, '按事件时间切窗（设备实际发生时刻）')}
        </div>
        <div class="dm-box small">
          当前时钟 <b>10:04</b>，水位线位于 <b>${BUCKETS[Math.max(0, closedBoundary)]}</b>（允许滞后 ${wmMin} 分钟）。
          ${lateAdded ? `已注入 ${lateAdded} 条发生于 10:01 的滞留事件：处理时间错算进 10:04 造成假高峰；事件时间下（10:01 ${1 < closedBoundary ? '已过水位线' : '仍在宽限窗口内'}）→ <b>已计入修正 ${updated} 条，丢弃 ${dropped} 条</b>。` : ''}
        </div>
        <div class="log">${esc(log)}</div>
      </div>`;
    };
    el.querySelector('#sw-wm').onchange = (e) => { wmMin = +e.target.value; render(); };
    el.querySelector('#sw-pol').onchange = (e) => { policy = e.target.value; render(); };
    el.querySelector('#sw-late').onclick = () => {
      const batch = 10;
      procCounts[4] += batch;
      lateAdded += batch;
      const pastWm = 1 < (4 - wmMin);
      if (!pastWm) {
        evtCounts[1] += batch;
        updated += batch;
        log = '10:01 还在水位线宽限期内：按处理时间看 10:04 突然暴涨；按事件时间则稳稳归还到 10:01，真实反映当时的流量！';
      } else if (policy === 'update') {
        evtCounts[1] += batch;
        updated += batch;
        log = '10:01 虽已过水位线关窗时刻，但策略为“发出修正”，流处理器保留历史窗口状态并向下游发了一条更新值！';
      } else {
        dropped += batch;
        log = '10:01 已过水位线，按“直接丢弃”策略，这 10 条超期滞留事件被事件时间窗口丢弃并记入告警指标。';
      }
      render();
    };
    el.querySelector('#sw-norm').onclick = () => {
      procCounts[4] += 5; evtCounts[4] += 5;
      log = '10:04 收到 5 条准时到达的实时事件，两边窗口都正常加 5。';
      render();
    };
    el.querySelector('#sw-rst').onclick = () => {
      procCounts = [12, 14, 13, 15, 4]; evtCounts = [12, 14, 13, 15, 4];
      lateAdded = 0; dropped = 0; updated = 0;
      log = '已重置数据。';
      render();
    };
    render();
  },
};

window.DEMOS = [
  demoTailLatency,
  demoLsmEngine,
  demoProtobufWire,
  demoQuorum,
  demoSharding,
  demoIsolation,
  demoFencing,
  demoStreamWindows,
];
})();
