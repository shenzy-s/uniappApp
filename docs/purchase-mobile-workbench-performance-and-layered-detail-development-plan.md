# 采购工作台移动端性能与分层详情开发方案

> 文档状态：已实施（代码与自动化验证完成；真机/灰度需在目标环境执行）  
> 编制日期：2026-09-10  
> 适用范围：`uniappApp`、`management-system/ruoyi-fastapi-backend/agent/frontend`、`management-system/ruoyi-fastapi-backend/agent/backend`

## 1. 文档目的

本文用于指导采购工作台在 Web 与小程序之间统一数据口径，并解决小程序数据量大、首屏渲染卡顿、折叠层级和状态表达不清的问题。

最终采用“列表保留三层折叠，采购订单详情使用委外式底部 Sheet”的混合方案，不把每一层都拆成独立页面：

```text
采购工作台单页
  模具项目
    -> 设计订单
      -> 采购订单摘要

点击采购订单摘要
  -> 打开底部详情 Sheet
    -> 概览
    -> 物料明细（按需加载）
    -> 供应商与报价（按需加载）
    -> 履约进度（按需加载）
```

本方案需要同时达到以下目标：

1. Web 与移动端使用相同的数据源、权限范围、层级键和统计口径。
2. 小程序首屏只接收并渲染项目摘要，不下载大数组。
3. 保留用户熟悉的三层业务关系，但默认全部收起，控制同屏节点数量。
4. 采购订单使用唯一、准确的业务状态；父级只显示状态分布和最紧急下一步。
5. 详情数据和操作按需进入 Sheet，避免折叠树持有大量响应式对象。
6. 轮询只更新轻量摘要，不打断展开、滚动、输入和详情操作。

## 2. 现状与问题

### 2.1 当前实现

移动端采购页面当前通过 `/api/procurement/purchase-orders` 拉取采购订单，固定每页 `100` 条，并在前端完成分组、树构建、详情渲染和报价详情加载。页面还以 `10` 秒为间隔刷新采购工作台。

Web 采购工作台已调用 `/api/procurement/purchase-todo-context`，并按以下层级组织数据：

```text
模具号 -> 设计订单/采购申请 -> 采购订单 -> 物料组/明细
```

当前相关代码位置：

| 范围 | 文件 | 当前职责/问题 |
|---|---|---|
| 移动端页面 | `uniappApp/pages/purchase/aiConversation/index.vue` | `pageSize: 100`、10 秒轮询、页面内分组和大对象渲染 |
| 移动端 API | `uniappApp/api/purchase/aiWorkbench.js` | 调用 `/purchase-orders`，部分方法固定 `purchase_user` |
| Web 树模型 | `agent/frontend/src/modules/procurement/workbench/purchaseWorkbenchDesignOrderModel.ts` | 项目、设计订单、采购订单聚合逻辑 |
| Web 状态模型 | `agent/frontend/src/modules/procurement/workbench/purchaseWorkbenchStatusModel.ts` | 状态映射、父级聚合、风险优先级 |
| Web API | `agent/frontend/src/lib/api.ts` | 调用 `/api/procurement/purchase-todo-context` |
| 后端路由 | `agent/backend/app/routers/procurement_orders.py` | 采购订单列表、待办上下文、订单详情入口 |
| 后端组装 | `agent/backend/app/modules/procurement/api_context.py` | 组装 ERP 订单、明细、报价、履约等数据 |
| 委外参考 | `uniappApp/components/entrust/OutsourceBuyerQuoteSheet.vue` 等 | 轻量列表 + 底部 Sheet 的交互方式 |

### 2.2 小程序卡顿的主要原因

卡顿不是单纯由“记录条数”造成，而是以下因素叠加：

1. 首屏一次请求 100 条订单，每条订单可能包含 `details`、`candidateSuppliers`、`deliveries`、`shipments` 等数组。
2. 大对象进入 Vue 响应式系统后，计算属性、分组和模板更新成本明显高于 Web 浏览器。
3. 三层折叠中直接保留和渲染明细，节点数量会按“订单数 x 物料数”放大。
4. 10 秒轮询会重复请求、重新聚合、替换整棵树，并触发小程序视图层通信。
5. 页面刷新还会加载已展开节点的报价详情，轮询成本随展开数量继续增加。
6. 小程序 JS 线程、逻辑层与视图层通信、设备性能上限均低于桌面 Web，因此相同数据量在 Web 不明显，在小程序会形成操作延迟。

### 2.3 数据对不上的主要风险

1. Web 和移动端调用的接口不同。
2. 移动端 API 固定 `purchase_user`，可能与当前登录角色、材料权限范围不一致。
3. 两端分组键、模具号提取、设计订单识别或去重规则不一致。
4. “订单数”可能被分别解释为原始行数、采购申请数、采购订单数、物料组数或物料明细数。
5. 如果先按采购订单分页，再在前端聚合项目，同一个模具项目可能被拆到不同页，项目数量和状态摘要都会失真。
6. 父级使用一个子订单状态作为自身状态，会掩盖同一项目下其他订单的状态。

## 3. 范围与非目标

### 3.1 本次必须实现

1. 移动端采购工作台改用 `/api/procurement/purchase-todo-context`。
2. 服务端提供以“模具项目”为分页单位的摘要视图。
3. Web 与移动端统一项目树键、状态字典、数量字段和聚合规则。
4. 移动端保留单页三层折叠，采购订单详情改为底部 Sheet。
5. 物料、供应商、报价和履约记录按 Tab 延迟加载。
6. 轮询调整为 30 到 60 秒，只更新摘要。
7. 根据当前登录角色和后端权限过滤数据，不在 API 封装中固定角色。
8. 增加性能基线、自动化契约测试、真机测试、灰度和回滚开关。

### 3.2 本次不做

1. 不将模具、设计订单、采购订单分别做成多层独立页面。
2. 不重写采购业务流程、审批流程或 ERP 状态机。
3. 不在移动端重新推断后端未返回的业务状态。
4. 不一次性替换 Web 现有交互布局；Web 仍保留主从视图。
5. 不在首屏预加载所有订单的详情、报价或履约数据。

## 4. 总体设计

### 4.1 页面交互模型

```text
工作台首屏
  筛选/搜索
  数量摘要
  项目摘要分页列表（默认全部收起）
    模具项目行
      展开后：设计订单摘要列表
        设计订单行
          展开后：采购订单摘要卡片
            点击：采购订单详情 Sheet
```

交互约束：

- 默认不展开第一个模具。
- 同一时间只展开一个模具项目。
- 同一时间只展开一个设计订单。
- 收起项目时释放该项目下非必要的子级响应式数据。
- 点击模具后才请求设计订单摘要。
- 点击设计订单后才请求采购订单摘要。
- 点击采购订单后才打开详情 Sheet。
- Sheet 内只有“概览”可直接使用订单摘要；其他 Tab 首次进入时请求。
- 返回列表后保留滚动位置、筛选条件和折叠状态。

### 4.2 数据加载链路

```text
进入页面
  -> GET purchase-todo-context?view=summary&pageNum=1&pageSize=20

展开模具
  -> GET purchase-todo-context?view=design-orders&projectKey=...

展开设计订单
  -> GET purchase-todo-context?view=orders&projectKey=...&designOrderKey=...

点击采购订单
  -> 使用订单摘要立即打开 Sheet 的“概览”

切换物料明细
  -> GET purchase-orders/{id}/details

切换供应商与报价
  -> GET purchase-orders/{id}/quotes

切换履约进度
  -> GET purchase-orders/{id}/fulfillment
```

如果短期内无法拆出三个详情子接口，第一版可使用现有 `GET /purchase-orders/{id}`，但必须增加 `view` 或 `include` 参数，使每个 Tab 只返回自己的字段。不得让每个 Tab 都下载完整订单对象。

### 4.3 聚合逻辑唯一来源

目标不是在移动端再写一套近似分组规则，而是让层级关系由统一契约输出：

1. 后端输出稳定的 `projectKey`、`designOrderKey`、`purchaseOrderKey` 和父子关系。
2. 现有 Web 聚合逻辑作为迁移基线，模具号拆分、设计订单回退规则、手工派单嵌套和状态优先级不得丢失。
3. 抽取与框架无关的测试样本，同一批原始订单必须在后端、Web 和移动端得到相同树结构和统计结果。
4. 最终由后端完成项目摘要聚合和项目级分页，Web 与移动端只消费结果，不各自通过文本正则重新决定父子关系。
5. 迁移期间 Web 可保留旧聚合模型做结果对照；一致后再切换到后端摘要结构。

## 5. 统一数据模型

### 5.1 层级键

所有键必须由后端返回，前端不得使用展示名称作为唯一标识：

| 层级 | 稳定字段 | 展示字段 | 说明 |
|---|---|---|---|
| 模具项目 | `projectKey` | `moldNo`、`projectName` | 同一模具不能因名称变化拆组 |
| 设计订单/采购申请 | `designOrderKey` | `requestNo`、`designOrderName` | 缺少设计单时返回明确的占位键 |
| 采购订单 | `purchaseOrderKey` | `purchaseOrderNo` | 对应唯一 ERP 业务单据 |
| 物料组 | `materialGroupKey` | `materialCategoryLabel` | 不用数组下标作为 key |
| 物料明细 | `detailKey` | `materialCode`、`materialName` | 对应唯一明细行 |

占位键示例：

```text
projectKey = mold:M260132
designOrderKey = request:PR20260910001
designOrderKey = request:unlinked:{stable-source-id}
purchaseOrderKey = po:PO20260910008
```

禁止使用 `未关联设计订单` 这一展示文案本身作为全局唯一键。

### 5.2 数量字段规范

页面和接口必须明确区分以下数量，不再统一显示成“订单数”：

| 字段 | 中文名称 | 统计对象 | 去重规则 |
|---|---|---|---|
| `rawRecordCount` | 原始订单记录数 | ERP 查询返回的原始执行记录 | 按原始记录稳定 ID |
| `purchaseRequestCount` | 采购申请数/设计订单数 | 采购申请或设计订单 | 按 `designOrderKey` |
| `purchaseOrderCount` | 采购订单数 | 正式采购订单 | 按 `purchaseOrderKey` |
| `moldProjectCount` | 模具项目数 | 顶层模具项目 | 按 `projectKey` |
| `materialGroupCount` | 物料组数 | 归类后的物料组 | 按 `materialGroupKey` |
| `materialDetailCount` | 物料明细数 | ERP 物料明细行 | 按 `detailKey` |
| `actionableCount` | 当前用户可操作数 | 当前角色权限内可执行的待办 | 按可操作业务节点去重 |
| `riskCount` | 风险数 | 存在异常、逾期或人工处理标记的节点 | 按风险节点去重 |

要求：

- 全局统计基于完整筛选结果，不基于当前页数组长度。
- 项目统计基于该项目全部子节点，不基于当前已加载/已展开的子节点。
- `materialDetailCount` 即使明细数组未加载，也由后端统计字段提供。
- 页面文案必须带统计对象，例如“采购订单 8”“物料组 13”，不能只显示“共 8 条”。

### 5.3 状态模型

采购订单必须返回唯一业务状态：

```ts
type PurchaseOrderStatus = {
  code: string
  label: string
  tone: 'muted' | 'pending' | 'active' | 'accepting' | 'done' | 'danger'
  processStatus: string
  riskStatus: string | null
  nextAction: {
    code: string
    label: string
    priority: number
    actionable: boolean
  } | null
}
```

父级项目和设计订单不返回伪造的单一业务状态，而返回聚合摘要：

```ts
type ParentStatusSummary = {
  statusDistribution: Array<{
    code: string
    label: string
    count: number
    tone: string
  }>
  urgentNextAction: {
    code: string
    label: string
    count: number
    priority: number
  } | null
  riskCount: number
  overdueCount: number
}
```

父级显示规则：

1. 主文案显示“最紧急下一步”，例如“优先处理：待人工处理 2”。
2. 同时显示其他状态数量，例如“待报价 3、待审批 1、跟单中 5”。
3. 不允许把其中一个采购订单的“待报价”直接写成整个模具项目的状态。
4. 最紧急动作的优先级由统一状态模型计算，前端不按中文文案猜测。
5. 建议优先级基线为：异常/逾期 > 待人工处理 > 待拆单 > 待提交价格审批 > 待审批 > 待报价/比价 > 待接单 > 履约跟单 > 完成。
6. 最终优先级以业务确认后的状态字典为准，并通过契约测试固化。

## 6. 接口改造方案

### 6.1 兼容原则

现有 `/api/procurement/purchase-todo-context` 不直接做破坏性修改：

- 新增 `view` 参数；未传 `view` 时暂时保持旧响应，保证 Web 可独立灰度。
- 新增移动端功能优先使用 `view=summary|design-orders|orders`。
- 新接口字段只增不改；旧字段下线前必须确认 Web 与移动端均已迁移。
- 所有视图共用同一权限过滤、筛选条件、状态模型和层级键。

### 6.2 项目摘要接口

```http
GET /api/procurement/purchase-todo-context
  ?view=summary
  &pageNum=1
  &pageSize=20
  &todoOnly=true
  &keyword=
  &moldNo=
  &statuses=
```

分页单位必须是 `projectKey`，不能先分页采购订单再聚合项目。

建议响应：

```json
{
  "summary": {
    "rawRecordCount": 236,
    "purchaseRequestCount": 42,
    "purchaseOrderCount": 86,
    "moldProjectCount": 18,
    "materialGroupCount": 124,
    "materialDetailCount": 516,
    "actionableCount": 27,
    "riskCount": 4
  },
  "projects": [
    {
      "projectKey": "mold:M260132",
      "moldNo": "M260132",
      "projectName": "项目名称",
      "purchaseRequestCount": 3,
      "purchaseOrderCount": 7,
      "materialGroupCount": 12,
      "materialDetailCount": 41,
      "actionableCount": 4,
      "riskCount": 1,
      "statusSummary": {
        "statusDistribution": [],
        "urgentNextAction": null,
        "riskCount": 1,
        "overdueCount": 0
      },
      "updatedAt": "2026-09-10T10:00:00+08:00"
    }
  ],
  "page": {
    "pageNum": 1,
    "pageSize": 20,
    "total": 18,
    "hasMore": false
  },
  "version": "summary-version-or-etag"
}
```

禁止返回：

```text
details
splitGroups
candidateSuppliers
quotes
dispatches
messages
deliveries
shipments
assignments
```

### 6.3 设计订单摘要接口

```http
GET /api/procurement/purchase-todo-context
  ?view=design-orders
  &projectKey=mold:M260132
  &todoOnly=true
```

返回当前项目下的设计订单摘要，不返回采购订单完整对象：

```json
{
  "projectKey": "mold:M260132",
  "designOrders": [
    {
      "designOrderKey": "request:PR20260910001",
      "requestNo": "PR20260910001",
      "purchaseOrderCount": 3,
      "materialGroupCount": 6,
      "materialDetailCount": 18,
      "actionableCount": 2,
      "riskCount": 0,
      "statusSummary": {}
    }
  ]
}
```

### 6.4 采购订单摘要接口

```http
GET /api/procurement/purchase-todo-context
  ?view=orders
  &projectKey=mold:M260132
  &designOrderKey=request:PR20260910001
  &todoOnly=true
```

每个订单只返回卡片所需字段：

```json
{
  "projectKey": "mold:M260132",
  "designOrderKey": "request:PR20260910001",
  "orders": [
    {
      "purchaseOrderKey": "po:PO20260910008",
      "purchaseOrderId": "10008",
      "purchaseOrderNo": "PO20260910008",
      "supplierName": "供应商名称",
      "materialGroupCount": 2,
      "materialDetailCount": 8,
      "deliveryDate": "2026-09-20",
      "amount": 12800.0,
      "status": {},
      "updatedAt": "2026-09-10T10:00:00+08:00"
    }
  ]
}
```

### 6.5 订单详情接口

目标接口：

```http
GET /api/procurement/purchase-orders/{purchaseOrderId}?view=overview
GET /api/procurement/purchase-orders/{purchaseOrderId}/details
GET /api/procurement/purchase-orders/{purchaseOrderId}/quotes
GET /api/procurement/purchase-orders/{purchaseOrderId}/fulfillment
```

职责约束：

| 接口 | 允许返回 | 不应返回 |
|---|---|---|
| `view=overview` | 基本信息、唯一状态、金额、日期、责任人、下一步 | 明细、候选供应商、报价数组、发货数组 |
| `/details` | 物料组和物料明细 | 报价、发货、消息 |
| `/quotes` | 候选供应商、报价、审批结果、可执行动作 | 全量物料和履约记录 |
| `/fulfillment` | 交期、收货、发货、到货和异常轨迹 | 候选供应商、报价明细 |

写操作成功后只让对应 Tab 失效并刷新订单摘要，不重新加载整页树。

### 6.6 登录角色与权限

移动端 API 方法改为接收当前角色：

```js
listPurchaseTodoContext(params, { activeRoleKey, timeout })
getPurchaseOrderDetails(id, { activeRoleKey })
```

页面调用时使用已登录会话中的 `roleKey.value`。API 封装不得固定：

```js
activeRoleKey: 'purchase_user'
```

后端仍是权限最终裁决方：

- 根据登录用户、`active_role_key` 和 ERP 用户上下文确定可见范围。
- 材料采购员继续应用 `procurement_scopes` 和 `owner_buyer_id`。
- 请求头中的角色只用于声明当前驻留角色，不能扩大用户实际权限。
- Web 与移动端同账号、同角色、同筛选条件时，摘要数量必须一致。

## 7. 移动端组件设计

建议从当前大页面中拆出以下组件：

```text
components/purchase/workbench/
├── PurchaseTodoSummaryPanel.vue
├── PurchaseTodoMetrics.vue
├── PurchaseTodoProjectRow.vue
├── PurchaseTodoDesignOrderRow.vue
├── PurchaseTodoOrderSummaryCard.vue
├── PurchaseTodoDetailSheet.vue
├── PurchaseTodoOverviewTab.vue
├── PurchaseTodoMaterialsTab.vue
├── PurchaseTodoQuotesTab.vue
└── PurchaseTodoFulfillmentTab.vue

utils/purchase/
├── purchaseWorkbenchContract.js
├── purchaseWorkbenchState.js
└── purchaseWorkbenchCache.js
```

职责边界：

| 组件/模块 | 职责 |
|---|---|
| `SummaryPanel` | 搜索、分页、项目列表、摘要轮询 |
| `Metrics` | 显示明确命名的全局数量 |
| `ProjectRow` | 项目摘要及展开入口，不持有订单详情 |
| `DesignOrderRow` | 设计订单状态分布及展开入口 |
| `OrderSummaryCard` | 唯一订单状态、关键日期、数量和详情入口 |
| `DetailSheet` | Sheet 生命周期、Tab 切换、订单级刷新 |
| 各 Tab | 独立请求、loading、error、retry 和业务操作 |
| `Contract` | 字段归一化和兼容旧响应，不做网络请求 |
| `State` | 展开键、请求序号、局部合并和状态保持 |
| `Cache` | 订单 Tab 缓存、TTL 和清理策略 |

详情 Sheet 参考委外组件的交互模式，但不要直接把委外业务字段硬塞进采购订单组件。可复用 Sheet 容器的高度、安全区、标题栏、关闭方式、loading/error/retry 模式。

## 8. 状态管理、懒加载与缓存

### 8.1 页面状态最小化

列表状态仅保存：

```js
{
  summary,
  projects,
  page,
  filters,
  expandedProjectKey,
  expandedDesignOrderKey,
  designOrdersByProject,
  ordersByDesignOrder,
  selectedPurchaseOrderKey
}
```

订单详情数组不得挂在每个项目树节点下。

### 8.2 Tab 状态

每个 Tab 独立维护：

```js
{
  loaded: false,
  loading: false,
  error: '',
  data: null,
  loadedAt: 0,
  requestId: 0
}
```

规则：

- 首次进入 Tab 才请求。
- 重复切换使用缓存，不重复请求。
- 提交报价后只失效 `quotes` 和订单摘要。
- 履约操作后只失效 `fulfillment` 和订单摘要。
- 关闭 Sheet 时清理超大数组；常用订单最多缓存 3 到 5 个，TTL 建议 2 分钟。
- 请求失败保留其他 Tab 数据，并在当前 Tab 提供重试。
- 使用递增 `requestId` 或 AbortController，旧响应不得覆盖新订单数据。

### 8.3 局部更新

轮询返回新摘要后按稳定键合并：

```text
projectKey -> 更新项目数量和 statusSummary
designOrderKey -> 仅在已加载时更新摘要
purchaseOrderKey -> 仅在已加载时更新状态和关键字段
```

不得直接用新响应替换包含折叠状态、详情缓存和表单输入的完整对象。

## 9. 轮询策略

默认建议 `45` 秒，可配置范围 `30` 到 `60` 秒：

1. 页面进入前台时立即刷新一次摘要。
2. 页面隐藏、切换到聊天模式或离开路由时停止轮询。
3. 页面回到前台时恢复，并先执行一次摘要刷新。
4. 上一次请求未完成时跳过本次轮询，禁止并发堆积。
5. 搜索输入防抖期间不轮询；新搜索提交后从第 1 页加载。
6. Sheet 打开时可以继续更新列表摘要，但不得自动刷新详情 Tab 和表单。
7. 服务端支持时优先使用 `ETag/If-None-Match` 或 `version`，无变化时返回 `304` 或空增量。
8. 连续失败采用 45、90、180 秒退避；手动刷新成功后恢复默认间隔。
9. 轮询失败时保留当前数据并提示“刷新失败”，不清空列表。

## 10. 分阶段实施计划

阶段按依赖顺序执行。每一阶段应单独提交、单独验证，禁止等全部开发结束后一次联调。

### 阶段 0：基线、样本和开关

目标：在改造前获得可比较数据，并准备无风险切换能力。

任务：

- [ ] 准备小、中、大三组测试账号或筛选样本，覆盖 10、100、500+ 采购订单。
- [ ] 记录同账号、同角色、同筛选条件下 Web 与移动端的七类数量。
- [ ] 记录首屏接口耗时、响应 JSON 大小、首屏渲染耗时和可操作时间。
- [ ] 记录展开项目、展开设计订单、打开订单、切换详情 Tab 的耗时。
- [ ] 记录 10 分钟内请求次数和传输总量。
- [ ] 确认页面隐藏、路由离开后是否仍发起轮询。
- [ ] 保存一组脱敏原始订单 Fixture 和 Web 当前聚合结果作为金标样本。
- [x] 增加 `purchaseWorkbenchSummaryV2` 功能开关，支持新旧方案切换。

建议埋点：

```text
purchase_workbench_summary_request
purchase_workbench_first_render
purchase_project_expand
purchase_design_order_expand
purchase_order_sheet_open
purchase_order_tab_load
purchase_workbench_poll
```

完成标准：

- 有一份改造前基线报告。
- 能稳定复现大数据账号的卡顿。
- 已保存可重复运行的聚合金标样本。
- 功能开关默认关闭，不影响生产现有行为。

### 阶段 1：后端摘要视图与项目分页

目标：建立轻量、权限正确、以项目为分页单位的数据入口。

主要文件：

```text
management-system/ruoyi-fastapi-backend/agent/backend/app/routers/procurement_orders.py
management-system/ruoyi-fastapi-backend/agent/backend/app/modules/procurement/api_context.py
```

任务：

- [x] 为 `purchase-todo-context` 增加 `view`、`projectKey`、`designOrderKey` 参数。
- [x] 实现 `summary`、`design-orders`、`orders` 三种轻量投影。
- [x] 将分页移动到项目聚合之后，`page.total` 表示项目总数。
- [x] 返回所有统一层级键和明确数量字段。
- [x] 从摘要响应中移除大数组和不必要文本字段。
- [ ] 复用现有 ERP 权限范围、当前登录角色和材料采购员过滤。
- [x] 增加查询耗时、结果行数和序列化字节数日志。
- [x] 保留未传 `view` 时的旧响应。

测试：

- [ ] 同一项目包含超过一页订单时，项目不能被拆页。
- [ ] 角色不同但账号相同时，返回范围符合角色权限。
- [ ] `summary` JSON 中不存在禁止的大数组字段。
- [ ] 全局统计不随 `pageSize` 变化。
- [ ] 搜索、模具号、状态、材料类别过滤在三个视图中保持一致。

完成标准：

- `view=summary&pageSize=20` 可独立联调。
- 大样本响应体相比现状至少减少 70%。
- 新视图不改变旧 Web 调用结果。

### 阶段 2：统一树契约与状态口径

目标：消除 Web、后端、移动端各自分组和计数造成的差异。

主要参考文件：

```text
agent/frontend/src/modules/procurement/workbench/purchaseWorkbenchDesignOrderModel.ts
agent/frontend/src/modules/procurement/workbench/purchaseWorkbenchStatusModel.ts
agent/frontend/src/modules/procurement/workbench/purchaseWorkbenchTreeModel.ts
```

任务：

- [ ] 列出 Web 当前所有模具号、设计订单、手工派单和缺失字段回退规则。
- [ ] 将这些规则落实到后端稳定键与父子关系输出中。
- [ ] 建立七类数量字段的数据字典。
- [ ] 建立采购订单唯一状态字典和 `nextAction.priority` 字典。
- [ ] 建立父级 `statusDistribution`、`urgentNextAction` 聚合规则。
- [ ] 使用阶段 0 金标 Fixture 对比新旧树结果。
- [ ] 为异常数据补充样本：无模具号、无设计单、重复订单号、手工派单、混合状态、已完成订单。

完成标准：

- 同一 Fixture 在新后端与 Web 当前模型中的层级结构一致。
- Web 与移动端不再自行通过展示文案决定父子关系。
- 产品/业务确认数量名称和状态优先级。

### 阶段 3：移动端接入摘要与三层折叠

目标：首屏只显示项目摘要，保留单页三层关系。

主要文件：

```text
uniappApp/api/purchase/aiWorkbench.js
uniappApp/pages/purchase/aiConversation/index.vue
uniappApp/components/purchase/workbench/*.vue
uniappApp/utils/purchase/*.js
```

任务：

- [x] 新增 `listPurchaseTodoContext`，调用 `/api/procurement/purchase-todo-context`。
- [x] API 方法通过 options 接收当前 `activeRoleKey`，删除相关固定 `purchase_user`。
- [x] 首屏 `pageSize` 改为 10 到 20 个项目，默认建议 20。
- [ ] 显示七类数量中的业务相关项，文案明确统计对象。
- [x] 实现项目摘要分页和加载更多。
- [x] 默认全部收起，同时只允许一个项目、一个设计订单展开。
- [x] 展开项目时加载设计订单摘要；展开设计订单时加载采购订单摘要。
- [x] 列表中只显示采购订单摘要，不渲染物料明细和报价数组。
- [x] 搜索和筛选变化后清空子级缓存并从第 1 页加载。
- [x] 展开失败只影响当前节点，提供行内重试。

完成标准：

- 首屏网络响应不含详情大数组。
- 未点击项目时不请求设计订单和采购订单数据。
- 未点击设计订单时不请求采购订单摘要。
- 100+ 订单账号进入页面后可立即滚动和点击。
- 加载下一页不会改变已显示项目顺序或重复项目。

### 阶段 4：采购订单详情 Sheet

目标：采购订单详情复用委外式交互，不增加页面层级。

主要参考：

```text
uniappApp/components/entrust/OutsourceBuyerQuoteSheet.vue
uniappApp/components/entrust/OutsourceFinalPriceSheet.vue
uniappApp/pages/purchase/aiConversation/index.vue 中现有 purchaseTodoDetailPopup
```

任务：

- [x] 抽出 `PurchaseTodoDetailSheet.vue`，替换页面内耦合的详情模板。
- [ ] Sheet 高度建议 88vh，保留安全区、固定标题和固定关闭入口。
- [ ] 打开时先用采购订单摘要渲染概览骨架，不等待全部详情。
- [x] 增加“概览、物料明细、供应商与报价、履约进度”Tab。
- [ ] 业务操作放在所属 Tab 内，提交期间锁定按钮，禁止重复提交。
- [x] 关闭 Sheet 不触发整页重新加载。
- [ ] 操作成功后局部更新订单摘要和父级数量/状态分布。

完成标准：

- 点击采购订单只打开一个 Sheet，不进入新页面。
- Sheet 打开不引起列表重排或滚动位置跳动。
- 概览能在 300ms 内显示摘要骨架；完整数据有明确 loading。
- 小程序返回手势/关闭按钮行为一致，无多层页面返回负担。

### 阶段 5：详情接口拆分与 Tab 懒加载

目标：物料、报价、供应商和履约数据只在真正查看时下载。

任务：

- [x] 后端实现 overview、details、quotes、fulfillment 轻量投影或子接口。
- [x] 移动端为每个 Tab 建立独立 API 方法和状态。
- [x] 每个 Tab 首次进入时加载，成功后按订单 ID 缓存。
- [x] 每个 Tab 独立展示 loading、empty、error、retry。
- [x] 切换订单时使用请求序号，阻止上一个订单的迟到响应覆盖当前订单。
- [ ] 报价、供应商和履约操作完成后只刷新受影响 Tab。
- [x] 设置缓存数量和 TTL，关闭 Sheet 后释放超大数组。

完成标准：

- 未进入某 Tab 时，网络面板中不存在该 Tab 的请求。
- 单个 Tab 失败不影响其他 Tab 和列表。
- 快速连续打开不同订单不会串数据。
- 物料、报价、履约操作行为与改造前一致。

### 阶段 6：轮询、缓存和局部合并

目标：后台更新可见，但不再周期性重建大对象。

任务：

- [x] 将刷新间隔从 10 秒改为默认 45 秒，并支持配置 30 到 60 秒。
- [x] 轮询只调用 `view=summary`，不刷新详情和已加载大数组。
- [x] 页面隐藏或离开时停止，恢复显示时立即刷新一次。
- [x] 禁止重复请求；超时和连续失败执行指数退避。
- [x] 按 `projectKey` 局部合并状态和数量，不替换整棵树。
- [ ] 保持展开键、滚动位置、Sheet、Tab、表单输入和操作中状态。
- [ ] 可用时接入 `version`/ETag，减少无变化响应。

完成标准：

- 10 分钟空闲期间摘要请求不超过 14 次（默认 45 秒时）。
- 页面后台停留期间不发采购工作台轮询。
- 轮询不导致折叠关闭、滚动跳动、表单丢失或详情闪烁。
- 轮询期间主线程长任务和内存占用明显低于基线。

### 阶段 7：Web 对齐、回归、灰度和上线

目标：确认两端一致并安全切换默认方案。

任务：

- [ ] Web 接入或旁路校验新摘要契约，比较树、数量和状态。
- [ ] 执行同账号、同角色、同筛选条件的 Web/移动端对账。
- [ ] 执行后端接口测试、前端单元测试、小程序自动化和真机测试。
- [ ] 验证采购员、采购经理、材料范围受限采购员等角色。
- [ ] 验证弱网、超时、重复点击、页面切后台、快速切订单。
- [ ] 先对测试账号开启开关，再按用户比例灰度。
- [ ] 观察错误率、P95 耗时、响应大小、Sheet 加载成功率和用户操作耗时。
- [ ] 指标稳定后默认开启 V2；至少保留一个发布周期的回滚开关。

完成标准：

- 两端七类数量在相同条件下完全一致。
- 同一采购订单的状态、下一步和可执行操作一致。
- 性能指标达到第 11 节目标。
- 核心采购操作回归通过，无权限扩大和数据串单。

## 11. 性能验收指标

以下指标以阶段 0 的大数据测试账号为基准：

| 指标 | 验收目标 |
|---|---|
| 首屏摘要响应体 | 比当前减少至少 70%，建议控制在 200 KB 以内 |
| 首屏项目数 | 默认不超过 20 个 |
| 首屏渲染 | 常规网络和主流真机下 1.5 秒内可操作 |
| 项目展开 | 缓存命中 100ms 内；首次请求有即时 loading |
| 设计订单展开 | 缓存命中 100ms 内；首次请求有即时 loading |
| Sheet 打开 | 300ms 内显示摘要/骨架，不等待大数组 |
| 单个详情 Tab | P95 低于 1 秒；超过时持续显示明确 loading |
| 轮询间隔 | 默认 45 秒，不低于 30 秒 |
| 页面后台请求 | 0 次采购工作台轮询 |
| 长任务 | 关键操作不出现持续 200ms 以上的 JS 阻塞 |
| 数据一致性 | Web 与移动端核心数量、状态一致率 100% |

具体时间阈值应在测试环境、生产网络和目标最低配置手机上分别记录，不能只以开发工具结果验收。

## 12. 测试方案

### 12.1 后端接口测试

- 项目分页不会拆分同一 `projectKey`。
- `page.total`、`moldProjectCount` 与分页项目口径一致。
- 七类数量在分页大小变化时保持正确。
- 摘要不包含禁止数组。
- 缺失模具号、缺失设计订单和重复 ERP 行能得到稳定键。
- 不同角色、材料范围和 owner 过滤正确。
- 多状态项目返回完整分布和正确的最紧急下一步。
- 未传 `view` 时旧接口兼容。

### 12.2 聚合契约测试

对固定 Fixture 断言：

```text
原始记录 -> 项目键 -> 设计订单键 -> 采购订单键 -> 物料组键
```

至少覆盖：

- 一个模具、多个设计订单、多个采购订单。
- 一个设计订单下采购订单状态不同。
- 同一采购订单包含多个物料组。
- 采购订单跨旧分页边界。
- 手工派单和派生执行单。
- 无设计订单关联和字段缺失。
- 异常、逾期、待审批、待报价、履约中、已完成混合。

### 12.3 移动端组件测试

- 首屏默认全部收起。
- 展开新项目会收起前一个项目。
- 展开新设计订单会收起前一个设计订单。
- 子级请求失败可单独重试。
- 详情 Sheet 各 Tab 只请求一次并正确缓存。
- 快速切换订单不会显示上一订单数据。
- 轮询局部合并后折叠和滚动状态不变。
- 搜索变化会取消或忽略旧请求。
- 提交操作有请求锁，重复点击只产生一个请求。

### 12.4 真机测试

至少覆盖：

- 微信开发者工具性能面板。
- 一台最低支持配置 Android 真机。
- 一台主流 Android 真机。
- 一台 iPhone 真机。
- 正常网络、弱网、高延迟、请求超时和断网恢复。
- 前后台切换、锁屏恢复、路由切换和长时间停留。

## 13. 发布与回滚

### 13.1 发布顺序

```text
先发布后端兼容接口
  -> 验证旧 Web 无回归
  -> 发布移动端 V2（开关关闭）
  -> 测试账号开启
  -> 小比例用户灰度
  -> Web 对账通过
  -> 全量开启
```

### 13.2 回滚策略

- 功能开关关闭后，移动端恢复旧列表入口；无需回滚后端兼容字段。
- 新详情子接口失败时，只允许在开关控制下回退到现有订单详情接口。
- 回退接口也必须按点击加载，不能恢复首屏携带全量详情。
- 数据库若新增索引，使用独立迁移管理，不与应用回滚绑定删除。
- 保留新接口错误日志和请求版本，便于定位灰度账号问题。

触发回滚的建议阈值：

- 摘要接口 5xx 错误率持续高于 1%。
- Web/移动端核心数量出现系统性不一致。
- 订单状态或可执行动作与权限不符。
- Sheet 串单、写操作重复提交或采购业务操作失败。
- 大数据账号性能未改善或崩溃率上升。

## 14. 风险与控制措施

| 风险 | 影响 | 控制措施 |
|---|---|---|
| 项目聚合后分页查询成本高 | 后端响应变慢 | 两阶段查询、必要索引、仅投影摘要字段、记录 SQL P95 |
| Web 特殊分组规则迁移遗漏 | 两端层级不一致 | 金标 Fixture、新旧双算对比、灰度日志 |
| 状态优先级未经业务确认 | 父级“紧急下一步”错误 | 状态字典评审并版本化，不在组件内硬编码文案 |
| 稳定键不稳定 | 重复节点、局部更新失败 | 后端生成键、异常数据 Fixture、禁止数组下标 key |
| Tab 接口拆分后请求变多 | 高频点击时压力上升 | 首次加载、TTL、LRU、操作后定向失效 |
| 轮询与用户操作竞态 | 表单或详情被覆盖 | 摘要和详情状态隔离、请求序号、局部合并 |
| 固定角色移除后权限差异暴露 | 用户看到的数据变化 | 同账号分角色对账，以后端权限为准，记录角色上下文 |
| 旧接口兼容期过长 | 维护两套结构 | 定义下线日期和调用监控，迁移完成后删除旧分支 |

## 15. 文件改造清单

### 15.1 后端

```text
management-system/ruoyi-fastapi-backend/agent/backend/app/routers/procurement_orders.py
management-system/ruoyi-fastapi-backend/agent/backend/app/modules/procurement/api_context.py
management-system/ruoyi-fastapi-backend/agent/backend/tests/（新增接口与聚合测试）
```

预期改造：新增视图参数、摘要 DTO、项目级分页、详情投影、统一键、状态摘要和接口测试。

### 15.2 Web

```text
management-system/ruoyi-fastapi-backend/agent/frontend/src/lib/api.ts
management-system/ruoyi-fastapi-backend/agent/frontend/src/modules/procurement/workbench/purchaseWorkbenchDesignOrderModel.ts
management-system/ruoyi-fastapi-backend/agent/frontend/src/modules/procurement/workbench/purchaseWorkbenchStatusModel.ts
management-system/ruoyi-fastapi-backend/agent/frontend/src/modules/procurement/workbench/PurchaseWorkbenchTree.tsx
management-system/ruoyi-fastapi-backend/agent/frontend/src/modules/procurement/workbench/PurchaseWorkbenchPanel.tsx
```

预期改造：补充新契约类型、迁移对照、统一数量和状态展示；Web 布局仍保持主从视图。

### 15.3 移动端

```text
uniappApp/api/purchase/aiWorkbench.js
uniappApp/pages/purchase/aiConversation/index.vue
uniappApp/components/purchase/workbench/PurchaseTodoSummaryPanel.vue
uniappApp/components/purchase/workbench/PurchaseTodoMetrics.vue
uniappApp/components/purchase/workbench/PurchaseTodoProjectRow.vue
uniappApp/components/purchase/workbench/PurchaseTodoDesignOrderRow.vue
uniappApp/components/purchase/workbench/PurchaseTodoOrderSummaryCard.vue
uniappApp/components/purchase/workbench/PurchaseTodoDetailSheet.vue
uniappApp/components/purchase/workbench/PurchaseTodoOverviewTab.vue
uniappApp/components/purchase/workbench/PurchaseTodoMaterialsTab.vue
uniappApp/components/purchase/workbench/PurchaseTodoQuotesTab.vue
uniappApp/components/purchase/workbench/PurchaseTodoFulfillmentTab.vue
uniappApp/utils/purchase/purchaseWorkbenchContract.js
uniappApp/utils/purchase/purchaseWorkbenchState.js
uniappApp/utils/purchase/purchaseWorkbenchCache.js
```

预期改造：轻量摘要列表、按层加载、订单详情 Sheet、Tab 懒加载、动态角色、局部轮询和缓存。

## 16. 开发排期建议

以下为单后端、单 Web、单移动端开发并行时的建议工作量，实际以现有测试基础和 ERP 查询复杂度调整：

| 阶段 | 建议工期 | 关键产出 | 依赖 |
|---|---:|---|---|
| 阶段 0 | 1 天 | 基线、Fixture、开关 | 无 |
| 阶段 1 | 2 至 4 天 | 摘要视图、项目分页 | 阶段 0 |
| 阶段 2 | 2 至 3 天 | 树契约、状态与数量字典 | 阶段 0，可与阶段 1 部分并行 |
| 阶段 3 | 3 至 5 天 | 移动端三层摘要折叠 | 阶段 1、2 |
| 阶段 4 | 2 至 3 天 | 采购订单详情 Sheet | 阶段 3，可提前搭骨架 |
| 阶段 5 | 3 至 5 天 | 四类详情按需加载 | 阶段 1、4 |
| 阶段 6 | 1 至 2 天 | 轮询和局部合并 | 阶段 3、5 |
| 阶段 7 | 2 至 4 天 | 对账、真机、灰度上线 | 前述阶段 |

预计总周期为 3 至 5 周。不要以“完成页面样式”作为阶段完成依据，每个阶段均以接口契约、测试和验收指标为准。

## 17. 上线验收清单

### 数据清晰

- [ ] 原始记录、采购申请、采购订单、模具项目、物料组、物料明细数量名称明确。
- [ ] 项目摘要显示总体数量、风险数量和状态分布。
- [ ] 设计订单显示其采购订单状态分布。
- [ ] 采购订单只显示自己的唯一业务状态。
- [ ] 父级没有冒充任一子订单状态。
- [ ] 父级突出最紧急下一步，并保留其他状态数量。

### 层级清晰

- [ ] 移动端单页内为“模具 -> 设计订单 -> 采购订单摘要”。
- [ ] 默认全部收起，且同级只展开一个主要节点。
- [ ] 采购订单详情使用委外风格底部 Sheet，不新增页面层级。
- [ ] Web 继续使用三层主从视图。

### 性能

- [ ] 首屏项目摘要分页，默认不超过 20 项。
- [ ] 首屏不返回或持有详情、候选供应商、报价、交付、发货大数组。
- [ ] 物料、报价、供应商和履约记录全部按需加载。
- [ ] 轮询不低于 30 秒且只更新摘要。
- [ ] 页面隐藏后停止轮询。
- [ ] 大数据账号真机操作无明显卡顿。

### 一致性与权限

- [ ] 移动端调用 `/api/procurement/purchase-todo-context`。
- [ ] 移动端 API 不固定 `purchase_user`，使用当前登录角色。
- [ ] 同账号、同角色、同条件时 Web 与移动端数量一致。
- [ ] 同一采购订单在两端状态和可执行操作一致。
- [ ] 权限范围由后端最终裁决，无越权数据。

## 18. 实施结论

本方案保留三层业务结构，但只让用户在一个页面内逐层展开摘要；真正数据量大的采购订单内容放入委外式底部 Sheet，并按 Tab 延迟加载。性能优化的核心不是单纯减少可见卡片，而是同时改变接口投影、分页单位、响应式对象规模和轮询更新方式。

实施顺序必须遵循“先统一后端摘要和口径，再改移动端树，最后拆详情和轮询”。如果只改页面折叠样式而继续首屏下载 100 条完整订单，卡顿和 Web/移动端数据不一致问题都不会被根治。
