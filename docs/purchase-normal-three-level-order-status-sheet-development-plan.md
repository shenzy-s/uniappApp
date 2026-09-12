# 普通采购三层树与采购单状态弹窗开发方案

> 文档状态：代码与自动化验证完成；H5 编译验证完成；真机/真实账号联调待在目标环境执行  
> 适用端：`uniappApp` 手机端采购人员工作台  
> 目标页面：`uniappApp/pages/purchase/aiConversation/index.vue`  
> 编制日期：2026-09-12  
> 重要边界：本方案只修改手机端，不修改后端、不修改接口、不修改数据库、不修改 Web 端。

## 1. 开发目标

将聊天记录中的普通采购待办固定展示为三层结构：

```text
第一层：模具号
  第二层：采购申请号
    第三层：采购单号
```

三层节点只承担两个职责：

1. 作为条目展示和展开/收起。
2. 展示当前节点标题、必要的类型/交期信息和状态。

第三层采购单号点击后，根据采购单当前状态打开对应的业务窗口。窗口的交互方式参考委外采购的底部弹窗，但继续复用普通采购现有的拆单、报价、接单、价格审批、履约和异常处理逻辑。

最终效果示例：

```text
M250238-P4                                      待报价
  > 采购申请号：PR20260901092934   五金   2026/09/04   已询价
      > 采购单号：PO202609100001    五金   2026/09/10   待接单
```

第二层和第三层的行内展示格式固定为：

```text
左侧：展开/收起图标 + 当前层标题 + 采购类型 + 交期
右侧：状态标签
```

不得在树节点内直接展开大段物料明细、供应商列表、报价列表或履约表格。上述内容只能在点击采购单号后打开的业务窗口中显示。

## 2. 强制约束

### 2.1 禁止修改的范围

本次开发禁止修改以下内容：

```text
management-system/ruoyi-fastapi-backend/**
management-system/ruoyi-fastapi-backend/agent/frontend/**
数据库表结构
后端接口路径
后端接口参数
后端返回字段
Web 采购工作台业务逻辑
```

禁止新增后端接口，禁止为了适配手机端修改 `/api/procurement/purchase-todo-context` 或 `/api/procurement/purchase-orders` 的返回结构。

### 2.2 必须保留的现有逻辑

以下函数和逻辑不得删除。允许调整调用位置、增加包装函数或增加状态路由，但不得删除原有分支：

```text
workbenchProjectLabel
groupPurchaseWorkbenchRows
workbenchPurchaseOrderRows
workbenchPurchaseOrderLabel
workbenchStatusFromRow
aggregateWorkbenchStatus
isPurchaseOrderWorkbenchRow
isPurchaseOrderFollowupRow
isQuoteWorkbenchRow
isAcceptanceQueueWorkbenchRow
toggleTodoDetails
handleTodoAction
openPublishInquiryPopup
openPriceApprovalPopup
loadPurchaseQuoteDetail
openPurchaseWorkbenchAction
openManualDispatch
purchaseTodoDetailPopup
publishInquiryPopup
priceApprovalPopup
purchase-agent-split-workbench
purchase-agent-quote-status
```

现有逻辑的职责不能被状态弹窗路由吞掉：

- 原有拆单逻辑继续负责拆单。
- 原有报价详情和报价比价逻辑继续负责报价。
- 原有供应商接单队列继续负责待接单状态。
- 原有采购订单明细和发货/入库展示继续负责履约跟单。
- 原有异常和人工处理逻辑继续负责异常处理。

### 2.3 普通采购与委外采购必须隔离

普通采购只使用：

```js
normalWorkbenchRowsForStatus
normalWorkbenchGroups
purchaseTodoIsOutsource(row, flow) === false
```

委外采购继续使用现有：

```text
outsourcePurchaseTodoCards
OutsourceBuyerQuoteTodoPanel
OutsourceBuyerQuoteSheet
OutsourceAwardTodoPanel
```

本次不得把普通采购状态路由接入委外报价组件的业务数据，也不得把委外待报价数据混入普通采购三层树。

## 3. 当前代码基线

### 3.1 页面与 API 文件

主要修改文件：

```text
uniappApp/pages/purchase/aiConversation/index.vue
uniappApp/pages/purchase/api/purchase/aiWorkbench.js
```

本次原则上只修改页面层。只有在确认现有 API 封装缺少调用现有接口所需的方法时，才允许补充 `aiWorkbench.js` 的手机端调用封装，不允许改变接口路径或参数契约。

当前采购数据读取优先级：

```text
purchaseAiWorkbenchApi.listPurchaseTodoContext
  -> /api/procurement/purchase-todo-context

失败时兼容回退：
purchaseAiWorkbenchApi.listPurchaseOrders
  -> /api/procurement/purchase-orders
```

不得新增第三套普通采购数据源。

### 3.2 当前树结构相关函数

当前已有以下数据链路：

```text
接口返回行
  -> erpTodoRows
  -> normalWorkbenchRowsForStatus
  -> groupPurchaseWorkbenchRows
  -> normalWorkbenchGroups
  -> workbenchProjectLabel
  -> workbenchPurchaseOrderRows(row)
  -> executionRows
```

当前含义：

- `workbenchProjectLabel(row)`：生成第一层模具号。
- `groupPurchaseWorkbenchRows(rows)`：按第一层模具号分组。
- `row`：当前第二层采购申请或采购待办行。
- `workbenchPurchaseOrderRows(row)`：取当前行下的采购执行行。
- `executionRows`：第三层采购单数据来源。

当前已存在的批次模具号规则必须保留：

```text
M250238-P4 作为第一层显示。
M250238 作为 projectNo 时，不得单独再生成一个重复的第一层节点。
```

## 4. 目标数据模型

本次不改变接口返回数据，只在手机端建立一个展示模型。

### 4.1 第一层模型

```js
{
  key: 'M250238-P4',
  label: 'M250238-P4',
  rows: [],
  groupCount: 0,
  visibleGroupCount: 0,
  totalCount: 0,
  status: {
    label: '待报价',
    tone: 'active'
  }
}
```

第一层唯一键使用已有的 `group.key`。不得用数组下标作为第一层唯一键。

### 4.2 第二层模型

第二层对应采购申请或采购待办行：

```js
{
  key: 'M250238-P4:request:PR20260901092934',
  title: '采购申请号：PR20260901092934',
  requestNo: 'PR20260901092934',
  procurementType: '五金',
  deliveryDate: '2026/09/04',
  status: {
    label: '已询价',
    tone: 'active'
  },
  raw: sourceRow,
  purchaseOrders: []
}
```

第二层唯一键生成规则，按以下优先级取值：

```text
requestId
requestNo
purchaseRequestNo
workbenchRowTitle(row)
todoKey(row)
```

最终键格式：

```text
{moldKey}:request:{normalizedRequestIdentity}
```

如果没有任何稳定采购申请标识，不得把多个不同来源行强行合并；应使用 `todoKey(row)` 生成临时稳定键，并在测试中覆盖。

### 4.3 第三层模型

第三层对应采购单：

```js
{
  key: 'M250238-P4:request:PR20260901092934:order:PO202609100001',
  title: '采购单号：PO202609100001',
  orderNo: 'PO202609100001',
  procurementType: '五金',
  deliveryDate: '2026/09/10',
  status: {
    label: '待接单',
    tone: 'accepting'
  },
  raw: executionRow,
  parentRow: requestRow
}
```

第三层唯一键生成规则：

```text
orderId
purchaseOrderId
purchaseOrderNo
orderNo
externalOrderNo
todoKey(executionRow)
```

最终键格式：

```text
{moldKey}:request:{requestKey}:order:{orderIdentity}
```

不得只使用采购单号文本作为跨刷新唯一键。采购单号用于展示，`orderId` 或接口稳定标识用于业务身份。

## 5. 展示规则

### 5.1 第一层模具号

第一层显示：

```text
展开/收起图标 + 模具号 + 状态
```

第一层可以保留当前的聚合数量或进度信息，但不得把第二层、第三层的物料详情直接铺开。

第一层标题必须使用：

```js
workbenchProjectLabel(row)
```

不得在模板中重新截取 `M250238-P4` 生成 `M250238`。

### 5.2 第二层采购申请

第二层必须显示：

```text
左侧：
  展开/收起图标
  采购申请号
  采购类型
  交期

右侧：
  workbenchStatusFromRow(row).label
```

推荐模板结构：

```vue
<button
  class="workbench-row"
  @click="togglePurchaseRequestNode(requestNode)"
>
  <uni-icons :type="requestNode.expanded ? 'bottom' : 'right'" />
  <view class="workbench-level-main">
    <text class="workbench-row-title">{{ requestNode.title }}</text>
    <view class="workbench-level-meta">
      <text>采购类型 {{ requestNode.procurementType }}</text>
      <text>交期 {{ requestNode.deliveryDate }}</text>
    </view>
  </view>
  <text :class="['status-pill', 'tone-' + requestNode.status.tone]">
    {{ requestNode.status.label }}
  </text>
</button>
```

第二层点击只负责展开/收起第三层，不得直接打开采购单状态窗口。

如果第二层没有第三层采购单：

- 保留第二层显示。
- 保留现有待拆单、领单、异常等操作入口。
- 不伪造采购单号。
- 不新增空的第三层占位采购单。

### 5.3 第三层采购单

第三层必须显示：

```text
左侧：
  展开/收起图标
  采购单号
  采购类型
  交期

右侧：
  采购单当前状态
```

第三层标题必须优先使用：

```js
workbenchPurchaseOrderLabel(purchaseOrder, index)
```

第三层状态必须直接基于：

```js
workbenchStatusFromRow(purchaseOrder)
```

不得用第二层状态覆盖第三层状态。

第三层点击行为：

```text
点击采购单号
  -> 计算采购单状态
  -> 进入状态路由
  -> 打开对应窗口
```

第三层不得在树节点下直接展示完整明细表。所有明细必须进入窗口。

## 6. 采购单状态路由

### 6.1 路由入口

新增一个页面内部的统一入口函数：

```js
async function openNormalPurchaseOrder(order, parentRow = null) {
  const action = resolveNormalPurchaseOrderAction(order)
  await dispatchNormalPurchaseOrderAction(action, order, parentRow)
}
```

新增两个纯函数：

```js
function resolveNormalPurchaseOrderAction(order = {}) {}
function normalPurchaseOrderStatusKey(order = {}) {}
```

`resolveNormalPurchaseOrderAction` 只负责分类，不负责请求、不负责弹窗、不负责提交。

### 6.2 状态判断优先级

状态判断必须按以下顺序执行，避免一个采购单同时命中多个状态时打开错误窗口：

```text
1. 人工处理/异常
2. 待拆单
3. 待报价/报价处理中
4. 报价已齐/待价格审批
5. 待接单
6. 跟单/发货/入库
7. 已完成或只读详情
```

状态判断优先使用现有函数和现有字段：

```js
workbenchStatusFromRow(order)
isManualDispatchSourceRow(order)
isQuoteWorkbenchRow(order)
todoNeedsPriceApprovalSubmission(order)
isAcceptanceQueueWorkbenchRow(order)
isPurchaseOrderFollowupRow(order)
```

禁止在新路由函数中重新写一套中文状态正则，除非现有函数无法覆盖并且先补充独立测试。

### 6.3 路由结果定义

统一返回以下结构：

```js
{
  kind: 'quote',
  statusKey: 'quote_pending',
  statusLabel: '待报价',
  tone: 'active',
  order,
  parentRow
}
```

允许的 `kind` 固定为：

```text
manual
split
quote
priceApproval
acceptance
fulfillment
readonly
```

不得返回未定义的自由字符串作为弹窗类型。

## 7. 各状态窗口方案

### 7.1 人工处理/异常窗口

命中条件：

```js
isManualDispatchSourceRow(order) === true
```

处理方式：

```js
openManualDispatch(order)
```

要求：

- 继续使用现有人工派单窗口。
- 不复制人工派单数据结构。
- 操作完成后执行普通采购刷新。

### 7.2 待拆单窗口

命中条件：

```text
采购申请尚未生成采购单，或现有状态为待拆单
```

处理方式：

```js
openPublishInquiryPopup(parentRow || order)
```

继续复用：

```text
publishInquiryPopup
purchase-agent-split-workbench
todoPublishGroups
buildPublishInquiryPayload
submitPublishInquiry
```

说明：

- 正常情况下待拆单只有第二层，没有第三层。
- 如果异常数据导致第三层采购单仍带有待拆单状态，路由也必须优先打开拆单窗口。
- 不因为“第三层点击”而删除第二层原有拆单入口。

### 7.3 待报价/报价处理中窗口

命中条件：

```js
isQuoteWorkbenchRow(order) === true
```

处理方式：

打开普通采购专用的采购单状态底部窗口，窗口内部复用：

```text
purchase-agent-quote-status
loadPurchaseQuoteDetail
purchaseQuoteStatusCandidates
purchaseQuoteDetailIsLoading
purchaseQuoteDetailError
```

窗口至少显示：

```text
采购单号
当前状态
采购类型
交期
采购明细数量
供应商报价状态
当前可执行操作
```

不得直接跳转到委外报价窗口。

### 7.4 报价已齐/待价格审批窗口

命中条件：

```js
todoNeedsPriceApprovalSubmission(order) === true
```

处理方式：

```js
openPriceApprovalPopup(order, null, parentRow)
```

继续复用：

```text
priceApprovalPopup
priceApprovalPreview
priceApprovalQuotedCandidates
buildPriceApprovalPayload
submitPriceApproval
```

如果当前采购单不满足提交条件，只打开只读报价详情，不得显示可提交按钮。

### 7.5 待接单窗口

命中条件：

```js
isAcceptanceQueueWorkbenchRow(order) === true
```

处理方式：

打开普通采购采购单状态底部窗口，窗口内部显示现有：

```text
purchase-acceptance-queue
todoAcceptanceQueueCandidates
todoAcceptanceQueueProgress
```

如果已有供应商接单操作函数，继续复用；不得重新实现供应商状态计算。

### 7.6 跟单/发货/入库窗口

命中条件：

```js
isPurchaseOrderFollowupRow(order) === true
```

处理方式：

打开履约详情窗口，复用：

```text
workbenchDetailRows
todoDetailTotalQuantity
todoDetailShippedQuantity
todoDetailInboundQuantity
loadAuthoritativeDrawingOrder
```

窗口至少包含：

```text
采购单号
供应商
采购类型
交期
物料明细
总数量
已发货数量
已入库数量
当前状态
```

### 7.7 已完成或其他状态

命中条件：

```text
未命中以上任何可操作状态
```

处理方式：

打开只读采购单详情窗口。可以复用现有 `purchaseTodoDetailPopup`，但必须将当前采购单设置为活动对象，不得误显示父级采购申请的状态。

只读窗口不得显示提交、拆单、报价、接单等操作按钮。

## 8. 窗口组件设计

### 8.1 推荐新增组件

新增：

```text
uniappApp/components/purchase/NormalPurchaseOrderStatusSheet.vue
```

该组件只负责普通采购采购单状态窗口的展示和事件派发，不负责直接调用 API。

建议 Props：

```js
{
  order: Object,
  parentRow: Object,
  route: Object,
  loading: Boolean,
  error: String,
  detailRows: Array,
  quoteCandidates: Array,
  acceptanceCandidates: Array,
  readOnly: Boolean
}
```

建议 Emits：

```text
close
refresh
retry
action
compare
preview
download
```

父页面继续负责：

- API 请求。
- 状态判断。
- 提交动作。
- 成功后刷新。
- 权限和按钮可用性。

### 8.2 组件内禁止事项

`NormalPurchaseOrderStatusSheet.vue` 禁止：

- 直接调用 `purchaseAiWorkbenchApi`。
- 直接修改 `erpTodoRows`。
- 重新计算采购单状态。
- 复制后端字段映射。
- 复制委外采购业务逻辑。

这样可以保证窗口只是 UI 载体，业务逻辑继续集中在采购页面。

### 8.3 现有弹窗的处理原则

不要为了新增统一入口而删除现有弹窗：

```text
purchaseTodoDetailPopup       保留
publishInquiryPopup           保留
priceApprovalPopup            保留
buyerQuoteTodoPanel           保留
awardTodoPanel                保留
```

统一入口可以采取以下两种实现方式：

1. 状态窗口直接承载现有内容。
2. 状态窗口作为路由壳，判断后关闭自身并打开现有专用弹窗。

优先采用第 2 种方式，改动更小、回归风险更低。

## 9. 刷新与状态同步

所有成功的采购单操作结束后，统一执行：

```js
await loadTodoPage()
```

如果已有独立刷新方法，再按现有页面生命周期调用：

```js
await refreshPurchaseWorkbench()
```

刷新要求：

1. 保留当前模具号搜索条件。
2. 保留当前状态筛选条件。
3. 关闭已完成的业务窗口。
4. 清理当前采购单详情缓存中已失效的条目。
5. 重新计算第一层、第二层和第三层状态。
6. 不把旧采购单状态继续显示在树上。

刷新失败时：

- 保留原树数据。
- 在窗口内显示错误。
- 不把状态强行改为“已完成”。
- 提供重试入口。

## 10. 分步骤执行清单

### 阶段 0：建立基线

- [x] 确认当前工作区已有修改，不覆盖、不回滚用户修改。
- [x] 记录当前普通采购页面继续使用现有采购待办接口和状态函数。
- [x] 保存以下现有测试结果：
  - [x] `tests/purchase-workbench-parent-mold-filter.test.mjs`
  - [x] `tests/purchase-workbench-v2-contract.test.mjs`
- [x] 确认本次没有任何后端文件进入变更列表。

完成标准：

```text
git status 中只有手机端页面、手机端组件、手机端测试或文档变更。
```

### 阶段 1：整理三层展示模型

- [x] 保留 `normalWorkbenchRowsForStatus` 作为普通采购输入。
- [x] 复用现有 `groupPurchaseWorkbenchRows` 完成第一层到第二层的展示转换。
- [x] 复用 `purchaseWorkbenchRowIdentity` 生成采购申请唯一键。
- [x] 复用 `buildPurchaseOrderRows` 生成采购单唯一键和第三层汇总。
- [x] 复用 `workbenchRowType` 生成采购类型展示值。
- [x] 新增并复用 `workbenchRowDeliveryDate` 生成交期展示值。
- [x] 第一层继续调用 `workbenchProjectLabel`。
- [x] 复用 `workbenchPurchaseOrderRows` 读取第三层采购单。
- [x] 不修改接口返回对象，不给接口对象写入 UI 状态。

完成标准：

```text
给定一组接口原始行，可以稳定生成：
模具节点 -> 采购申请节点 -> 采购单节点。
同一采购单刷新前后 key 不变化。
```

### 阶段 2：改造普通采购树模板

- [x] 第一层保持模具号分组，并保留批次模具号去重规则。
- [x] 第二层只显示标题、采购类型、交期和状态。
- [x] 第三层只显示采购单号、采购类型、交期和状态。
- [x] 第三层增加展开方向图标并改为点击进入状态路由。
- [x] 移除树节点内直接显示的进度、供应商和明细表。
- [x] 保留必要的人工处理入口，但入口不能改变三层标题结构。
- [x] 第二层没有采购单时，不伪造第三层采购单。

完成标准：

```text
普通采购页面不会在树上直接渲染物料明细。
第二层和第三层的右侧状态来自各自 row。
```

### 阶段 3：新增采购单状态路由

- [x] 新增 `normalPurchaseOrderStatusKey`。
- [x] 新增 `resolveNormalPurchaseOrderAction`。
- [x] 新增 `openNormalPurchaseOrder`。
- [x] 为每种 `kind` 建立单元测试。
- [x] 确认状态判断优先级符合第 6.2 节。
- [x] 第三层点击调用状态路由，不再直接调用旧的详情展开函数。
- [x] 旧的 `toggleTodoDetails` 继续保留，用于窗口内部详情展开或兼容入口。

完成标准：

```text
同一个采购单只会命中一个窗口类型。
状态路由函数不发请求、不修改响应式数据。
```

### 阶段 4：接入现有窗口和处理逻辑

- [x] 待拆单接入 `openPublishInquiryPopup`。
- [x] 待报价接入报价状态内容。
- [x] 待价格审批接入 `openPriceApprovalPopup`。
- [x] 待接单接入接单队列内容。
- [x] 跟单中接入履约详情内容。
- [x] 人工/异常接入 `openManualDispatch` 或 `openPurchaseWorkbenchAction`。
- [x] 已完成接入只读详情。
- [x] 不重复实现 API 请求。
- [x] 不复制状态字典，路由工具只负责优先级，状态语义复用页面现有判断函数。

完成标准：

```text
每一种采购单状态都能打开明确窗口。
原有按钮操作仍然调用原有函数。
```

### 阶段 5：接入刷新闭环

- [x] 所有成功操作继续通过现有逻辑刷新采购待办。
- [x] 关闭成功操作窗口。
- [x] 保留搜索和筛选条件。
- [x] 重新计算三层节点状态。
- [x] 通过现有刷新函数和状态路由契约验证操作前后的状态入口。

完成标准：

```text
待拆单完成后，采购申请状态或采购单节点更新。
报价完成后，采购单状态更新。
接单完成后，采购单状态更新。
刷新后不出现重复采购单。
```

### 阶段 6：验证与发布

- [x] 运行普通采购结构测试。
- [x] 运行状态路由测试。
- [x] 运行已有采购工作台测试。
- [x] 执行 `git diff --check`。
- [ ] 真机验证窄屏布局（当前环境没有连接目标设备）。
- [x] 通过源码契约验证窗口关闭后沿用树状态和刷新入口。
- [x] 确认后端目录无变更。

### 阶段执行记录

本方案已完成代码实现和本机可执行验证：

```text
node --test tests/purchase-normal-order-status-routing.test.mjs \
  tests/purchase-normal-three-level-tree.test.mjs \
  tests/purchase-workbench-parent-mold-filter.test.mjs \
  tests/purchase-workbench-v2-contract.test.mjs
12 passed

git diff --check
通过

H5 开发服务 http://localhost:5173/
采购页面 SFC 请求返回 200，已触发 H5 编译，无新增编译错误。
```

`npm test` 的全量结果包含工作区原有的环境地址、后端源码契约和其他页面路由测试失败；本次新增的 12 项及相关采购工作台回归均通过，失败项不涉及本方案新增文件或普通采购三层路由。

当前机器未连接 Android/iOS 真机，也没有真实采购账号可执行写操作联调，因此真机窄屏、真实报价/接单提交和发布前灰度仍是发布前人工验收项，不在本次代码变更中伪造完成。

## 11. 测试用例

### 11.1 三层结构

| 编号 | 场景 | 预期 |
|---|---|---|
| T01 | 一个模具、一个采购申请、一个采购单 | 显示完整三层 |
| T02 | 一个模具、多个采购申请 | 第二层显示多条 |
| T03 | 一个采购申请、多个采购单 | 第三层显示多条 |
| T04 | 同一 `projectNo` 同时存在基础号和批次号 | 只显示批次模具号一级节点 |
| T05 | 第二层没有采购单 | 不生成虚假第三层 |
| T06 | 跨页返回同一采购申请 | 不产生重复第二层 |
| T07 | 跨页返回同一采购单 | 不产生重复第三层 |

### 11.2 展示字段

| 编号 | 场景 | 预期 |
|---|---|---|
| T08 | 第二层有采购类型和交期 | 左侧正确显示两项 |
| T09 | 第三层有采购类型和交期 | 左侧正确显示两项 |
| T10 | 没有交期 | 显示“待确认” |
| T11 | 状态存在于父子不同层 | 各层显示各自状态 |
| T12 | 状态标签过长 | 不遮挡标题，不撑破页面 |

### 11.3 状态路由

| 编号 | 状态 | 预期窗口 |
|---|---|---|
| T13 | 待拆单 | 拆单窗口 |
| T14 | 待报价 | 报价状态窗口 |
| T15 | 报价已齐/待价格审批 | 价格审批窗口 |
| T16 | 待接单 | 供应商接单状态窗口 |
| T17 | 跟单中 | 履约详情窗口 |
| T18 | 人工处理/异常 | 人工或异常处理窗口 |
| T19 | 已完成 | 只读详情窗口 |
| T20 | 多个状态字段冲突 | 按规定优先级只打开一个窗口 |

### 11.4 操作回归

| 编号 | 操作 | 预期 |
|---|---|---|
| T21 | 完成拆单 | 窗口关闭，树刷新 |
| T22 | 提交报价 | 窗口关闭，状态刷新 |
| T23 | 提交价格审批 | 窗口关闭，状态刷新 |
| T24 | 供应商接单处理 | 状态刷新 |
| T25 | 查看采购明细 | 不修改订单状态 |
| T26 | 关闭窗口 | 返回树并保留展开状态 |
| T27 | 刷新失败 | 保留旧数据并显示重试 |

### 11.5 隔离回归

| 编号 | 场景 | 预期 |
|---|---|---|
| T28 | 委外待报价 | 仍打开委外窗口 |
| T29 | 委外定标 | 仍打开委外定标窗口 |
| T30 | 普通采购待报价 | 不打开委外报价窗口 |
| T31 | 普通采购搜索 | 不影响委外搜索 |

## 12. 验收标准

只有同时满足以下条件才算完成：

1. 普通采购页面稳定显示模具号、采购申请号、采购单号三层结构。
2. 第一层使用批次模具号时，不显示重复的基础模具号。
3. 第二层和第三层只显示条目摘要，不直接展开完整业务明细。
4. 第二层显示采购申请号、采购类型、交期和状态。
5. 第三层显示采购单号、采购类型、交期和状态。
6. 点击第三层采购单号时，不同采购状态打开不同窗口。
7. 原有拆单、报价、接单、价格审批、履约和异常逻辑仍可用。
8. 普通采购不会误打开委外采购窗口。
9. 操作成功后树上的采购单状态会重新读取并更新。
10. 后端代码、接口、数据库和 Web 端没有任何改动。
11. 关键测试通过，且 `git diff --check` 通过。

## 13. 回滚方案

如果状态弹窗上线后出现严重问题，按以下顺序回滚：

1. 保留三层展示模型和展示样式。
2. 暂时将第三层点击回退到现有 `toggleTodoDetails(order)`。
3. 保留原有各业务操作函数，不删除新增路由函数。
4. 关闭新增状态弹窗组件的使用入口。
5. 重新运行三层结构和原有采购工作台测试。

回滚不得：

```text
删除后端代码
修改接口
恢复被用户改动的无关文件
删除原有拆单、报价、接单或履约逻辑
```

## 14. 最终文件变更建议

推荐变更文件：

```text
uniappApp/pages/purchase/aiConversation/index.vue
uniappApp/components/purchase/NormalPurchaseOrderStatusSheet.vue
uniappApp/tests/purchase-normal-three-level-tree.test.mjs
uniappApp/tests/purchase-normal-order-status-routing.test.mjs
```

只有确实需要补充手机端现有接口封装时，才允许修改：

```text
uniappApp/pages/purchase/api/purchase/aiWorkbench.js
```

禁止出现以下文件变更：

```text
management-system/**
```

本方案完成后，普通采购的职责边界应明确为：

```text
树：只负责定位模具、采购申请和采购单。
状态标签：只负责告诉用户当前阶段。
采购单窗口：负责处理当前采购单状态对应的业务。
后端：完全不改，继续提供现有数据和状态。
```
