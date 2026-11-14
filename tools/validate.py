#!/usr/bin/env python3
"""校验章节改写产出。用法：python3 tools/validate.py ch4"""
import json, re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEAD_RE = re.compile(r'^(#{2,4})\s+(.*?)\s*\{#([^}]+)\}\s*$')
FIG_RE = re.compile(r'\{\{<\s*fig\s+([\s\S]*?)/?\s*>\}\}')
ATTR_RE = re.compile(r'(\w+)="([^"]*)"')
REL_TYPES = {"is-a", "part-of", "uses", "implements", "solves", "causes", "contrasts", "enables", "related"}
ID_RE = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$')
BANNED = ["值得注意的是", "需要指出的是", "不难发现", "众所周知", "总而言之", "综上所述", "总的来说", "简而言之",
          "在当今", "随着.{0,12}的发展", "至关重要", "举足轻重", "不可或缺", "深远影响", "核心要义", "赋能", "助力",
          "打造", "全方位", "多维度", "深入探讨", "深度剖析", "一站式", "无缝", "让我们", "我们来看看", "接下来我们将",
          "本节将", "希望对你有帮助", "不仅.{0,20}而且.{0,20}更", "这不仅是", "！", "对于.{0,15}而言", "进行了?.{0,4}操作"]


def headings(path):
    out = []
    in_code = False
    for line in open(path, encoding='utf-8'):
        if line.startswith('```'):
            in_code = not in_code
            continue
        if in_code:
            continue
        m = HEAD_RE.match(line.rstrip('\n'))
        if m:
            out.append((len(m.group(1)), m.group(3), m.group(2)))
    return out


def figures(ch):
    figs = {}
    txt = open(os.path.join(ROOT, 'source', f'{ch}.md'), encoding='utf-8').read()
    for m in FIG_RE.finditer(txt):
        a = dict(ATTR_RE.findall(m.group(1)))
        if 'num' in a:
            figs[a['num']] = a
    return figs


def main(ch):
    errs, warns = [], []
    E = errs.append
    W = warns.append
    body = os.path.join(ROOT, 'body', f'{ch}.md')
    md_p = os.path.join(ROOT, 'content', f'{ch}.md')
    js_p = os.path.join(ROOT, 'content', f'{ch}.json')
    reg = set(json.load(open(os.path.join(ROOT, 'tools', 'concept_registry.json'), encoding='utf-8'))['concepts'])
    for p in (md_p, js_p):
        if not os.path.exists(p):
            E(f'缺少文件 {p}')
    if errs:
        report(errs, warns)
        return
    md = open(md_p, encoding='utf-8').read()
    try:
        data = json.load(open(js_p, encoding='utf-8'))
    except Exception as e:
        E(f'JSON 解析失败: {e}')
        report(errs, warns)
        return

    # headings
    orig = headings(body)
    mine = headings(md_p)
    o_ids = [h[1] for h in orig]
    m_ids = [h[1] for h in mine]
    for lvl, aid, title in orig:
        if aid not in m_ids:
            E(f'深读笔记缺少原文小节 {"#"*lvl} {title} {{#{aid}}}')
    olvl = {h[1]: h[0] for h in orig}
    for lvl, aid, title in mine:
        if aid not in olvl:
            W(f'深读笔记里有原文没有的锚点 {aid}（{title}）')
        elif olvl[aid] != lvl:
            W(f'小节 {aid} 层级与原文不同：原文 {olvl[aid]}，你的 {lvl}')
    common = [a for a in m_ids if a in o_ids]
    if common != [a for a in o_ids if a in common]:
        W('小节顺序与原文不一致')
    if len(set(m_ids)) != len(m_ids):
        E('深读笔记中有重复锚点')

    # leftovers
    for pat, name in [(r'\{\{<', 'Hugo 短代码'), (r'\[\^\d+\]', '脚注编号')]:
        n = len(re.findall(pat, md))
        if n:
            E(f'深读笔记中残留 {name} {n} 处')

    # figures
    figs = figures(ch)
    used = re.findall(r'\{\{fig\s+([\d]+-[\d]+)', md)
    for f in used:
        if f not in figs:
            E(f'插图 {f} 不存在于本章原文')
    for f in figs:
        if f not in used:
            W(f'原文插图 {f} 未在深读笔记中使用')

    # json basics
    req = {"id": str, "num": int, "part": str, "title": str, "titleEn": str, "tagline": str, "coreQuestions": list,
           "summary": str, "takeaways": list, "sections": list, "concepts": list, "relations": list,
           "comparisons": list, "pitfalls": list, "quiz": list, "flashcards": list, "systems": list, "demoIdeas": list}
    for k, t in req.items():
        if k not in data:
            E(f'JSON 缺少字段 {k}')
        elif not isinstance(data[k], t):
            E(f'JSON 字段 {k} 类型应为 {t.__name__}')
    if errs:
        report(errs, warns)
        return
    if data['id'] != ch:
        E(f'id 应为 {ch}')

    sec_ids = [s.get('id') for s in data['sections']]
    for a in m_ids:
        if a not in sec_ids:
            E(f'JSON sections 缺少小节 {a}')
    for s in data['sections']:
        if s.get('id') not in m_ids:
            E(f'JSON sections 中的 {s.get("id")} 不在深读笔记中')
        if not s.get('gist'):
            E(f'小节 {s.get("id")} 缺少 gist')
        if not isinstance(s.get('points'), list):
            E(f'小节 {s.get("id")} 缺少 points 列表')
        if s.get('importance') not in (1, 2, 3):
            E(f'小节 {s.get("id")} importance 应为 1/2/3')
    if [a for a in sec_ids if a in m_ids] != [a for a in m_ids if a in sec_ids]:
        W('JSON sections 顺序与深读笔记不一致')
    secset = set(m_ids)

    cids = set()
    for c in data['concepts']:
        cid = c.get('id', '')
        if not ID_RE.match(cid):
            E(f'概念 ID 格式不对: {cid!r}')
        if cid in cids:
            E(f'概念 ID 重复: {cid}')
        cids.add(cid)
        for k in ('name', 'def', 'detail', 'section'):
            if not c.get(k):
                E(f'概念 {cid} 缺少 {k}')
        if c.get('section') and c['section'] not in secset:
            E(f'概念 {cid} 的 section {c["section"]} 不存在')
        if c.get('importance') not in (1, 2, 3):
            E(f'概念 {cid} importance 应为 1/2/3')
        if cid not in reg:
            pass
    near = [c for c in cids if c not in reg]
    if near:
        W(f'以下概念 ID 不在 registry 中（若 registry 里有同义 ID 请改用）: {", ".join(sorted(near))}')
    known = cids | reg
    for r in data['relations']:
        for k in ('from', 'to'):
            if r.get(k) not in known:
                E(f'关系引用了未知概念 {r.get(k)}')
        if r.get('type') not in REL_TYPES:
            E(f'关系类型非法: {r.get("type")}')
        if not r.get('label'):
            W(f'关系 {r.get("from")}->{r.get("to")} 缺少 label')
    links = re.findall(r'\[\[([^\]|\\]+)(?:\\?\|[^\]]*)?\]\]', md)
    for l in set(links):
        if l.strip() not in known:
            E(f'深读笔记链接了未知概念 [[{l}]]')
    unlinked = [c for c in cids if c not in links]
    if unlinked:
        W(f'这些概念在深读笔记里一次都没被链接: {", ".join(sorted(unlinked))}')

    for i, q in enumerate(data['quiz']):
        if len(q.get('options', [])) != 4:
            E(f'第 {i+1} 题选项数不是 4')
        if not isinstance(q.get('answer'), int) or not 0 <= q['answer'] < len(q.get('options', [])):
            E(f'第 {i+1} 题 answer 越界')
        if not q.get('explain'):
            E(f'第 {i+1} 题缺少 explain')
    if data['quiz']:
        dist = [q.get('answer') for q in data['quiz']]
        if max(dist.count(x) for x in set(dist)) > 0.5 * len(dist):
            W('正确答案位置过于集中')
    for name in ('quiz', 'flashcards', 'pitfalls', 'comparisons', 'demoIdeas'):
        for item in data[name]:
            if item.get('section') and item['section'] not in secset:
                E(f'{name} 中引用了不存在的小节 {item["section"]}')
    for cmp in data['comparisons']:
        n = len(cmp.get('headers', []))
        for row in cmp.get('rows', []):
            if len(row) != n:
                E(f'对比表 {cmp.get("title")} 有一行列数与表头不符')

    counts = {k: len(data[k]) for k in ('takeaways', 'concepts', 'relations', 'comparisons', 'pitfalls', 'quiz', 'flashcards')}
    lim = {'takeaways': (5, 8), 'concepts': (12, 50), 'relations': (15, 70), 'comparisons': (1, 6), 'pitfalls': (3, 10), 'quiz': (10, 16), 'flashcards': (15, 32)}
    for k, (lo, hi) in lim.items():
        if not lo <= counts[k] <= hi:
            W(f'{k} 数量 {counts[k]} 不在建议范围 {lo}~{hi}')

    # style
    all_text = md + json.dumps(data, ensure_ascii=False)
    for pat in BANNED:
        hits = re.findall(pat, all_text)
        if hits:
            W(f'疑似 AI 腔/翻译腔「{pat}」出现 {len(hits)} 次')
    dash = all_text.count('——')
    if dash > 10:
        W(f'破折号「——」出现 {dash} 次，建议大幅减少')

    def cn_len(s):
        s = re.sub(r'```.*?```', '', s, flags=re.S)
        return len(re.findall(r'[\u4e00-\u9fff]', s))
    ob = cn_len(open(body, encoding='utf-8').read())
    mb = cn_len(md)
    ratio = mb / max(ob, 1)
    info = f'原文汉字 {ob}，深读笔记汉字 {mb}，比例 {ratio:.0%}'
    if ratio < 0.35:
        W(f'深读笔记偏短，可能遗漏内容（{info}）')
    elif ratio > 0.8:
        W(f'深读笔记偏长，压缩不够（{info}）')
    print(info)
    print('数量:', counts)
    report(errs, warns)


def report(errs, warns):
    for e in errs:
        print('ERROR', e)
    for w in warns:
        print('WARN ', w)
    print(f'== {len(errs)} ERROR, {len(warns)} WARN')
    sys.exit(1 if errs else 0)


if __name__ == '__main__':
    main(sys.argv[1])
