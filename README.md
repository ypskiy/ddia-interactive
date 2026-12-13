# 《数据密集型应用系统设计》（第二版）互动学习版

面向移动端与桌面端打造的 **DDIA 2e 交互式学习与主动回忆站点**，支持 PWA 离线缓存与一键添加到主屏幕。

- **在线访问**：https://ypskiy.github.io/ddia-interactive/
- **GitHub 仓库**：https://github.com/ypskiy/ddia-interactive

---

## 核心功能与内容规模

1. **三层渐进式阅读流（全书 14 章 + 序言 + 三篇导读 + 61 条术语表）**
   - **30 秒速览（Overview）**：每章提炼一句话定位、核心回答问题、必记结论、常见误区翻转卡与章内对比表。
   - **5 分钟要点（Outline）**：严格对齐原书全部 **452** 个小节锚点，按重要度标注「基础 / 高频 / 核心」，梳理每节主旨与精要。
   - **深读模式（Read）**：基于 `Vonng/ddia` 中文源文（约 51 万字正文 + 105 张原图），用自然流畅、去 AI 腔的现代汉语逐章重构，保留公式、代码片段（递归 CTE、Cypher、Datalog 等）与全部 **105** 张插图；支持正文概念浮窗（Popover）、原生 `<dialog>` 图片灯箱与阅读进度追踪。
2. **D3 力导向知识图谱与跨章矩阵（`#/graph`）**
   - 全书 **465** 个核心概念（`0` 悬空概念）与 **640** 条有向语义关系（`is-a`、`part-of`、`uses`、`implements`、`solves`、`causes`、`contrasts`、`enables`、`related`）。
   - 支持全书总图谱与单章子图谱切换、关键词/重要度筛选，以及 `content/extras.json` 中的 4 张跨章架构总对比表（全站共 62 张对比矩阵）。
3. **8 个交互式底层机制实验室（正文原位展开 & `#/lab` 独立实验页）**
   - `tail-latency`：长尾延迟并行扇出放大（第 2 章）
   - `lsm-engine`：LSM-Tree 写入、Memtable 刷盘、布隆过滤器剪枝与 SSTable 合并压实（第 4 章）
   - `protobuf-wire`：JSON vs Protobuf 二进制 Tag/Varint 编码逐字节对比（第 5 章）
   - `quorum-sandbox`：无主复制仲裁 `W + R > N` 读写版本与读修复模拟（第 6 章）
   - `sharding-rebalance`：取模、固定分片、一致性哈希 / Jump Consistent Hash 扩容迁移率对比（第 7 章）
   - `isolation-lab`：读已提交、快照隔离 MVCC、2PL 与 SSI 并发调度及写倾斜/幻读演示（第 8 章）
   - `fencing-token`：租约过期、GC 停顿与单调递增栅栏令牌防错乱写（第 9 章）
   - `stream-windows`：滚动/跳跃/滑动/会话窗口对比及迟到事件与水位线策略（第 12 章）
4. **主动回忆与复习系统（`#/review`）**
   - 汇聚 **91** 条常见误区翻转卡、**184** 道四选一理解自测题（含逐题解析、错题本与 `localStorage` 本地进度）、**304** 张双面记忆闪卡与 **61** 条直跳正文锚点的术语表。

---

## 本地构建与预览

```bash
# 校验全书 14 章结构、文风与概念注册表（0 ERROR）
python3 tools/validate.py ch1

# 打包编译全站数据 -> site/data.js (~2.95 MB)
node tools/build.mjs

# 本地静态预览（或直接双击打开 site/index.html 离线运行）
python3 -m http.server 8765 --directory site
```

---

## 仓库结构

- `content/`：全书结构化 JSON（`book.json`、`extras.json`、`figures.json`、`ch1.json`–`ch14.json`）。
- `site/`：无构建依赖的单页前端与 PWA 资源（`index.html`、`app.js`、`demos.js`、`style.css`、`data.js`、`manifest.webmanifest`、`sw.js`、`fig/`、`icons/`、`vendor/`）。
- `tools/`：校验脚本 `validate.py`、编译脚本 `build.mjs` 与全局概念注册表 `concept_registry.json`。
- `.github/workflows/deploy.yml`：推送至 `main` 后自动执行 `node tools/build.mjs` 并发布 `./site` 至 GitHub Pages。

---

## 工程设计、PWA 与验收历史（2026-11-14）

- **并行章节重写流水线**：以 `Vonng/ddia` 14 章（约 51 万字 + 105 张原图）为蓝本，制定统一文风与概念命名规范（`BRIEF.md`），分三批并发完成全书 14 章结构化改写并全部通过 `tools/validate.py`（`0 ERROR`、465 概念 `0` stubs、640 条关系、105 张图全部就位）。
- **前端工程与无障碍细节**：
  - 暗色模式切换映射 `<meta name="color-scheme">` 与 `:has()` + `light-dark()`，内置防 FOUC 脚本；切回系统默认时清除 `localStorage` 避免锁死主题。
  - 原图灯箱采用原生 `<dialog>` + `showModal()`、`closedby="any"`（含 `closedBy` 特性检测降级）与 `overscroll-behavior` 滚动隔离。
  - 端到端无头浏览器回归测试修复了 `site/app.js` 中 `.demo-slot button` 委托范围过宽导致误拦截沙盒内部按钮的问题（改为 `.demo-slot > button`）。
- **CI 解耦与 PWA 部署**：将 105 张插图元数据提取到 `content/figures.json`，使 GitHub Actions 无需依赖 `.gitignore` 排除的原始抓取目录（`source/`、`body/`、`figlist.txt`）；配置 `sw.js`（`ddia-pwa-v1`，预缓存核心资源与按需缓存插图）与 `manifest.webmanifest`，实测线上 `https://ypskiy.github.io/ddia-interactive/` 0 控制台报错、Service Worker `activated`。
- **多端安装**：桌面/Android Chrome 可点顶栏「安装应用」；iPhone/iPad Safari 可通过「分享 → 添加到主屏幕」离线阅读。
