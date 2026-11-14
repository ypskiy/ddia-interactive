> 我的语言的边界，意味着我的世界的边界。
>
> 路德维希·维特根斯坦，《逻辑哲学论》（1922）

数据模型可能是软件开发中最关键的选择。它直接决定两件事：代码怎么写，以及你思考问题的方式。

多数应用是用层层叠加的数据模型搭起来的，每一层都在问同一个问题：怎么用下一层来表示这一层？

1. **应用层**：你观察现实世界里的人、组织、货物、资金流和传感器，在代码里用对象、数据结构和对应的 API 建模。这些结构跟具体业务绑定。
2. **通用数据模型层**：持久化时，把应用对象转成通用模型，比如 JSON/XML 文档、关系数据库的表，或者图里的顶点和边。这是本章的主角。
3. **存储引擎层**：数据库工程师决定怎么把文档、表或图编码成内存、磁盘和网络上的字节，好让上层能高效查询和修改（见[第 4 章](#/ch4)）。
4. **硬件层**：硬件工程师把字节表示成电流、光脉冲或磁场。

复杂系统还会再加几层（比如层层套的 API），核心思路一样：**每一层用清晰的数据模型盖住下层的复杂度**，数据库引擎工程师和应用开发者才能各干各的、互不掣肘。

没有放之四海皆准的模型。某种数据和查询在一种模型里写起来顺手，换到另一种就别扭得要命。本章会对比[[relational-model]]、[[document-model]]、[[graph-data-model]]、[[event-sourcing]]和[[dataframe]]，以及操作它们的查询语言，帮你在具体场景下做出判断。

> [!KEY]
> **[[declarative-query-language|声明式查询语言]]（declarative query language）**：SQL、Cypher、SPARQL、Datalog 都属这一类。你只说明结果要满足什么条件、怎么排序分组聚合，不规定“先查哪个索引、按什么顺序连接”。具体执行计划交给查询优化器选。
>
> 相比大多数编程语言里的命令式算法（按既定步骤一步步跑），声明式写法更短、更好读，更重要的是**把实现细节藏在引擎后面**。数据库可以在你一行查询都不改的前提下升级优化器，甚至自动把一条查询拆到多核 CPU 或多台机器上并行执行。

## 关系模型与文档模型 {#sec_datamodels_history}

提到数据模型，大家最先想到的多半是 SQL 的[[relational-model]]。它由 Edgar Codd 在 1970 年提出：数据组织成**关系（relation）**，SQL 里叫**表（table）**；每个关系是一组无序的**元组（tuple）**，SQL 里叫**行（row）**。

最初很多人怀疑这套偏理论的模型跑不快。但到了 20 世纪 80 年代中期，关系数据库管理系统（RDBMS）和 SQL 成了结构化存储的绝对主力，直到今天依然主导商业分析等领域（见[星型与雪花型：分析模式](#/ch3/sec_datamodels_analytics)）。

几十年来，挑战关系模型的对手换了一茬又一茬：

- 70 年代到 80 年代初的网状模型（network model）和层次模型（hierarchical model），最终败下阵来。
- 80 年代末到 90 年代初的对象数据库，昙花一现。
- 21 世纪初的 XML 数据库，只停留在少数细分场景。

有意思的是，这些专门数据库大都没能长久，反倒是 SQL 自己在关系核心上不断吸收 XML、JSON 和图数据支持。

到了 2010 年代，**NoSQL** 运动重新掀起了挑战。它不是指某一个产品，而是一批围绕新数据模型、模式灵活性、横向扩展和开源协议展开的探索；紧接着又冒出 **NewSQL**，想在保留关系模型和事务保证的同时做到 NoSQL 的扩展能力。今天这些原则已经被主流数据库消化吸收，“NoSQL / NewSQL”这两个口号本身反而淡出了。

NoSQL 运动留下的最深印记，是以 [[json|JSON]] 为代表的[[document-model]]。它最早由 MongoDB、Couchbase 等专用文档数据库推开，现在几乎所有主流关系数据库也都加上了 JSON 支持。关系模型与文档模型的优劣之争一直没停过，下面拆开看几个核心分歧。

### 对象关系不匹配 {#sec_datamodels_document}

今天多数业务代码用面向对象语言写。如果底层是关系数据库，应用内存里的对象和数据库里的表、行、列之间，总得加一层笨拙的翻译。这种模型对不齐的摩擦，叫[[object-relational-mismatch|对象关系不匹配]]，也叫**阻抗不匹配（impedance mismatch）**。

> [!NOTE]
> “阻抗不匹配”借自电子学。两个电路对接时，输入输出阻抗匹配才能最大化传递功率，不匹配就会把信号反射回来。用来形容对象树和二维表之间的别扭转换，倒也贴切。

#### 对象关系映射（ORM） {#object-relational-mapping-orm}

ActiveRecord、Hibernate 这类[[orm|对象关系映射（ORM）]]框架能省掉大量手写转换代码的力气，但工程实践中对它们的吐槽一直很多。常见坑有五条：

- **藏不住差异**：ORM 本身很复杂，开发者还是得同时懂对象模型和关系模型，不然根本写不对代码。
- **管不了分析**：ORM 主要服务 [[oltp|OLTP]] 应用（见[事务处理与分析的特征](#/ch1/sec_introduction_oltp)）。数据进分析管道后，数据工程师直接面对的还是底层表结构，ORM 省不掉把表设计好的功夫。
- **跨库无力**：多数 ORM 只管关系型 OLTP 库。一旦系统里同时用了搜索引擎、图数据库、NoSQL，ORM 就帮不上忙了。
- **自动建表不好用**：有些 ORM 自动生成的表结构对外部直连分析很不友好，性能也未必好；而想定制它的建表和查询生成方式，折腾的成本常常超过它省下的工夫。
- **极易踩中 N+1 查询问题**：想在页面展示 N 条评论及作者名，手写 SQL 会直接 `JOIN` 用户表一次查完；用 ORM 却很容易写成先查 1 次拿到 N 条评论，再在循环里按作者 ID 逐条查用户表，共跑出 N+1 次查询，延迟瞬间爆炸。必须显式告诉 ORM 提前预加载关联数据才能避开。

话虽如此，ORM 也不是一无是处。只要你的数据本身适合关系模型，简单重复的 CRUD 交给它能省大量样板代码（复杂查询大不了绕开 ORM 手写 SQL）；不少 ORM 自带查询缓存，能替数据库挡掉一部分读压力；拿它管理模式迁移（migration）也很顺手。

#### 用于一对多关系的文档数据模型 {#the-document-data-model-for-one-to-many-relationships}

不是所有数据都适合硬拆进关系表。看一个 LinkedIn 个人资料的例子（`user_id` 为 251）：`first_name`、`last_name` 等字段每人只有一份，放进 `users` 表很自然；但一个人的职业经历（`positions`）、教育背景（`education`）、联系方式（`contact_info`）往往有多条，这就是**一对多关系（one-to-many relationship）**。

在关系数据库里，这些子项得拆到几张独立子表里，靠外键指回 `users` 表。

{{fig 3-1 | 左边是个人资料页面，右边拆成了 users、regions、positions、education、contact_info 五张表，靠 user_id 和 region_id 外键串起来}}

用 JSON 文档表示同一份简历（示例 3-1），所有信息包在一个嵌套结构里，跟应用内存里的对象几乎长得一模一样。

```json
{
    "user_id": 251,
    "first_name": "Barack",
    "last_name": "Obama",
    "headline": "Former President of the United States of America",
    "region_id": "us:91",
    "photo_url": "/p/7/000/253/05b/308dd6e.jpg",
    "positions": [
        {"job_title": "President", "organization": "United States of America"},
        {"job_title": "US Senator (D-IL)", "organization": "United States Senate"}
    ],
    "education": [
        {"school_name": "Harvard University", "start": 1988, "end": 1991},
        {"school_name": "Columbia University", "start": 1981, "end": 1983}
    ],
    "contact_info": {
        "website": "https://barackobama.com",
        "twitter": "https://twitter.com/barackobama"
    }
}
```

相比图 3-1 的多表结构，JSON 文档的读取**局部性**更好（见[读写的数据局部性](#/ch3/sec_datamodels_document_locality)）：不用跑多次单表查询，也不用写繁琐的多路连接，一次读取就把整份简历拿齐了。当然 JSON 作为编码格式也有不少槽点，[第 5 章](#/ch5)再细拆。

把图 3-1 的关系画成结构图，一对多关系天生是一棵树，JSON 只是把这棵树直接摊开表达了出来。

{{fig 3-2 | user 251 为根节点，positions 和 education 是子树分支，叶子是每段经历的具体字段}}

> [!NOTE]
> **“一对少”才适合内嵌**。简历通常只有几个职位、几段学历，把它们嵌进一份文档刚好。但如果子项能涨到几千上万条，比如名人一条热帖下面的评论，全塞进同一份文档就会笨重得没法读写，老老实实按图 3-1 拆表才是正解。

### 规范化、反规范化与连接 {#sec_datamodels_normalization}

回头看示例 3-1：为什么地区不直接存文本 `"Washington, DC, United States"`，而要存一个 `"region_id": "us:91"`？

如果是自由文本框让用户随便填，直接存字符串没毛病。但如果由下拉菜单或自动补全让用户选标准地区，存 ID 有五个实打实的好处：

1. **拼写与格式统一**，不会一半写 `Washington, DC`，一半写 `Washington D.C.`。
2. **消除歧义**：单看 `"Washington"`，分不清是华盛顿特区还是华盛顿州。
3. **集中更新**：哪天城市改名了，只改地区表那一行，所有个人资料瞬间生效。
4. **方便本地化**：同一个地区 ID，中文页面展示“华盛顿特区”，英文页面展示 `Washington, DC`。
5. **强化搜索**：地区表可以顺带记录层级归属（比如华盛顿属于美国东海岸），用户搜“美国东海岸”时也能搜出这份资料。

存 ID 还是存字符串，背后的核心抉择叫[[normalization|规范化]]（normalization）还是[[denormalization|反规范化]]（denormalization）。

- **规范化**：对人有意义的信息（比如地名文本）全库只存一份，其他地方一律用对人无意义的 ID 引用。业务文本改了，ID 照旧不变。
- **反规范化**：直接把人类可读的文本复制进每条引用的记录里。好处是读的时候少一次跳转，代价是每处副本都得同步更新，多写代码、多占磁盘、多写流量，还冒着“改了一半崩溃导致副本不一致”的风险。

规范化的成本落在读路径上：每次展示都要把 ID 翻译回人话。关系数据库用[[join|连接]]（join）搞定：

```sql
SELECT users.*, regions.region_name
    FROM users
    JOIN regions ON users.region_id = regions.id
    WHERE users.id = 251;
```

文档数据库既能存规范化数据，也能存反规范化数据，只是行业里大家常把它和反规范化绑在一起。原因有两个：JSON 模型加冗余字段太顺手，而早期不少文档数据库对连接支持很弱，规范化反而写着别扭。不支持连接的文档库，只能在应用代码里发两次请求手动拼；MongoDB 则可以在聚合管道里用 `$lookup` 完成连接：

```javascript
db.users.aggregate([
    { $match: { _id: 251 } },
    { $lookup: {
        from: "regions",
        localField: "region_id",
        foreignField: "_id",
        as: "region"
    } }
])
```

#### 规范化的权衡 {#trade-offs-of-normalization}

在示例 3-1 里，`region_id` 是规范化的，但 `organization` 和 `school_name` 却是反规范化的纯字符串。如果产品想在公司和学校名字旁边贴上 Logo 图片，区别立刻就出来了：

- 反规范化写法下，每份用过这家公司的简历里都冗余了一份 Logo URL。一旦公司换 Logo，你得扫遍全库把旧 URL 全找出来改掉。
- 规范化写法下，把公司和学校也建为独立实体，名字、Logo URL、简介只存一份，简历里只放 `org_id`，换 Logo 改一行就完事。

> [!TRADEOFF]
> **规范化写快读慢，反规范化读快写慢。**
> - 规范化只有一份真实数据，写入快、省空间、不怕不一致，但读取要靠连接。
> - 反规范化把连接成本前移到了写入阶段（它本质上也是一种[[derived-data|衍生数据]]，见[记录系统与衍生数据](#/ch1/sec_introduction_derived)），读取少跳转甚至零连接，但写入得改多处副本，还可能因为半路崩溃破坏一致性（有跨文档[[atomicity|原子性]]事务好办，否则就得靠第 12 章的流处理同步，见[原子性](#/ch8/sec_transactions_acid_atomicity)和[保持系统同步](#/ch12/sec_stream_sync)）。

经验上看，读写都要快的 OLTP 系统和中小规模系统偏向规范化，省心且连接开销完全扛得住；批量导入、主打只读的 [[olap|OLAP]] 分析系统偏向反规范化。只有到了超大规模，读连接才真会成为瓶颈。

#### 社交网络案例研究中的反规范化 {#denormalization-in-the-social-networking-case-study}

[案例：社交网络的首页时间线](#/ch2/sec_introduction_twitter)比较过两种方案：现查现连接 `posts` 和 `follows`，或者发帖时扇出写进每个关注者的物化时间线（相当于把连接结果缓存成衍生数据）。

有意思的是，X（原 Twitter）的物化时间线**根本不存帖子正文**。每条时间线项里只存**帖子 ID、发帖人 ID** 和少许转发/回复标记，等价于只把下面这条 SQL 的结果提前算好：

```sql
SELECT posts.id, posts.sender_id
    FROM posts
    JOIN follows ON posts.sender_id = follows.followee_id
    WHERE follows.follower_id = current_user
    ORDER BY posts.timestamp DESC
    LIMIT 1000
```

用户真正刷时间线时，服务还是要在读取时做两次连接：用帖子 ID 去查正文、点赞数、回复数，用用户 ID 去查最新的用户名和头像。这个把 ID 批量换回人类可读信息的步骤叫**补全 ID（hydrating IDs）**，说白了就是在应用代码里做连接。

为什么不全反规范化进去？因为热帖的点赞数和回复数每秒都在跳，用户头像昵称也会改，展示时得拿最新状态；把这些易变字段复制进几百万份时间线，既过时又极其浪费存储。

这个案例破除了一句常见迷思：“读时连接没法做高伸缩”。按 ID 补全极其容易并行，而且开销与你关注了多少人、有多少粉丝完全无关。**最好的架构往往是混搭：把变化慢、连接贵的那层（关注关系筛选）反规范化物化掉，把变化快、按主键好取的那层（帖子详情、用户信息）留作规范化并读时补全。** 怎么拆，取决于字段更新频率、读写成本比，以及极端大户（扇出超大用户）的影响。

### 多对一与多对多关系 {#sec_datamodels_many_to_many}

前面 `positions` 和 `education` 是一对多关系，而 `region_id` 是**多对一（many-to-one）**：很多人住在同一个地区。如果我们像上一节说的那样把公司和学校也抽成独立实体，关系就变成了**多对多（many-to-many）**：一个人去过好几家公司，一家公司也雇过好多人。

关系模型天生擅长表达多对多：把 `positions` 建成一张**关联表（associative table / 连接表 join table）**，每一行左连 `user_id`，右连 `org_id`。

{{fig 3-3 | positions 表作为关联表，左边外键指向 users，右边外键指向 organizations}}

要把多对多塞进文档模型就有点拧巴了。简历文档里嵌入的职位数组只能存 `org_id` 引用（示例 3-2），原本自包含的文档树变成了由虚线框标出的分散文档，文档之间靠引用连成了一张网。

```json
{
    "user_id": 251,
    "first_name": "Barack",
    "last_name": "Obama",
    "positions": [
        {"start": 2009, "end": 2017, "job_title": "President", "org_id": 513},
        {"start": 2005, "end": 2008, "job_title": "US Senator (D-IL)", "org_id": 514}
    ]
}
```

{{fig 3-4 | 两个虚线框分别是两份用户文档，中间的 org 和 school 只能独立在文档之外，靠箭头引用连接}}

多对多关系常常要**双向查询**：既要查“某人待过哪些公司”，又要查“某公司有过哪些员工”。如果在用户文档和公司文档里各存一份对方 ID，就成了双向冗余的反规范化，两边很容易写岔。

规范化只存一处引用，再靠[[secondary-index|二级索引]]实现双向快查（见[第 4 章](#/ch4)）。在图 3-3 的关系模式里，给 `positions` 表的 `user_id` 和 `org_id` 两列都建索引就行；在示例 3-2 的文档模型里，很多文档库（以及支持 JSON 的关系库）也支持直接给数组内部对象的 `positions.org_id` 建二级索引。

### 星型与雪花型：分析模式 {#sec_datamodels_analytics}

[[data-warehouse|数据仓库]]（见[数据仓库](#/ch1/sec_introduction_dwh)）主要跑分析查询，通常也采用关系模型，经由 [[etl|ETL]] 把事务库的数据整理成几类经典分析模式：[[star-schema]]、[[snowflake-schema]]、维度建模（dimensional modeling）和一张大表（OBT, one big table）。

看一个食品零售商的数据仓库示例（图 3-5）：

{{fig 3-5 | 中央是超宽的 fact_sales 事实表，四周环绕 dim_product、dim_store、dim_date、dim_promotion、dim_customer 五张维度表，连线像星星的光芒}}

- **[[fact-table|事实表]]（fact table）**：放正中央（如图里的 `fact_sales`）。每行代表一个原子事件，比如顾客结账买的一件商品，或者网站的一次点击、一次页面浏览。记录最细粒度的单次事件，能给日后分析留下最大自由度，所以大企业的事实表动辄存到数 PB。事实表的列分两种：数字度量属性（如 `net_price`、`discount_price`、`quantity`，拿来算毛利），以及指向维度表的外键。
- **[[dimension-table|维度表]]（dimension table）**：环绕在四周，回答事件“是谁、买了什么、在哪家店、什么时间、参加了什么促销”。比如 `dim_product` 存 SKU、品名、品牌、类别、包装规格；连日期都会专门建 `dim_date` 维度表，把是否法定节假日（`is_holiday`）编进去，方便直接对比平日和假日销量。

数据仓库的表通常极宽，事实表和维度表动辄上百列，恨不得把分析可能用到的属性全塞进去（比如门店表还会记面积、是否设面包房、开业和改造日期、距最近高速公路的距离）。

**[[star-schema|星型模式]] vs [[snowflake-schema|雪花模式]]**：图 3-5 就是星型模式，因为关系连线看起来像星星的光芒。如果把维度再往下拆一层，比如把品牌和品类从 `dim_product` 抽出来单独建子维度表、让 `dim_product` 用外键去引，就叫**雪花模式**。雪花模式比星型更规范化，但业务分析师更偏爱星型模式，写 SQL 少几层连接、更省心。

分析模式以多对一关系为主（大量销售对应同一件商品、同一家店）。为了简化查询，连“一笔结账买了多件商品”这种关系都不会特意建个交易头表，而是直接让每件商品占事实表一行，同一笔订单共用客户、门店和时间戳。

有些仓库干脆走得更远：**一张大表（OBT）**直接把所有维度字段都反规范化塞进事实表，省掉全部维度表，等于把连接提前算死了。虽然多占存储，但在某些引擎上扫单表反而更快。**反规范化在 OLTP 里很危险，在分析库里却常常可行**，因为分析数据基本是只追加的历史记录，几乎不原地修改（偶尔修错除外），写入代价和一致性维护的痛苦都没那么紧迫。

### 何时使用哪种模型 {#sec_datamodels_document_summary}

总结一下两边的核心筹码：文档模型强在模式灵活、存储局部性好、结构贴近应用对象；关系模型强在连接、多对一和多对多关系。

怎么选？

- 如果你的业务数据天生像一棵自包含的一对多树，且通常整棵树一起读出，文档模型很顺手。硬把这种结构“拆碎（shredding）”塞进多张关系表，只会平白多出一堆繁琐的模式和应用胶水代码。
- 但**如果业务需要直接引用文档内部的嵌套项**，文档模型就卡壳了：你没法拿一个独立 ID 直接指向嵌套子项，只能拐弯说“用户 251 的第 2 条职位”。这时关系模型更合适，因为子表每一行都有自己的主键 ID。
- 如果有**用户可拖拽排序的列表**（比如待办清单、任务看板），文档模型直接存成一个 JSON 数组，拖完覆盖数组就行；关系模型没有标准写法，只能自己用整数排序号（中间插入可能要重排编号）、ID 链表，或者分数索引（fractional indexing）去模拟。

#### 文档模型中的模式灵活性 {#sec_datamodels_schema_flexibility}

大多数文档数据库和关系数据库的 JSON 列都不强制字段约束（关系数据库的 XML 支持通常带可选模式校验）。但这不意味着文档库真的“无模式（schemaless）”：读数据的代码心里其实假定了字段和类型，只是数据库不管检查。

更准确的区分是：
- **[[schema-on-read|读时模式]]（schema-on-read）**：数据结构隐含在代码里，读出数据时才按预期解释，好比动态语言里的运行时类型检查。
- **[[schema-on-write|写时模式]]（schema-on-write）**：模式写死在数据库定义里，写入时当场校验，好比静态语言的编译期类型检查。

两种流派的差距，一到**改数据结构**（[[schema-evolution|模式演化]]）时就现原形了。假设原先把全名存成 `name`，现在想拆成 `first_name` 和 `last_name`：

- **读时模式**：新写入开始填 `first_name`，然后在应用读路径里加一段兼容代码处理老文档。代价是应用里所有读这张集合的地方，以后都得永远背着老格式的历史包袱。

```javascript
if (user && user.name && !user.first_name) {
    // 2023 年 12 月 8 日之前写入的旧文档没有 first_name
    user.first_name = user.name.split(" ")[0];
}
```

- **写时模式**：直接跑模式迁移（migration）：

```sql
ALTER TABLE users ADD COLUMN first_name text DEFAULT NULL;
UPDATE users SET first_name = split_part(name, ' ', 1); -- PostgreSQL
UPDATE users SET first_name = substring_index(name, ' ', 1); -- MySQL
```

在主流关系库里，`ALTER TABLE` 加个带默认值的列通常瞬间完成；但接下来的全表 `UPDATE` 在大表上会非常慢，因为几乎每一行都要重写（改列数据类型之类的操作甚至要整表复制）。虽然有不少在线无停机迁移工具可用，超大规模表做变更运维依然头疼。所以哪怕用关系库，团队也常会折中：先快速加个默认 `NULL` 的新列，再像文档库一样在读路径上按需兼容或懒迁移。

选择口诀很简单：**数据如果天然异构**（对象种类多到不便每种建一张表，或者格式由不可控的第三方外部系统决定且经常变），读时模式省心得多；如果所有记录本就该长得一样，写时模式是最好的契约和护栏（[第 5 章](#/ch5)还会细讲模式演化）。

#### 读写的数据局部性 {#sec_datamodels_document_locality}

文档在磁盘上通常编码成一整块连续字节（JSON、XML，或 MongoDB 的二进制 BSON）。如果你的应用动辄要取整份文档来渲染页面，这种[[data-locality|数据局部性]]（存储局部性）能省下大量跨表索引查找和随机磁盘寻道。

反过来，局部性只在“整块读写”时是优势。哪怕你只想读一个大型文档里的一小部分，或者只做微小修改，引擎通常也得把整份文档加载进来，修改后再整份重写回去。所以用文档模型有一条建议：文档尽量保持较小，避免频繁对文档做小幅更新。

还要记住，把相关数据物理聚在一起不是文档库的专利。关系库和宽列数据库也有类似手段：
- **Google Spanner**：允许在模式里声明子表的行**交错（interleave）**存储在父表行内部。
- **Oracle**：提供**多表索引集群表（multi-table index cluster table）**把多张表按连接键存在一起。
- **Bigtable / HBase / Accumulo**：用宽列模型的**列族（column family）**把经常一起读写的列打包进同一份存储文件。

#### 文档的查询语言 {#query-languages-for-documents}

关系数据库通用 SQL，文档数据库的查询接口则五花八门：有的只能按主键做键值读写，有的支持对内部字段建二级索引，有的配有完整查询语言。XML 体系用 XPath 和 XQuery（能做跨文档连接和转换）；JSON 也有类似的寻址语法 JSON Pointer 和 JSONPath。

MongoDB 的聚合管道是一套面向 JSON 文档集合的[[declarative-query-language]]。看看下面同一个聚合需求（海洋生物学家统计每个月观测到多少条鲨鱼）在 PostgreSQL 和 MongoDB 里的写法：

```sql
-- PostgreSQL：date_trunc 把时间戳向下取整到所在月份的起点
SELECT date_trunc('month', observation_timestamp) AS observation_month,
    sum(num_animals) AS total_animals
FROM observations
WHERE family = 'Sharks'
GROUP BY observation_month;
```

```javascript
// MongoDB 聚合管道
db.observations.aggregate([
    { $match: { family: "Sharks" } },
    { $group: {
        _id: {
            year: { $year: "$observationTimestamp" },
            month: { $month: "$observationTimestamp" }
        },
        totalAnimals: { $sum: "$numAnimals" }
    } }
]);
```

表达能力上，聚合管道相当于 SQL 的一个子集，只是把 SQL 的类英语关键字换成了嵌套 JSON 对象。选哪个主要看语法口味，它们解决的问题和声明式本质是一样的。

#### 文档和关系数据库的融合 {#convergence-of-document-and-relational-databases}

最初文档库和关系库像是两条平行线，这些年却越走越近。PostgreSQL、MySQL 等关系数据库加上了原生的 `json`/`jsonb` 列、JSON 查询算子和文档内部路径索引；MongoDB、Couchbase、RethinkDB 等文档库则补齐了连接、二级索引和声明式查询语言。

对应用开发者来说，这种融合再好不过：同一套数据库里既有关系表处理多对多和严格结构，又能局部嵌 JSON 享受模式灵活性。

> [!NOTE]
> 其实 1970 年 Codd 在提出关系模型的原始论文里，就已经构想过“非简单域（nonsimple domain）”：表格单元格里不只能放数字或字符串，还可以嵌套另一张子表。几十年后 SQL 正式引入 JSON 和 XML，算是绕了一大圈回到原点。

## 图数据模型 {#sec_datamodels_graph}

一句话区分三种经典模型：一对多树状数据适合文档模型；少量简单的多对多关系适合关系模型；**当系统里多对多关联密密麻麻、任意节点都可能互相连成网时，[[graph-data-model]]是最自然的选择。**

图由**顶点（vertex，也叫节点 node 或实体 entity）**和**边（edge，也叫关系 relationship 或弧 arc）**组成。先看三类所有顶点都长一样的**同质图（homogeneous graph）**：
- **社交图**：顶点是人，边表示谁认识谁。
- **网页图**：顶点是网页，边是 HTML 超链接，PageRank 就跑在这张图上算权重排名。
- **路网 / 铁道网**：顶点是路口或车站，边是道路或轨道，导航靠它算最短路径。

图的存储表示主要有两种：**邻接表（adjacency list）**（每个顶点记一串相邻顶点 ID，适合图遍历）和**邻接矩阵（adjacency matrix）**（二维 0/1 数组，行和列都代表顶点，适合线性代数和机器学习，后文[数据框、矩阵与数组](#/ch3/sec_datamodels_dataframes)会呼应）。

图更厉害的本事在于统一收纳**异质（heterogeneous）数据**，把完全不同种类的实体塞进同一张图里：
- **Facebook 的社交图谱**：顶点里既有用户，也有地点、活动、签到和评论，边表示谁参加了哪场活动、谁在哪签了到、谁评论了哪篇帖子。
- **搜索引擎知识图谱（如 Wikidata）**：从全网抓取抽取人物、机构、地点的事实，直接连成一张开放网。

图数据模型有两大代表流派，表达能力旗鼓相当（Amazon Neptune 甚至同时支持两者）：
1. **[[property-graph]]**：代表系统有 Neo4j、Memgraph、KùzuDB。
2. **[[triple-store]]**：代表系统有 Datomic、AllegroGraph、Blazegraph。

接下来我们会用一个贯穿全节的家谱/地理位置图（图 3-6）来对比 Cypher、SQL、SPARQL、Datalog 和 GraphQL（此外还有 Gremlin 等遍历语言，思路相通）。图里有两位主角：来自美国爱达荷州的 Lucy 和来自法国圣洛的 Alain，两人结婚后现居伦敦。

{{fig 3-6 | 框表示顶点（含 Person 和 Location），箭头表示 born_in、lives_in、married、within 等有向边，注意各国行政区划层级深度完全不同}}

### 属性图 {#id56}

在[[property-graph|属性图]]（也叫带标签属性图，labeled property graph）里，数据结构非常直观：
- **每个顶点**包含：唯一 ID、描述对象类型的标签（label）、一组出边、一组入边，以及键值对属性。
- **每条边**包含：唯一 ID、起点（尾部顶点 tail vertex）、终点（头部顶点 head vertex）、描述关系类型的标签，以及键值对属性。

你完全可以用两张关系表（`vertices` 和 `edges`）配合 PostgreSQL 的 `jsonb` 来表达属性图（示例 3-3）：

```sql
CREATE TABLE vertices (
    vertex_id integer PRIMARY KEY,
    label text,
    properties jsonb
);

CREATE TABLE edges (
    edge_id integer PRIMARY KEY,
    tail_vertex integer REFERENCES vertices (vertex_id),
    head_vertex integer REFERENCES vertices (vertex_id),
    label text,
    properties jsonb
);

CREATE INDEX edges_tails ON edges (tail_vertex);
CREATE INDEX edges_heads ON edges (head_vertex);
```

这个简单结构藏着属性图的三个核心威力：
1. **连接无约束**：任意顶点之间随时可以连边，没有模式提前卡死“人只能连人、不能连过敏原”。
2. **双向高效遍历**：同时建了 `edges_tails` 和 `edges_heads` 索引，从任何顶点出发，顺着出边走或逆着入边查都很快。
3. **混存异质信息**：`edges` 表就像泛化了的多对多关联表，靠 `label` 就能把“婚姻”“居住”“行政归属”清晰地存在同一套结构里（标签和属性也能各自建索引）。

> [!NOTE]
> 属性图有一项固有约束：一条边只能连接两个顶点（二元关系）。关系模型的连接表却可以在同一行里挂三个及以上外键（多元关系）。遇到三元关系时，图模型通常要把原本那条“边”升级成一个中间顶点，再连出三条边；或者改用支持一条边连多个顶点的**超图（hypergraph）**。

回看图 3-6，就能体会图的可演化性和灵活性：美国是“州 -> 国家”，法国是“市 -> 省（département）-> 大区（région）-> 国家”，英国城市上面还要先经过构成国 England 再到 United Kingdom，国中之国也能照实连线；Lucy 的出生地只记录到州，现居地记录到城市，颗粒度参差不齐也丝毫不影响建库。以后业务想加“食物过敏原过滤”功能，直接加一批过敏原节点和食物成分节点连上去就行，原有结构一点不用动。

### Cypher 查询语言 {#id57}

[[cypher|Cypher]] 是最流行的属性图声明式查询语言，最早为 Neo4j 设计，后来成了开放标准 **openCypher**（Memgraph、KùzuDB、Amazon Neptune 以及跑在 PostgreSQL 上的 Apache AGE 都支持）。它的名字取自电影《黑客帝国》里的角色，跟密码学无关。

往图里写入数据长这样（示例 3-4）：箭头 `(idaho) -[:WITHIN]-> (usa)` 一目了然地画出尾顶点、边标签和头顶点，`namerica`、`usa` 这些符号名只在当前语句里临时绑顶点，不会存进库里。

```cypher
CREATE
    (namerica :Location {name:'North America', type:'continent'}),
    (usa      :Location {name:'United States', type:'country'}),
    (idaho    :Location {name:'Idaho',         type:'state'}),
    (lucy     :Person   {name:'Lucy'}),
    (idaho) -[:WITHIN]-> (usa) -[:WITHIN]-> (namerica),
    (lucy) -[:BORN_IN]-> (idaho)
```

把图 3-6 全部存进去之后，来提一个真正的问题：**找出所有从美国移居欧洲的人的姓名**。用 Cypher 只需要 4 行（示例 3-5）：

```cypher
MATCH
    (person) -[:BORN_IN]-> () -[:WITHIN*0..]-> (:Location {name:'United States'}),
    (person) -[:LIVES_IN]-> () -[:WITHIN*0..]-> (:Location {name:'Europe'})
RETURN person.name
```

关键在 `:WITHIN*0..`，意思是“沿着 `WITHIN` 出边走 0 步或任意多步”，就像正则表达式里的 `*`。不管住处具体到街道、城市、省还是直接标了国家，只要能沿 `WITHIN` 一路爬到 `Europe` 就算命中。

而且因为 Cypher 是声明式的，查询优化器可以挑不同执行计划：既可以从所有 `Person` 顶点出发顺着出边往下查；也可以先靠 `Location.name` 索引秒定位到 `United States` 和 `Europe`，逆着 `WITHIN` 入边扫出全境所有子地点，再逆着 `BORN_IN` 和 `LIVES_IN` 入边直接捞出交集。

### SQL 中的图查询 {#id58}

既然示例 3-3 能把图放进关系表，能不能直接用 SQL 查？

能，但写起来非常别扭。在关系模型里，每走一步边就是一次 `JOIN`。普通业务 SQL 事先知道要连两张还是三张表；图查询的痛点在于**路径跳数在写查询时根本不知道**（一个人的居住边可能直接指向待查地点，中间也可能还隔着城市、省、大区、州、国家等多层层次）。

从 SQL:1999 开始，SQL 引入了**递归公用表表达式（`WITH RECURSIVE`）**来解决变长路径问题。把刚才 4 行的 Cypher 翻译成等价 SQL，会膨胀成下面 31 行（示例 3-6）：

```sql
WITH RECURSIVE
    -- in_usa：美国境内所有地点的顶点 ID 集合
    in_usa(vertex_id) AS (
        SELECT vertex_id FROM vertices
            WHERE label = 'Location' AND properties->>'name' = 'United States'
      UNION
        SELECT edges.tail_vertex FROM edges
            JOIN in_usa ON edges.head_vertex = in_usa.vertex_id
            WHERE edges.label = 'within'
    ),
    -- in_europe：欧洲境内所有地点的顶点 ID 集合
    in_europe(vertex_id) AS (
        SELECT vertex_id FROM vertices
            WHERE label = 'Location' AND properties->>'name' = 'Europe'
      UNION
        SELECT edges.tail_vertex FROM edges
            JOIN in_europe ON edges.head_vertex = in_europe.vertex_id
            WHERE edges.label = 'within'
    ),
    -- born_in_usa：出生在美国境内某地的人
    born_in_usa(vertex_id) AS (
        SELECT edges.tail_vertex FROM edges
            JOIN in_usa ON edges.head_vertex = in_usa.vertex_id
            WHERE edges.label = 'born_in'
    ),
    -- lives_in_europe：现居欧洲境内某地的人
    lives_in_europe(vertex_id) AS (
        SELECT edges.tail_vertex FROM edges
            JOIN in_europe ON edges.head_vertex = in_europe.vertex_id
            WHERE edges.label = 'lives_in'
    )
SELECT vertices.properties->>'name'
FROM vertices
JOIN born_in_usa ON vertices.vertex_id = born_in_usa.vertex_id
JOIN lives_in_europe ON vertices.vertex_id = lives_in_europe.vertex_id;
```

**同一件事，Cypher 4 行，SQL 31 行。** 这还没算进环路检测（防止图里有环导致无限递归）、广度优先还是深度优先遍历选择等引擎细节（Oracle 另有专有扩展叫“层次查询”）。选对模型和查询语言有多省力，一眼就能看出来。

好消息是 SQL 标准正在推进吸收名为 **GQL** 的图查询语言（吸收了 Cypher、GSQL、PGQL 的语法），将来在关系库里写图模式匹配会顺畅得多。

### 三元组存储与 SPARQL {#id59}

[[triple-store|三元组存储]]（triple store）和属性图在表达能力上几乎等价，只是换了一套更极简的词表。它把所有信息拆成一条条三段式陈述：**（主语 subject，谓语 predicate，宾语 object）**，比如 `（Jim，喜欢，香蕉）`。

在图模型里：
- **主语**对应图里的一个顶点。
- **宾语**分两种情况：
  1. 如果是字符串或数字等原始值，那么“谓语 = 属性键，宾语 = 属性值”。比如 `（lucy, birthYear, 1989）` 就是给 `lucy` 顶点挂属性 `{"birthYear": 1989}`。
  2. 如果是另一个顶点，那么“谓语 = 边标签，主语 = 尾顶点，宾语 = 头顶点”。比如 `（lucy, marriedTo, alain）`。

> [!NOTE]
> 工程实现里很多三元组数据库还会顺带多存几个元数据字段。比如 AWS Neptune 存四元组（多一个图 ID），Datomic 存五元组（多事务 ID 和删除布尔标记），但核心思维依然是主谓宾三元组。

把图 3-6 用 **Turtle** 格式（Notation3 / N3 的子集）写出来，长这样（示例 3-7）。其中 `_:lucy` 这类空白节点名只在当前文件内部有效，用来对齐同一个顶点：

```turtle
@prefix : <urn:example:>.
_:lucy a :Person.
_:lucy :name "Lucy".
_:lucy :bornIn _:idaho.
_:idaho a :Location.
_:idaho :name "Idaho".
_:idaho :type "state".
_:idaho :within _:usa.
_:usa a :Location.
_:usa :name "United States".
_:usa :type "country".
_:usa :within _:namerica.
_:namerica a :Location.
_:namerica :name "North America".
_:namerica :type "continent".
```

老写重复主语太啰嗦，Turtle 允许用分号把同一主语的多条谓语宾语合并到一行，写出来清爽多了（示例 3-8）：

```turtle
@prefix : <urn:example:>.
_:lucy     a :Person;   :name "Lucy";          :bornIn _:idaho.
_:idaho    a :Location; :name "Idaho";         :type "state";     :within _:usa.
_:usa      a :Location; :name "United States"; :type "country";   :within _:namerica.
_:namerica a :Location; :name "North America"; :type "continent".
```

> [!NOTE]
> **语义网留下的遗产**。三元组存储早期是为了推动 21 世纪初的“语义网（Semantic Web）”，设想让全网数据都按机器可读的标准格式互通。虽然那个宏大愿景没有全面落地，但研究沉淀出不少实用技术：JSON-LD 链接数据、生物医学本体（ontology）、社交分享链接预览用的 Facebook Open Graph 协议、Wikidata 知识图谱，以及 `schema.org` 结构化词汇表。今天就算你不关心语义网，三元组照样是非常好用的应用内部图模型。

#### RDF 数据模型 {#the-rdf-data-model}

Turtle 只是 [[rdf|RDF]]（Resource Description Framework，资源描述框架）的一种序列化格式，RDF 是语义网的标准数据模型。它也能写成冗长得多的 RDF/XML（示例 3-9），用 Apache Jena 等工具可以在各种编码间自动互转：

```xml
<rdf:RDF xmlns="urn:example:"
         xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <Location rdf:nodeID="idaho">
        <name>Idaho</name>
        <type>state</type>
        <within>
            <Location rdf:nodeID="usa">
                <name>United States</name>
                <type>country</type>
                <within>
                    <Location rdf:nodeID="namerica">
                        <name>North America</name>
                        <type>continent</type>
                    </Location>
                </within>
            </Location>
        </within>
    </Location>
    <Person rdf:nodeID="lucy">
        <name>Lucy</name>
        <bornIn rdf:nodeID="idaho"/>
    </Person>
</rdf:RDF>
```

RDF 有个很显眼的习惯：主语、谓语、宾语经常用 URI，例如 `<http://my-company.com/namespace#within>`。这么设计是为了跨数据源合并时防止同名冲突：就算别家也用 `within`，带上各自域名就不会撞车。注意这些 URL 只是命名空间，不一定要能用浏览器真打开；例中用 `urn:example:` 就是为了避免误会，文件开头配好 `@prefix` 后写起来并不麻烦。

#### SPARQL 查询语言 {#the-sparql-query-language}

[[sparql|SPARQL]]（SPARQL Protocol and RDF Query Language，读作 sparkle）是面向 RDF 三元组存储的查询语言。它诞生比 Cypher 还早，Cypher 的模式匹配语法就是借鉴了 SPARQL。上面“找美国移居欧洲者”的查询，SPARQL 写起来一样精炼（示例 3-10）：

```sparql
PREFIX : <urn:example:>

SELECT ?personName WHERE {
    ?person :name ?personName.
    ?person :bornIn / :within* / :name "United States".
    ?person :livesIn / :within* / :name "Europe".
}
```

对比两者的写法就能看出亲缘关系（SPARQL 变量用 `?` 开头）：

```text
(person) -[:BORN_IN]-> () -[:WITHIN*0..]-> (location)   # Cypher
?person :bornIn / :within* ?location.                  # SPARQL
```

因为 RDF 不区分顶点属性和边、统统当成谓语，所以匹配属性和遍历边用完全同一套写法（例如 `?usa :name "United States".`）。Amazon Neptune、AllegroGraph、Blazegraph、OpenLink Virtuoso、Apache Jena 都支持 SPARQL。

### Datalog：递归关系查询 {#id62}

[[datalog|Datalog]] 比 SPARQL 和 Cypher 更早，出自 20 世纪 80 年代的学术研究，是逻辑编程语言 Prolog 的子集。虽然主流工程师平时少见，但 Datomic、LogicBlox、CozoDB 以及 LinkedIn 的 LIquid 都拿它做查询语言。它其实站在**关系数据模型**上，强项是优雅地写复杂递归查询。

Datalog 把数据存成一条条**事实（fact）**，每条事实就是一张表里的一行（示例 3-11）：

```prolog
location(1, "North America", "continent").
location(2, "United States", "country").
location(3, "Idaho", "state").

within(2, 1). /* 美国在北美 */
within(3, 2). /* 爱达荷州在美国 */

person(100, "Lucy").
born_in(100, 3). /* Lucy 出生在爱达荷州 */
```

写查询时，不是一上来就 `SELECT`，而是靠**规则（rule）**一步步推导新的虚拟派生表（类似虚拟 SQL 视图）。规则符号 `:-` 左边是生成的虚拟表和列，右边是要匹配的模式：只要右边所有模式都能在现有事实或派生表里同时匹配上，就把绑定后的左边新行加进虚拟表。规则还可以引用自身实现递归（示例 3-12）：

```prolog
within_recursive(LocID, PlaceName) :- location(LocID, PlaceName, _).           /* 规则 1 */

within_recursive(LocID, PlaceName) :- within(LocID, ViaID),                     /* 规则 2 */
                                      within_recursive(ViaID, PlaceName).

migrated(PName, BornIn, LivingIn) :- person(PersonID, PName),                   /* 规则 3 */
                                     born_in(PersonID, BornID),
                                     within_recursive(BornID, BornIn),
                                     lives_in(PersonID, LivingID),
                                     within_recursive(LivingID, LivingIn).

us_to_europe(Person) :- migrated(Person, "United States", "Europe").            /* 规则 4 */
```

图 3-7 展示了规则 1 和规则 2 怎么一步步推导出 `within_recursive(3, "North America")`，从而确认爱达荷州在北美。接着规则 3 组合 `person`、`born_in`、`lives_in` 和递归地点表求出每人的出生与居住地，规则 4 传入 `"United States"` 和 `"Europe"` 过滤，查询 `us_to_europe` 就能得到 `"Lucy"`。写复杂查询时，Datalog 的体验就像把大逻辑拆成一个个可递归复用的小函数。

{{fig 3-7 | 左边规则 1 先把三行基础地点放进虚拟表，中间应用一次规则 2 推出美国在北美、爱达荷在美国，右边再应用一次规则 2 推出爱达荷在北美}}

### GraphQL {#id63}

[[graphql|GraphQL]] 虽然名字带 “graph”，返回结构也像文档，但它不是某种数据库专用语言，而是**让移动端或 Web 前端按需声明想要什么形状的 JSON 响应**的接口查询语言。前端页面想加一个字段，直接改客户端发的 GraphQL 查询即可，不用等后端改动服务端 API。

先看一个类似 Discord/Slack 群聊应用的查询（示例 3-13）及返回（示例 3-14）：请求用户有权限看的频道、每个频道最近 50 条消息、发送者姓名和头像，以及被回复消息的内容和发送者姓名。

```graphql
query ChatApp {
    channels {
        name
        recentMessages(latest: 50) {
            timestamp
            content
            sender {
                fullName
                imageUrl
            }
            replyTo {
                content
                sender {
                    fullName
                }
            }
        }
    }
}
```

```json
{
  "data": {
    "channels": [
      {
        "name": "#general",
        "recentMessages": [
          {
            "timestamp": 1693143014,
            "content": "Hey! How are y'all doing?",
            "sender": {"fullName": "Aaliyah", "imageUrl": "https://..."},
            "replyTo": null
          },
          {
            "timestamp": 1693143024,
            "content": "Great! And you?",
            "sender": {"fullName": "Caleb", "imageUrl": "https://..."},
            "replyTo": {
              "content": "Hey! How are y'all doing?",
              "sender": {"fullName": "Aaliyah"}
            }
          }
        ]
      }
    ]
  }
}
```

GraphQL 有三个鲜明的工程取舍：
1. **接受响应冗余，换前端渲染极简**：Aaliyah 的姓名在消息体和 `replyTo` 里重复了，同一个发送者发了多条消息，姓名和头像 URL 就会在每条消息里重复。若只返回一个被回复消息 ID，万一原消息不在最近 50 条里，前端还得补发请求；直接按树形展开，前端拿到 JSON 就能直接画页面。
2. **受限于安全边界**：因为查询直接来自外部不可信的客户端，**GraphQL 刻意砍掉了高风险操作**：不支持递归查询（Cypher、SPARQL、SQL、Datalog 都能写），也不能临时乱写任意过滤和连接条件（只能用服务端 schema 明确暴露出的连接），以防恶意查询拖垮服务器发动拒绝服务攻击（DoS）。
3. **背后怎么存都行**：服务端照样可以规范化存在关系数据库、文档库或图数据库里，甚至通过网关转调内部的 [[rest|REST]] 或 [[grpc|gRPC]] 微服务（见[第 5 章](#/ch5)），顺带接管鉴权、限流和性能优化。

## 事件溯源与 CQRS {#sec_datamodels_events}

前面聊的模型，全都是“按写入时的样子去查询”。但业务一旦复杂起来，几乎不存在哪一种表结构或文档结构能同时让写入简单、所有花式查询又都快。**干脆把写和读彻底拆开：用一套最顺手的结构只管写，再从里面派生出好几套各自优化的读视图。**

只管写、不操心怎么查，最简单直观的结构就是仅追加的[[log|事件日志]]（event log）：每发生一件事，打包成一个带时间戳的自包含事件（比如 JSON），追加写到日志末尾。日志里的事件具备[[immutability|不可变性]]（immutable）：永远不修改、不删除，状态要反悔或变更，后面再追加一条新事件覆盖效力即可。

看一个会议票务系统的例子（图 3-8）：个人参会者刷卡报名，企业团体批量占座开发票后再挨个分名额，演讲者和赞助商要预留席位，有人退票，主办方半路还可能换场地调容量。如果只靠几张状态表原地 `UPDATE`，光是精准算出“现在到底还剩多少空座”就够写一锅极易出错的查询。

{{fig 3-8 | 左边是不可变事件日志（创建会议、开放报名、预留 3 座、确认付款、取消预订），右边从中派生出“客户预订确认 JSON”和“主办方容量监控曲线”两个物化视图}}

换成图 3-8 的做法：每次状态变化先落成一条事件追加到日志，再同步更新右边多个[[materialized-view|物化视图]]（materialized view，也叫投影 projection 或读模型 read model）。比如一个组装好客户预订确认页需要的 JSON，一个实时画主办方剩余容量折线图，第三个直接导出制作胸牌的打印文件。

- **[[event-sourcing|事件溯源]]（event sourcing）**：把不可变事件日志当成唯一权威数据源，用事件记录每一次状态改变。
- **[[cqrs|CQRS]]（Command Query Responsibility Segregation，命令查询职责分离）**：读写分离架构，从针对写入优化的模型里派生出独立、针对查询优化的读模型。

这两个词来自领域驱动设计（DDD）社区，底层思想与分布式系统里的[[state-machine-replication|状态机复制]]（见[使用共享日志](#/ch10/sec_consistency_smr)）同源。

写入时要注意**命令（command）**和**事件（event）**的区别：用户点“预订 3 个座位”发来的是**命令**，必须先经过校验（比如检查确实还有 3 个空位）；校验通过并执行后，它才变成已经发生的客观事实，记成一条过去时命名的**事件**（例如 `seats_reserved`）。即使用户日后退票，他“曾经预订过”这个事实依然存在，退票是后面新追加的一条 `booking_cancelled`。**消费事件日志来更新物化视图的组件，绝不允许拒绝事件。**

它和星型模式事实表都记录过去发生的事件，但有两点不同：事实表每行结构相同且行间无序；事件溯源允许混存字段迥异的多种事件，而且**顺序决定一切**（先订后退和先退后订结果截然不同）。

事件溯源与 CQRS 带来的六大好处：
1. **写明“为什么”**：看 `booking_cancelled` 比盯着三条表操作日志（`bookings` 改 `active=false`、`seat_assignments` 删 3 行、`payments` 插一行退款）直观太多。
2. **可重复推导、好修 Bug**：物化视图的代码写错了？直接删掉视图，修好代码把历史事件从头按顺序重放一遍即可，排障也能反复重跑复现。
3. **一个数据源喂多个专用引擎**：各个视图完全可以落在最适合自己的数据库甚至纯内存里（只要重启能从日志重算），各自做最激进的反规范化。
4. **演进新功能成本极低**：业务突然要加新报表，或要在“有人退票时自动通知候补名单”，只管新增一个消费既有事件流的视图或处理器，或者扩充新事件类型、给旧事件类型加字段（老事件原封不动）。
5. **减少不可逆破坏**：误写入错事件还能剔除后重算视图，比原地 `UPDATE/DELETE` 覆盖掉历史安全得多，提升了[[evolvability|可演化性]]（见[可演化性：让变化更容易](#/ch2/sec_introduction_evolvability)）。
6. **自带审计日志**：受强监管行业求之不得的完整操作留痕。

但它也有三个绕不开的麻烦：
1. **外部依赖破坏[[determinism|确定性]]**：假设某个视图需要按实时汇率换算价格，日后换一天重新计算物化视图时如果去调当天的汇率 API，算出来的结果就可能不同。必须把当时的汇率直接写进事件里，或者按事件时间戳查确定性的历史汇率库。
2. **[[gdpr|GDPR]] 等删除个人数据要求与“不可变”打架**：如果按单个用户拆日志，删掉该用户的整条日志还算好办；一旦一条事件牵涉多个用户就非常棘手。只能尝试把个人敏感字段外置，或用单独密钥加密、删数据时销毁密钥，但这会让按需重算视图变复杂。
3. **外部副作用防重放**：如果消费事件时会发确认邮件或调第三方支付，重建视图重放历史事件时千万不能把邮件又给用户重发一遍。

落地工具上，任何数据库都能攒事件日志，也有 EventStoreDB、基于 PostgreSQL 的 MartenDB、Axon Framework 这类专用工具，或者直接用 Apache Kafka 加[[stream-processing|流处理]]维护视图（见[变更数据捕获与事件溯源](#/ch12/sec_stream_event_sourcing)）。核心硬前提只有一条：**所有物化视图必须严格按事件在日志里出现的顺序处理**（在分布式系统里把顺序稳住并不容易，见[第 10 章](#/ch10)）。

## 数据框、矩阵与数组 {#sec_datamodels_dataframes}

前面讲的模型主要覆盖业务系统（OLTP）和传统报表分析（OLAP）。一到机器学习、科学计算和数据探索领域，最趁手的往往既不是关系表也不是 JSON，而是[[dataframe|数据框]]（dataframe）以及矩阵、多维数值数组。

R 语言、Python 的 pandas、Apache Spark、ArcticDB、Dask 都提供数据框抽象。乍看之下，数据框很像关系表或电子表格，也支持过滤、分组聚合、行级函数映射和连接（数据框里常叫 `merge`）。

但操作哲学跟 SQL 完全不同：
- **不用声明式 SQL**，而是由数据科学家在本机私有的数据副本上，通过一连串命令式 API 调用一步步清洗、“整理（wrangle）”数据，直到形状顺眼为止（成果之后再分享给他人）。
- **核心任务之一是把表变成矩阵**：很多机器学习算法吃的是线性代数矩阵。如图 3-9 所示，左边是一张记录 `(user_id, movie_id, rating, date)` 的关系表（评分 1 到 5 分），右边转换成以用户为行、电影为列的稀疏评分矩阵（类似电子表格里的数据透视表）。矩阵可能有成千上万列，不太适合放在关系数据库里，但数据框和 NumPy 这类支持稀疏数组的库处理起来毫不费力。

{{fig 3-9 | 左边是 4 列的 movie_ratings 关系表，右边透视成以用户为行、电影编号为列、大量单元格留空的稀疏评分矩阵}}

矩阵里只能放数字，非数值列得先编码：
- 日期或时间缩放到某个合理区间的浮点数；
- 有限离散枚举值（如电影类型）用**独热编码（one-hot encoding）**拆成多列（“喜剧”“剧情”“恐怖”各占一列，命中填 1，否则填 0，天然兼容一部电影同时属于多个标签）。

变身成数值矩阵后，就能直接喂给线性代数运算做电影推荐等模型训练。此外，科学界常用专门的**数组数据库（array database）**（如 TileDB）存规则网格上的地理空间栅格、医学影像和天文观测多维大数组；金融界则常用数据框处理资产价格和逐笔成交的**时间序列数据**。

## 总结 {#summary}

这一章快速扫了一遍主流数据模型和查询语言各自的地盘：

- **[[relational-model]]**：历经半个多世纪依然稳健，在数据仓库、商业分析和通用结构化场景里难以替代。
- **[[document-model]]**：专治自包含的 JSON 树状结构，文档之间几乎没有交叉关联。
- **[[graph-data-model]]**：专治多对多关系稠密交织、需要多跳递归查询的场景，配合 Cypher、SPARQL 或 Datalog 表达能力极强。
- **[[dataframe]]**：打破关系表列数限制，成为数据库通往多维数组、机器学习和科学计算的桥梁。

模型之间能在一定限度内互相模拟（比如用两张关系表存属性图），但代价是查询别扭得要命（4 行 Cypher 对应 31 行 `WITH RECURSIVE` SQL）。这正是各种专用数据库层出不穷的原因。与此同时，各家也在向相邻领域融合：关系库内置了 JSON 列和图标准推进，文档库补上了连接与二级索引。

在读写需求打架的复杂业务里，**[[event-sourcing]] + [[cqrs]]** 给出了一条新路：写路径只往不可变日志里追加事件，保留清晰语义与审计留痕；读路径按需派生多个物化视图，各自做最合适的模型和反规范化。

非关系型模型普遍偏向隐式的**读时模式**，让应用更容易跟着需求改；关系模型偏向明确的**写时模式**，在写入一刻就把关数据结构。代码其实总假定数据有结构，区别只在于约束写在哪里、什么时候检查。

当然，现实中的数据模型远不止这几种，书里提三个各有专精的例子：
- **基因组序列相似性搜索**：GenBank 这类专用库专门在海量长 DNA 字符串里做近似匹配，常规数据库应付不来。
- **复式记账账本**：金融核心系统可以用关系表模拟，也有 TigerBeetle 这样把复式记账直接做进内核的账本数据库，以及基于分布式账本的加密货币与区块链。
- **[[full-text-search|全文检索]]与向量搜索**：常与数据库搭配使用，属于信息检索的专门领域，将在[全文检索](#/ch4/sec_storage_full_text)探讨。

本章讲的是“数据在接口层长什么样、怎么查”，下一章[第 4 章](#/ch4)换到存储引擎的视角，看数据库到底怎么在磁盘和内存里**实现**这些模型。
