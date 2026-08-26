# 委外业务手机端同步 Web 端开发方案

日期：2026-08-19  
适用项目：`D:\工作\1\uniappApp`  
只读参考项目：`D:\工作\1\management-system`

## 0. 文档目的

本文用于指导 `uniappApp` 将委外相关能力同步到 Web 端当前已经实现的业务行为。

目标是业务入口、接口参数、状态判断、操作结果和权限边界与 Web 一致；不要求手机端逐像素复刻 Web 布局。

本文可以直接拆分为开发任务。每个阶段都定义了：

- 前置条件。
- 修改文件。
- 接口及字段。
- 页面行为。
- 异常处理。
- 验收标准。

### 实施状态（2026-08-19）

本文所列手机端代码任务已实施完成，新增的九组委外专项自动化测试已通过。`management-system` 未做任何修改。需要真实账号、工作流配置和测试数据的 A～F 手工用例，须在对应后端接口部署到联调环境后执行。

## 1. 范围边界

### 1.1 本次必须同步

1. 单工序委外不得从手机端进入询价流程。
2. 单工序委外工单提供“逐家下单发送轨迹”。
3. 零件/模具委外询价前，采购填写我方报价和直接接单价格区间。
4. 采购待办覆盖三个阶段：待填报价、待选加工商发询价、待填成交价。
5. 询价管理展示核算价、我方报价、价格区间、加工商报价、成交价和区间判定。
6. 超区间报价填写成交价后提交下单审批。
7. 委外审批详情展示核算价、采购报价、加工商报价、成交价和区间。
8. 加工商端不得固定展示内部核算参考价。
9. 批量委外交期选择精确到小时。
10. 委外供料页补齐供料任务、累计发货、待发数量和发货记录。
11. 单工序加工商端不显示“原料收货”入口，内部供料文案改为“备料完成并通知取货”。
12. 委外工单支持按项目号、模具号查询，并在详情中展示供料进度和发货记录。

### 1.2 明确不在本次实现

以下能力 Web 当前也没有完整实现，因此不属于“手机端同步 Web”：

- 单条委外交期精确到小时；本次只同步 Web 已完成的“批量委外到小时”。
- 将零件/模具委外改为逐家询价。Web 当前仍允许多选加工商，手机端必须保持一致。
- 手机端单独限制单工序供料来源。供料来源以服务端 `allowed_sources` 为准，不在手机端增加与 Web 不同的业务规则。
- 修改 Web、后端、数据库或工作流配置。
- 重写采购 AI、排产 AI 或委外项目页面。

### 1.3 不可违反的业务约束

1. `outsourceType === 'operation'` 时，手机端不得调用任何创建或发送询价接口。
2. `outsourceType === 'part'` 或 `outsourceType === 'mold'` 时，未成功保存采购报价和区间，不得发送询价。
3. 采购价格接口加载失败时必须阻断操作并提供重试，不得降级为旧版普通定标。
4. `rangeResult === 'in_range'` 时由服务端自动下单，手机端不得再次调用普通定标接口。
5. `rangeResult === 'over_range'` 时必须调用成交价接口，不得调用普通 `award` 接口。
6. 核算价、区间、采购报价和候选加工商队列只允许出现在我方内部页面，不得进入加工商页面、加工商导出数据或加工商分享内容。
7. 所有提交按钮必须有请求中锁定，禁止重复提交。
8. 所有金额使用大于 0 的数字，提交前保留两位小数；区间下限不得大于区间上限。

## 2. Web 端同步基线

| 能力 | Web 参考实现 |
|---|---|
| 单工序禁止询价 | `ruoyi-fastapi-frontend/src/views/entrust/project/index.vue` |
| 采购填价及区间 | `ruoyi-fastapi-frontend/src/views/entrust/project/index.vue` |
| 超区间成交价 | `ruoyi-fastapi-frontend/src/views/entrust/inquiry/index.vue` |
| 单工序发送轨迹 | `ruoyi-fastapi-frontend/src/views/entrust/order/index.vue` |
| 委外审批价格明细 | `ruoyi-fastapi-frontend/src/views/workflow/myTodo/index.vue`、`src/views/purchase/approval/index.vue` |
| 采购三个价格待办 | `ruoyi-fastapi-backend/agent/frontend/src/modules/outsource/buyerQuote` |
| 批量交期到小时 | `ruoyi-fastapi-frontend/src/components/dashboard/DashboardWorkspace.vue` |
| 完整供料信息 | `ruoyi-fastapi-frontend/src/views/entrust/order/index.vue` |

## 3. 手机端目标流程

### 3.1 单工序委外

```text
打开委外项目
  -> 识别 outsourceType=operation
  -> 不显示询价入口
  -> 查看系统自动匹配/逐家下单状态
  -> 在委外工单打开“发送轨迹”
  -> 加工商接单
  -> 我方备料完成并通知加工商取货
  -> 服务端自动完成原料交接
  -> 加工商直接进入生产，不出现“原料收货”按钮
```

### 3.2 零件/模具委外

```text
待采购填报价
  -> 查看项目和逐零件核算价
  -> 填写我方报价、区间下限、区间上限
  -> 保存成功
  -> 同一弹窗进入“选择加工商发询价”
  -> 可多选加工商并发送
  -> 等待加工商报价
      -> 报价在区间内：服务端自动下单，手机端刷新结果
      -> 报价超区间：进入“待填成交价”
          -> 选择一份超区间报价
          -> 填写最终成交价
          -> 提交下单审批
          -> 审批人查看四类价格后处理
```

### 3.3 价格状态枚举

手机端只认以下服务端值，不根据文案猜测状态：

| 字段值 | 含义 | 手机端行为 |
|---|---|---|
| `in_range` | 加工商报价在直接接单区间内 | 展示“区间内，系统自动下单”，不显示手工定标按钮 |
| `over_range` | 加工商报价超出区间 | 显示“填写成交价并提交审批” |
| `range_unset` | 未设置区间 | 展示配置异常，禁止按新区间流程下单 |
| `null` | 尚未报价或不属于采购填价流程 | 根据询价状态展示，不自行判定区间 |

## 4. 文件改造清单

### 4.1 建议新增

```text
components/entrust/
├─ OutsourceBuyerQuoteSheet.vue
├─ OutsourceFinalPriceSheet.vue
├─ OutsourcePricingDetail.vue
└─ OperationDispatchTimeline.vue

components/purchase/
└─ OutsourceBuyerQuoteTodoPanel.vue

utils/
├─ entrustBuyerQuote.js
├─ entrustDispatch.js
└─ entrustSupply.js
```

职责必须按以下方式划分：

- `OutsourceBuyerQuoteSheet.vue`：负责填采购报价、显示逐零件核算价、保存后选择加工商发询价。
- `OutsourceFinalPriceSheet.vue`：负责展示报价对照、选择超区间报价、填写成交价。
- `OutsourcePricingDetail.vue`：纯展示组件，供工作流待办、采购主管、总经理审批页面复用。
- `OperationDispatchTimeline.vue`：纯展示逐家发送轨迹，不包含修改或重发操作。
- `OutsourceBuyerQuoteTodoPanel.vue`：聚合三个采购待办列表并打开对应弹窗。
- `entrustBuyerQuote.js`：数据归一化、金额校验、状态映射；不得发请求。
- `entrustDispatch.js`：轨迹数据归一化和状态映射；不得发请求。
- `entrustSupply.js`：供料任务及发货记录归一化；不得发请求。

### 4.2 必须修改

```text
api/entrust/inquiry.js
pages/entrust/project/index.vue
pages/entrust/inquiry/index.vue
pages/entrust/myOrder/index.vue
pages/purchase/aiConversation/index.vue
pages/purchase/managerAiConversation/index.vue
pages/generalManager/aiConversation/index.vue
pages/workflow/todo/index.vue
pages/processor/inquiry/index.vue
pages/processor/order/index.vue
pages/scheduling/workbench/index.vue
pages/production/aiConversation/index.vue
```

### 4.3 API 文件单一来源

当前同时存在：

```text
api/entrust/*.js
pages/entrust/api/entrust/*.js
```

实施时以 `api/entrust/*.js` 为唯一权威文件，并执行以下处理：

1. 将 `pages/entrust/project/index.vue` 的 API import 改为 `@/api/entrust/project`。
2. 将 `pages/entrust/inquiry/index.vue` 的 API import 改为 `@/api/entrust/inquiry`。
3. 将 `pages/entrust/myOrder/index.vue` 的 API import 改为 `@/api/entrust/myOrder`。
4. 确认没有引用后，删除 `pages/entrust/api/entrust` 下的重复文件。
5. 禁止同时维护两份同名 API。

这一步必须最先完成，否则新增接口可能加在未被页面实际引用的文件中。

## 5. 接口契约

所有接口沿用现有 `http` 封装。页面必须检查 `response.code === API_CODE_SUCCESS`，失败时展示 `response.message`，不得把失败响应当成功数据使用。

### 5.1 采购价格视图

```http
GET /entrust/inquiry/{inquiryId}/buyer-quote
GET /entrust/inquiry/project/{projectId}/buyer-quote
```

项目接口用于询价前按项目取得唯一的待发送询价单；不得用“待填价列表”反查已保存过价格的询价单。

归一化后的数据结构固定为：

```js
{
  inquiryId: Number,
  projectId: Number | null,
  projectNo: String,
  projectName: String,
  outsourceType: 'part' | 'mold' | 'operation' | String,
  status: String,
  deliveryDate: String | null,
  deadline: String | null,
  referenceTotalAmount: Number | null,
  ourQuoteAmount: Number | null,
  autoAcceptMinAmount: Number | null,
  autoAcceptMaxAmount: Number | null,
  finalDealAmount: Number | null,
  quoteEditable: Boolean,
  quotes: [{
    invitationId: Number,
    supplierId: Number,
    supplierName: String,
    invitationStatus: String,
    quotationId: Number | null,
    quoteTotalAmount: Number | null,
    rangeResult: 'in_range' | 'over_range' | 'range_unset' | null,
    quotedAt: String | null,
    lines: [{ partNo, unitPrice, totalPrice }]
  }],
  parts: [{
    partNo: String,
    partName: String,
    moldCode: String,
    quantity: Number,
    material: String,
    spec: String,
    lengthVal: Number | null,
    widthVal: Number | null,
    thicknessVal: Number | null,
    processes: String[],
    referenceTotalAmount: Number | null
  }]
}
```

归一化必须兼容 camelCase 和 snake_case；组件内部只使用上面的 camelCase 字段。

### 5.2 保存采购报价及区间

```http
POST /entrust/inquiry/{inquiryId}/buyer-quote
Content-Type: application/json
```

请求体必须是：

```json
{
  "ourQuoteAmount": 1000.00,
  "autoAcceptMinAmount": 950.00,
  "autoAcceptMaxAmount": 1050.00
}
```

前端校验顺序固定为：

1. 三个字段都已填写。
2. 三个字段都是有限数字。
3. 三个字段均大于 0。
4. 区间下限小于或等于区间上限。
5. 金额统一转换为两位小数后提交。
6. `quoteEditable !== true` 时禁用保存。

保存成功后不得直接关闭弹窗；必须重新拉取价格视图，再进入“选择加工商发询价”步骤。

### 5.3 采购价格待办

```http
GET /entrust/inquiry/pending-buyer-quote-list?page_num=1&page_size=100
GET /entrust/inquiry/pending-inquiry-send-list?page_num=1&page_size=100
GET /entrust/inquiry/pending-final-price-list?page_num=1&page_size=100
```

三个列表分别映射：

| 接口 | mode | 卡片按钮 |
|---|---|---|
| `pending-buyer-quote-list` | `buyer_quote` | 填写报价与区间 |
| `pending-inquiry-send-list` | `inquiry_send` | 选择加工商发询价 |
| `pending-final-price-list` | `final_price` | 填写成交价 |

基础待办字段：

```js
{
  inquiryId,
  projectId,
  projectNo,
  projectName,
  outsourceType,
  title,
  deliveryDate,
  referenceTotalAmount,
  createdAt
}
```

成交价待办额外字段：

```js
{
  overRangeCount,
  lowestOverQuoteAmount,
  finalDealAmount
}
```

三个列表可以并行加载。任一列表失败时，该分组单独显示错误和重试，不能隐藏另外两个成功分组。

### 5.4 选择加工商发询价

```http
GET /entrust/project/{projectId}/match-result
POST /entrust/inquiry/{inquiryId}/send
```

发送请求体固定为：

```json
{
  "supplier_ids": [101, 102]
}
```

同步 Web 当前行为：零件/模具委外允许多选加工商。不要在手机端改成单选。

候选加工商必须展示：

- 加工商名称。
- A/B/C 分组。
- 省市。
- 覆盖率。
- 当前询价状态。

没有候选加工商时禁止提交，显示“暂无匹配到的候选加工商，请到委外项目确认匹配结果”。

### 5.5 提交最终成交价

```http
POST /entrust/inquiry/{inquiryId}/final-deal-price
```

请求体固定为：

```json
{
  "quotationId": 9001,
  "finalDealAmount": 1080.00,
  "approverOverrides": [],
  "selectedPartNos": []
}
```

提交约束：

- 只允许选择 `rangeResult === 'over_range'` 且存在 `quotationId` 的报价。
- 成交价必须大于 0。
- 初始成交价优先取所选报价的 `quoteTotalAmount`，用户可以修改。
- 审批人覆盖规则继续使用 Web 当前规则；若手机端已读取 `launchConfig` 并允许选人，则传选人结果，否则传空数组交给工作流默认规则。
- 成功提示固定为“已按成交价提交下单审批”。

### 5.6 单工序逐家发送轨迹

```http
GET /entrust/inquiry/order/{orderId}/dispatch-attempts
```

归一化结构：

```js
{
  orderId: Number,
  orderNo: String,
  queueSize: Number,
  queueIndex: Number,
  progressLabel: String,
  deadline: String | null,
  attempts: [{
    queueIndex: Number,
    supplierId: Number,
    supplierName: String,
    result: 'pending' | 'accepted' | 'declined' | 'timeout' | String,
    declineReason: String,
    sentAt: String | null,
    respondedAt: String | null
  }]
}
```

状态文案固定为：

| result | 文案 |
|---|---|
| `pending` | 等待响应 |
| `accepted` | 已接单 |
| `declined` | 已拒单 |
| `timeout` | 超时未响应 |

该接口仅我方内部角色调用，加工商页面不得引用。

### 5.7 委外审批价格明细

```http
GET /entrust/inquiry/order/{orderId}/approval-detail
GET /entrust/inquiry/purchase-request/{requestId}/outsource-approval-detail
```

使用规则：

- `pages/workflow/todo/index.vue`：委外工作流实例的 `businessId` 是工单 ID，调用 `order/{orderId}/approval-detail`。
- `pages/purchase/managerAiConversation/index.vue`：采购申请详情中的 `request.id` 是采购申请 ID，调用 `purchase-request/{requestId}/outsource-approval-detail`。
- `pages/generalManager/aiConversation/index.vue`：如果现有 ERP 审批详情已经返回同结构，则直接归一化；缺少委外价格行时，按任务业务数据中的工单 ID 或采购申请 ID补拉对应接口。

组件只依赖以下字段：

```js
{
  order: {
    orderId, orderNo, stage, status, outsourceType,
    unitPrice, totalAmount, leadTimeDays, planDeliveryDate
  },
  header: {
    supplierName, customerName, customerContact, customerPhone,
    orderNo, inquiryDate, deadline, deliveryDate,
    materialPreparation, quotedAt, taxIncluded, taxRate,
    pricingMode, pricingModeLabel,
    schedulingReferenceTotal, ourQuoteAmount,
    autoAcceptMinAmount, autoAcceptMaxAmount, finalDealAmount
  },
  rows: [{
    moldCode, partNo, partName, material, qty, spec, processes,
    schedulingReferenceAmount,
    buyerQuoteAmount,
    quoteUnitPrice,
    quoteTotalPrice,
    finalDealAmount
  }],
  totals: {
    schedulingReferenceTotal,
    ourQuoteAmount,
    autoAcceptMinAmount,
    autoAcceptMaxAmount,
    quoteTotalPrice,
    finalDealAmount
  },
  meta: {
    source, isPartial, awardedCount, scopeCount,
    pricingMode, isLumpSum
  }
}
```

整单总价时，行级加工商价格可能只有第一行有值；组件不得把空值渲染成 `0.00`。

### 5.8 供料详情

继续使用现有接口：

```http
GET /entrust/material-supply/order/{orderId}
```

除现有 `parts` 外，手机端必须读取：

```js
{
  supply_tasks: [],
  material_supply_status: String,
  shipments: []
}
```

零件卡新增展示字段：

```text
order_qty
shipped_qty
pending_supply_qty
fulfillable_qty
shortage_qty
ship_status
inventory_qty
semi_finished_qty
purchase_qty
```

供料任务展示字段：

```text
part_no / part_name / mold_code
source_type
responsible_type / responsible_name
material_supplier_name
purchase_order_no
qty / status / shipped_at / remark
```

发货记录展示字段：

```text
shipment_no / source_type / delivery_status
logistics_company / tracking_no / shipped_at / remark
ship_to_name / ship_to_address / ship_to_contact / ship_to_phone
lines[].part_no / lines[].part_name / lines[].qty
lines[].receipt_status / lines[].received_qty / lines[].problem_note
```

## 6. 分阶段实施步骤

## 阶段 0：建立回归基线并统一 API 来源

### 任务

1. 运行当前委外相关测试并保存结果。
2. 将三个委外页面的 API import 改为 `@/api/entrust/*`。
3. 删除页面目录中的重复 API 文件。
4. 保证页面行为不变后再进入下一阶段。

### 验收

- `rg "pages/entrust/api/entrust"` 无业务引用。
- `pages/entrust` 三个主页面均从根目录 API 导入。
- 当前委外测试没有新增失败。

## 阶段 1：补齐接口封装和数据归一化

### 修改文件

- `api/entrust/inquiry.js`
- 新增 `utils/entrustBuyerQuote.js`
- 新增 `utils/entrustDispatch.js`
- 新增 `utils/entrustSupply.js`

### `entrustInquiryApi` 新增方法

```js
buyerQuote(inquiryId)
projectBuyerQuote(projectId)
saveBuyerQuote(inquiryId, data)
pendingBuyerQuoteList(query)
pendingInquirySendList(query)
pendingFinalPriceList(query)
sendInquiry(inquiryId, supplierIds)
submitFinalDealPrice(inquiryId, data)
dispatchAttempts(orderId)
orderApprovalDetail(orderId)
outsourceApprovalDetailByRequest(requestId)
```

### 验收

- 每个方法的 HTTP method、URL、请求体与第 5 节完全一致。
- 所有 ID 在拼接 URL 前使用 `encodeURIComponent`。
- 查询参数统一通过现有 `cleanQuery`。
- 归一化函数同时接受 camelCase 和 snake_case。
- `null` 金额保持 `null`，不得转换为 0。

## 阶段 2：单工序流程分支和发送轨迹

### 修改文件

- `pages/entrust/project/index.vue`
- `pages/entrust/myOrder/index.vue`
- 新增 `components/entrust/OperationDispatchTimeline.vue`

### 项目页行为

定义唯一判断函数：

```js
function isOperationOutsource(project) {
  return String(project?.outsourceType || project?.outsource_type || '').toLowerCase() === 'operation'
}
```

当返回 `true`：

- 不渲染“批量询价”按钮。
- `openBatchInquiry` 和 `submitBatchInquiry` 函数入口再次防御性拦截。
- 显示只读提示：“单工序委外由系统按匹配顺序逐家发送下单请求，不进入询价报价流程。”
- 不调用 `batchInquiry`、`sendInquiry`、`buyerQuote` 等询价接口。

当返回 `false`：

- 保留零件/模具询价入口。
- 询价入口改由阶段 3 的采购填价组件接管。

### 工单页行为

- 仅 `outsourceType === 'operation'` 显示“发送轨迹”。
- 点击后先打开弹窗并显示加载态，再调用 `dispatchAttempts(orderId)`。
- 顶部展示工单号、发送进度、本家响应截止时间。
- 轨迹按 `queueIndex` 升序展示。
- 加载失败保留弹窗，显示错误和“重新加载”。

### 验收

- 单工序项目没有任何询价入口。
- 即使通过代码直接调用 `openBatchInquiry`，也只提示并返回，不发网络请求。
- 零件/模具项目仍能进入后续填价流程。
- 单工序工单能查看 pending、accepted、declined、timeout 四种轨迹状态。
- 零件/模具工单不显示发送轨迹。

## 阶段 3：采购填报价、区间及发送询价

### 修改文件

- `pages/entrust/project/index.vue`
- `pages/purchase/aiConversation/index.vue`
- 新增 `components/entrust/OutsourceBuyerQuoteSheet.vue`
- 新增 `components/purchase/OutsourceBuyerQuoteTodoPanel.vue`

### 项目页入口

零件/模具项目点击询价时：

1. 调用 `projectBuyerQuote(projectId)`。
2. 返回空数据时显示“当前项目没有待发送的询价单”，禁止自行新建询价单。
3. 返回数据后打开 `OutsourceBuyerQuoteSheet`。
4. 第一屏展示项目、零件、核算价、采购报价、区间。
5. 保存成功后留在同一弹窗，重新加载数据并进入加工商选择步骤。
6. 发送成功后关闭弹窗，刷新项目匹配结果和询价列表。

### 采购待办入口

在 `pages/purchase/aiConversation/index.vue` 的委外采购人员待办区域，将新面板放在旧的 `OutsourceAwardTodoPanel` 之前。

面板包含三个分组：

```text
待填报价与区间
待选加工商发询价
待填成交价
```

卡片至少展示：

- 项目号和项目名称。
- 委外类型。
- 要求交期。
- 核算价合计。
- 当前动作按钮。

待选加工商步骤还要展示每个候选加工商的询价状态，从而能看到“询价了哪家加工商”。

### AI 动作同步

采购页面必须识别：

```text
outsource.buyer_quote.open
outsource.buyer_quote.submit
outsource.buyer_quote.send
outsource.final_price.open
outsource.final_price.submit
```

动作优先从 `routeQuery.inquiryId` 取询价单 ID；缺失时仅允许用 `projectNo` 查询待填价和待发送列表。无法唯一定位时显示错误，不得打开空表单。

### 验收

- 从项目页和采购待办进入的是同一张询价单。
- 价格保存后不会生成第二张询价单。
- 填价后关闭弹窗，任务会从“待填报价”移动到“待发询价”。
- 再次打开可以看到已保存的金额。
- 发送成功后任务从“待发询价”消失。
- 零件/模具可多选加工商，单工序不能进入组件。

## 阶段 4：询价价格对照和超区间成交价

### 修改文件

- `pages/entrust/inquiry/index.vue`
- `components/purchase/OutsourceAwardTodoPanel.vue`
- 新增 `components/entrust/OutsourceFinalPriceSheet.vue`

### 询价详情加载

打开项目询价详情时：

1. 先加载现有 grouped list 详情。
2. 对存在 `requestId` 的零件/模具询价调用 `buyerQuote(requestId)`。
3. 以 `quotationId` 优先、`invitationId` 次之，将价格视图的 quote 合并到加工商卡片。
4. 项目级价格只在详情顶部展示一次，不得在每个加工商卡片重复展示采购区间。

### 页面展示

项目级展示：

- 核算价合计。
- 我方报价。
- 直接接单区间。
- 最终成交价；没有值时显示 `—`。

加工商级展示：

- 报价合计。
- 区间判定。
- 报价时间。
- 逐零件报价行。

### 操作矩阵

| 条件 | 操作 |
|---|---|
| 已有有效工单 | 不显示下单按钮 |
| `in_range` | 显示“区间内，系统自动下单”，刷新状态，不调用定标接口 |
| `over_range` | 打开成交价弹窗 |
| `range_unset` | 显示“未设置价格区间”，禁止下单 |
| 无采购价格视图的历史询价 | 保留旧普通定标入口，兼容历史数据 |

### 成交价弹窗

- 只列出超区间报价。
- 展示核算价、我方报价、区间、加工商报价和逐零件核算价。
- 提交时调用 `submitFinalDealPrice`。
- 成功后刷新询价列表、采购待办和审批待办。

### 旧定标面板处理

`OutsourceAwardTodoPanel.vue` 继续服务不走采购填价流程的历史询价；不得把超区间项目送入普通 `award`。

### 验收

- 区间内报价没有人工下单按钮。
- 超区间报价不能调用 `award`。
- 成交价提交成功后显示“已按成交价提交下单审批”。
- 历史普通询价仍可按旧流程操作。

## 阶段 5：审批价格详情同步

### 修改文件

- 新增 `components/entrust/OutsourcePricingDetail.vue`
- `pages/workflow/todo/index.vue`
- `pages/purchase/managerAiConversation/index.vue`
- `pages/generalManager/aiConversation/index.vue`

### 委外审批识别

满足任一条件时视为委外下单审批：

```text
processCode === 'outsource_order_approval'
businessType === 'outsource_order'
businessType === 'outsource_order_approval'
```

不得仅根据标题中是否包含“委外”判断。

### 展示顺序

1. 工单摘要：工单号、加工商、金额、交期、计价模式。
2. 价格合计：核算价、采购报价、直接接单区间、加工商报价、成交价。
3. 零件明细：模具号、零件号、零件名称、材料、数量、规格、工艺及四类价格。
4. 审批流程和审批历史。
5. 审批操作。

审批按钮必须位于价格详情之后，保证审批人无需跳转即可看到核算价。

### 显示规则

- 金额为 `null` 时显示 `—`，不得显示 0。
- 整单总价只在合计和第一行展示，不得复制到每个零件。
- `meta.isPartial` 显示“部分定标”。
- `meta.source === 'direct'` 显示“直接发单”。
- `meta.isLumpSum` 或 `pricingMode === 'lump_sum'` 显示“整单总价”。
- 区间、核算价、采购报价和成交价只在内部审批角色页面展示。

### 验收

- 采购主管和总经理能在提交审批意见前看到四类价格。
- 工作流通用待办同样显示完整委外价格明细。
- 整单、分项、部分定标三种数据不会错位。
- 普通采购审批不渲染委外价格组件。

## 阶段 6：加工商内部价格隔离

### 修改文件

- `pages/processor/inquiry/index.vue`

### 必须删除的加工商展示

- 参考加工费。
- 参考热处理费。
- 参考单价。
- 参考合计。
- 由 `scope_json` 派生的 `unit_price_ref`、`total_amount`、`processing_fee`、`heat_treatment_fee`。

`buildQuotationPreviewLines` 不得再把上述字段合并到加工商报价预览数据。

加工商可以看到：

- 我方报价 `our_quote_amount`。
- 自己填写的分项报价或整单报价。
- 自己的交期和备注。

加工商不得看到：

- `referenceTotalAmount`。
- `autoAcceptMinAmount`、`autoAcceptMaxAmount`。
- 其他加工商报价。
- 候选加工商队列。

### 验收

- 在代码中搜索“参考加工费、参考热处理费、参考单价、参考合计”，加工商询价页面无结果。
- 即使 mock 响应意外包含内部价格字段，页面也不渲染。
- 采购内部页面仍正常显示核算价。

## 阶段 7：批量委外交期到小时

### 修改文件

- `pages/scheduling/workbench/index.vue`
- `pages/production/aiConversation/index.vue`

### 交互规则

- 将批量委外的 `picker mode="date"` 改为支持日期时间的组件。
- 分钟固定为 `00`，用户只选择日期和小时。
- 展示格式：`YYYY-MM-DD HH:00`。
- 提交格式：`YYYY-MM-DD HH:00:00`。
- 禁止选择早于当前小时的时间。
- 打开已有批次时，完整回显日期和小时，不得截取前 10 位。

### 不修改

单条委外入口继续保持 Web 当前的日期粒度，本阶段不自行扩展。

### 验收

- 两个手机端批量委外入口都可以选到小时。
- 请求 `due_date` 包含小时。
- 选择 `2026-08-20 15:00` 后，刷新或重新打开仍显示 15:00。
- 当天已过去的小时不可选。

## 阶段 8：供料详情和单工序取货语义

### 修改文件

- `pages/entrust/myOrder/index.vue`
- `pages/processor/order/index.vue`

### 我方供料页

在现有发货表单上方按顺序新增：

1. 供料总体状态。
2. 零件供料进度卡。
3. 系统供料任务。
4. 发货记录。
5. 本次发货表单。

单工序时：

- 弹窗标题使用“备料处理”。
- 主按钮使用“备料完成并通知取货”。
- 成功提示使用“备料完成，已通知加工商取货”。
- 仍严格使用服务端返回的 `allowed_sources`，不在手机端自行增加或删除来源。

零件/模具委外继续使用“供料处理”和“确认供料”。

### 加工商工单页

“原料收货”按钮显示条件改为：

```js
item.stage === 'material_receiving' && item.outsource_type !== 'operation'
```

判断前必须统一小写并兼容 `outsourceType`。

单工序备料完成后显示“我方备料完成，请安排取货”或服务端返回的状态文案，不提供确认收货操作。

### 验收

- 供料页可以看到已发、待发、缺口、供料任务和历史发货记录。
- 单工序按钮和提示全部使用“备料/取货”语义。
- 零件/模具仍使用发货/收货语义。
- 单工序即使 mock 阶段为 `material_receiving`，也不显示“原料收货”。

## 阶段 9：测试和联调

### 9.1 新增测试文件

```text
tests/entrust-api-single-source.test.mjs
tests/entrust-operation-routing-mobile.test.mjs
tests/entrust-operation-dispatch-trace-mobile.test.mjs
tests/entrust-buyer-quote-mobile.test.mjs
tests/entrust-final-deal-mobile.test.mjs
tests/entrust-approval-pricing-mobile.test.mjs
tests/entrust-processor-price-boundary.test.mjs
tests/entrust-batch-due-hour-mobile.test.mjs
tests/entrust-supply-detail-mobile.test.mjs
```

### 9.2 必须更新的现有测试

- `tests/entrust-project-batch-inquiry-mobile.test.mjs`
- `tests/outsource-award-approval-mobile.test.mjs`
- `tests/purchase-outsource-award-todo-parity.test.mjs`
- `tests/workflow-todo-mobile-approval.test.mjs`
- `tests/scheduling-workbench-outsource-batch.test.mjs`
- `tests/production-ai-outsource-batch-operation-tree.test.mjs`
- `tests/general-manager-mobile-approval-detail.test.mjs`

旧测试中“任意委外类型都能批量询价”的断言必须删除，改为：

- 单工序无询价入口。
- 零件/模具先填价再询价。
- 历史普通询价仍可普通定标。

### 9.3 最小自动化用例

1. 单工序项目不渲染询价按钮。
2. 单工序防御函数不调用发送接口。
3. 零件委外未填价格时禁止发送询价。
4. 价格保存后进入加工商选择步骤。
5. `in_range` 不调用 `award`。
6. `over_range` 调用 `final-deal-price`。
7. 审批组件展示四类价格和区间。
8. 加工商页面不包含内部参考价标签。
9. 批量委外请求包含 `HH:00:00`。
10. 单工序工单不显示原料收货。
11. 供料详情渲染任务和发货记录。
12. 所有提交按钮在请求期间禁用。

### 9.4 手工联调用例

#### 用例 A：单工序逐家下单

1. 用内部采购账号打开单工序项目。
2. 确认没有询价按钮。
3. 打开对应工单发送轨迹。
4. 验证当前加工商、发送顺序、截止时间和拒绝原因。
5. 加工商拒单后刷新，确认轨迹新增拒绝记录并转下一家。

#### 用例 B：零件委外区间内报价

1. 打开待填报价任务。
2. 核对项目号、零件、核算价合计。
3. 填写我方报价和区间并保存。
4. 多选加工商发送询价。
5. 加工商提交区间内报价。
6. 刷新采购端，确认显示自动下单结果，没有人工定标按钮。

#### 用例 C：零件委外超区间报价

1. 加工商提交超区间报价。
2. 采购端出现待填成交价任务。
3. 打开后核对核算价、采购报价、区间和加工商报价。
4. 填写成交价并提交。
5. 审批人打开待办，确认能看到四类价格后审批。

#### 用例 D：价格权限隔离

1. 内部采购账号可以看到核算价和区间。
2. 采购主管和总经理在审批中可以看到四类价格。
3. 加工商账号只能看到我方报价和自己的报价。
4. 加工商报价预览、详情和分享内容均没有核算价或区间。

#### 用例 E：批量委外交期

1. 在排产工作台选择批量委外交期到某个小时。
2. 在排产 AI 的批量委外入口选择相同时间。
3. 检查两处请求格式一致。
4. 重新打开数据，确认小时未丢失。

#### 用例 F：单工序备料取货

1. 内部人员打开单工序工单供料页。
2. 确认按钮为“备料完成并通知取货”。
3. 提交后确认显示成功通知。
4. 加工商工单不出现“原料收货”，直接显示生产相关阶段。

### 9.5 测试命令

在 `D:\工作\1\uniappApp` 执行：

```powershell
npm test
```

开发阶段可以先运行单文件：

```powershell
node --test tests/entrust-buyer-quote-mobile.test.mjs
node --test tests/entrust-final-deal-mobile.test.mjs
node --test tests/entrust-operation-routing-mobile.test.mjs
```

## 7. 联调前置条件与阻塞处理

每个阶段开始联调前必须确认对应 Web 接口已部署到当前测试环境。

| 阻塞情况 | 手机端处理 |
|---|---|
| 采购价格接口 404 | 标记环境未部署，不回退旧询价流程 |
| 采购价格接口 403 | 提示无内部价格权限，不展示价格内容 |
| 项目价格视图返回空 | 提示没有待发送询价单，不自行创建 |
| 发送询价失败 | 保留已保存价格和已选加工商，允许重试 |
| 成交价提交失败 | 保留成交价输入和选中报价，允许重试 |
| 发送轨迹无权限 | 不展示候选加工商数据，提示无权查看 |
| 审批价格明细失败 | 禁用审批按钮，禁止在缺少价格明细时直接审批 |
| 供料详情部分字段为空 | 对应区域显示 `—`，不伪造任务或发货记录 |

## 8. 提交拆分建议

按以下顺序提交，禁止把所有页面放在一个大提交中：

1. `refactor(entrust): unify mobile entrust api imports`
2. `feat(entrust): add buyer quote and dispatch api contracts`
3. `feat(entrust): guard operation inquiry and show dispatch trace`
4. `feat(entrust): add buyer quote todo and inquiry send flow`
5. `feat(entrust): add over-range final deal flow`
6. `feat(approval): show outsource pricing detail on mobile`
7. `fix(processor): hide internal outsource reference prices`
8. `feat(scheduling): preserve hour in batch outsource due time`
9. `feat(entrust): align supply detail and operation pickup wording`
10. `test(entrust): cover web parity workflows`

每个提交必须满足：

- 可单独运行相关测试。
- 不修改 `management-system`。
- 不包含无关格式化。
- 不改变普通采购、品质、设计等非委外流程。

## 9. 完成定义

只有同时满足以下条件，才算手机端完成 Web 同步：

- 单工序手机端不存在询价入口，并可查看逐家发送轨迹。
- 零件/模具可以完整完成填价、选加工商、发询价、超区间填成交价、审批。
- 区间内报价不会重复触发人工定标。
- 审批人在手机端能看到核算价、采购报价、加工商报价和成交价。
- 加工商端无法看到核算价、直接接单区间和其他加工商报价。
- 批量委外交期在手机端保留到小时。
- 委外供料页具备与 Web 等价的任务、进度和发货记录信息。
- 单工序加工商端不出现原料收货操作。
- 本文列出的自动化和手工用例全部通过。
- Web/手机使用同一批测试数据时，业务状态和可执行操作一致。
