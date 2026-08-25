# 采购主管“供应商/加工方异常协同”移动端对齐 Web 分步骤开发方案

日期：2026-08-17  
状态：待开发  
目标项目：`uniappApp`  
对齐基准：`management-system` Web 端采购主管待办  
目标页面：`pages/purchase/managerAiConversation/index.vue`  
目标角色：`purchase_manager`

---

## 1. 文档目的

本文用于指导在 UniApp 采购主管待办页面中补齐“供应商/加工方异常协同”功能，并确保展示、操作权限、接口、状态流转、幂等和刷新行为与 Web 端保持一致。

本文是可直接执行的开发清单。开发过程中必须按照本文定义的数据源、角色边界和状态条件实现，不允许通过前端伪造待办、根据文案猜测权限，或将采购员的异常操作原样复制给采购主管。

开发完成后的直接结果是：

1. 采购主管进入移动端“待办事项”即可看到与 Web 同源的异常协同面板。
2. 面板展示当前登录人可见的进行中、已归档异常。
3. 当前登录人是流程指定审批人时，可以批准或驳回扣款方案。
4. 主管可以核准扣款金额，并按 Web 规则选择扣款供应商、采购单和明细绑定。
5. 提交后由 ERP 更新异常协同事实和流程状态，移动端只负责展示与发起动作。
6. 采购主管不能在该页面执行采购员的“发起协商、确认供应商方案、执行归档”动作。

---

## 2. 已核实的代码现状

### 2.1 Web 端权威实现

Web 端采购主管待办使用以下实现：

```text
management-system/
└─ ruoyi-fastapi-backend/
   └─ agent/frontend/src/
      ├─ app/todo/page.tsx
      ├─ components/ProcurementExceptionTodoPanel.tsx
      └─ modules/procurement/exceptionTodo/procurementExceptionTodoApi.ts
```

其中：

- `app/todo/page.tsx` 决定采购主管待办中展示异常协同面板；
- `ProcurementExceptionTodoPanel.tsx` 是列表、卡片、状态和审批表单的权威前端参考；
- `procurementExceptionTodoApi.ts` 定义 Web 使用的查询和提交接口；
- Web 对 `purchase_user`、`purchase_manager`、`supplier` 使用同一批 ERP 异常事实，但根据角色和 `allowedActions` 生成不同操作。

### 2.2 UniApp 采购主管页面现状

目标页面：

```text
uniappApp/pages/purchase/managerAiConversation/index.vue
```

当前待办顺序为：

```text
采购主管待办事项
├─ 审批工具
├─ 当前待办任务
└─ 发起对账
```

当前页面没有“供应商/加工方异常协同”面板，也没有异常审批接口调用。

### 2.3 UniApp 已有可复用能力

采购员页面已经具备异常列表和采购员动作：

```text
uniappApp/pages/purchase/aiConversation/index.vue
```

已有 ERP 异常接口：

```text
uniappApp/api/purchase/aiWorkbench.js
uniappApp/pages/purchase/api/purchase/aiWorkbench.js
```

已有异常基础标准化工具：

```text
uniappApp/utils/supplierException.js
```

已有供应商回复组件：

```text
uniappApp/components/supplier-exception-workbench/supplier-exception-workbench.vue
```

必须注意：现有 `supplier-exception-workbench` 是供应商回复视角，采购员页面则是采购发起、确认和归档视角。二者都不能直接作为采购主管审批组件使用。

### 2.4 后端能力现状

后端已经提供全部所需接口和权限校验，不需要新增表或新增后端路由：

```text
GET  /api/agent/procurement/actions/production-exception-todos
GET  /api/agent/procurement/actions/production-exception-negotiation/launch-options
POST /api/agent/procurement/actions/production-exception-negotiation/approval-decision
```

后端以当前登录人、ERP 待办分配人和异常上的指定审批人作为最终权限依据。前端隐藏按钮只是交互约束，不是安全边界。

---

## 3. 本期范围

### 3.1 必须实现

1. 在采购主管待办页顶部新增异常协同面板。
2. 展示进行中、已归档数量。
3. 支持面板展开/收起。
4. 支持进行中、已归档切换。
5. 支持异常卡片展开/收起。
6. 展示异常基本事实、处理方式、协同类型和处理结果。
7. 对当前登录人可审批的异常显示主管审批表单。
8. 支持批准、驳回、核准金额和审批意见。
9. 支持选择或保留供应商/采购单/采购明细绑定。
10. 支持手动刷新、前台静默轮询和提交后刷新。
11. 支持幂等提交、版本冲突处理和重复点击隔离。
12. 补充工具函数、API 和页面契约测试。
13. 同步维护根 API 与采购分包运行时 API。

### 3.2 本期不实现

1. 不在采购主管页面发起新的供应商异常协商。
2. 不允许采购主管代替供应商提交处理方案。
3. 不允许采购主管代替采购员确认供应商方案。
4. 不允许采购主管执行采购归档。
5. 不新增异常、协商、审批数据库表。
6. 不修改 ERP 工作流定义。
7. 不把异常审批混入现有“审批工具”的通用采购审批卡片。
8. 不从角色队列摘要推算异常数量。
9. 不使用本地 mock 作为生产页面的数据来源。
10. 不修改 Web 端现有行为。

---

## 4. 强制业务边界

### 4.1 数据权威

以下数据只以 ERP 异常待办接口返回为准：

- 当前登录人能看到哪些异常；
- 当前异常是否属于进行中或已归档；
- 当前异常允许执行哪些动作；
- 当前流程版本；
- 当前协商版本；
- 当前责任供应商、采购单和采购明细；
- 当前采购确认金额；
- 当前异常处理结果。

前端不得通过以下方式补数据：

- 将角色队列中标题含“异常”的任务拼入异常列表；
- 根据 `purchase_manager` 角色直接认定所有异常都可审批；
- 根据状态文案“审批中”直接显示审批按钮；
- 在接口为空时构造示例卡片；
- 将采购员页面缓存的异常列表当作采购主管列表。

### 4.2 操作权限

采购主管审批按钮的唯一前端显示条件为：

```js
card.archived !== true
&& card.status === 'waiting_internal_approval'
&& card.allowedActions.includes('production_exception_internal_approval')
```

不能只判断角色，也不能只判断状态。

即使按钮已显示，后端仍会校验：

- 当前用户是否是异常指定审批人；
- 协商是否仍处于 `waiting_internal_approval`；
- 审批状态是否仍为 `pending`；
- `expectedVersion` 是否与数据库一致；
- 异常、协商、供应商、订单和订单明细绑定是否一致。

### 4.3 角色动作边界

| 流程阶段 | 典型状态 | 采购员 | 采购主管 |
|---|---|---:|---:|
| 发起协商 | `waiting_procurement` / `reopened` | 可操作 | 不可操作 |
| 供应商回复 | `pending_supplier` | 只读 | 只读 |
| 采购确认 | `supplier_replied` / `buyer_reviewing` | 可操作 | 不可操作 |
| 内部审批 | `waiting_internal_approval` | 只读 | 指定审批人可操作 |
| 执行/归档 | `buyer_confirmed` / `supplier_acknowledged` | 可操作 | 只读 |
| 已归档 | `archived` / `closed` / `completed` | 只读 | 只读 |

### 4.4 审批结果语义

- `approve`：批准当前扣款方案；允许核准金额；如审批阶段改变责任绑定，ERP 按现有规则作废原协商并退回责任采购重新协商。
- `reject`：驳回当前扣款方案，流程返回采购处理阶段。
- 前端提交成功不等于前端自行修改状态；必须重新查询 ERP 列表确认结果。

---

## 5. 目标页面结构

改造后的固定顺序：

```text
采购主管待办事项

供应商/加工方异常协同
├─ 进行中 N
├─ 已归档 N
└─ 异常卡片

审批工具
当前待办任务
发起对账
```

异常协同面板必须放在页面标题之后、“审批工具”之前。不得放入“当前待办任务”内部，因为两者数据源、状态和提交接口不同。

### 5.1 面板头部

固定内容：

```text
[图标] 供应商/加工方异常协同
       进行中 N 项 · 已归档 N 项
                         [刷新] [展开/收起]
```

行为：

1. 初始状态为收起，与 Web 代码默认值保持一致。
2. 点击“展开”只改变本地展示状态，不重新创建数据。
3. 点击“刷新”只刷新异常列表及绑定候选，不触发审批工具、对账和订单中心刷新。
4. 加载中刷新按钮禁用。
5. 面板收起时仍保留并展示数量。

### 5.2 状态筛选

展开后显示：

```text
[进行中 N] [已归档 N]
```

规则：

1. 默认选择 `active`。
2. 第一次加载结束后，如果进行中为 0、已归档大于 0，且用户尚未手动选择筛选项，则自动切到 `archived`。
3. 用户手动选择过筛选项后，不再自动切换。
4. 筛选只在前端切换接口返回的 `items` 与 `archivedItems`，不额外拼接。

### 5.3 卡片摘要

移动端采用两行摘要，避免窄屏横向溢出：

```text
[展开图标] [业务异常] [扣款协商] 处理方式：退款/退货
青岛韩跃金属制品有限公司 · 发起 2026/08/15 · 审批中
```

字段对应：

| 展示字段 | 数据优先级 |
|---|---|
| 异常分类 | `originExceptionLabel` / `origin_exception_label` / `业务异常` |
| 协同类型 | `collaborationMode` / `collaboration_mode` / `handleType` |
| 处理方式 | 采购确认结果、供应商提议、协商决定，按此顺序取第一个非空值 |
| 对方名称 | `supplierName` / `supplier_name` / `counterpartyName` |
| 发起时间 | 最新协商 `createdAt`，否则异常 `reportedAt` / `createdAt` |
| 状态 | 按第 8 节状态映射 |

### 5.4 卡片详情

展开后至少展示：

| 字段 | 空值展示 |
|---|---|
| 异常单号 | 自动按 `EXC-xxxxxx` 兜底 |
| 采购单号 | `未绑定采购单` |
| 责任供应商 | `待核对` |
| 模具号 | `-` |
| 影响数量 | `-` |
| 发起日期 | `-` |
| 异常问题 | `异常信息待核对` |
| 处理方式 | `-` |
| 采购确认金额 | 不存在时不展示金额行 |
| 供应商说明 | 空时不展示 |
| 采购确认说明 | 空时不展示 |

如接口返回 `lineItems` / `line_items`，显示只读明细：

- 物料/零件；
- 订单数量；
- 涉及数量；
- 单位；
- 单价和小计（仅金额型方案）。

主管页面不得编辑采购确认交期、处理数量、处理方式和供应商回复内容。这些是采购确认草稿的一部分，主管只审批结论、核准金额、绑定和审批意见。

### 5.5 审批表单

只有 `card.actionable === true` 时显示：

```text
审批供应商扣款方案
说明：可核准扣款金额；如调整责任供应商或订单，原协商作废并退回责任采购重新协商。

审批结论       [批准 / 驳回]
扣款业务绑定   [供应商 · 模具 · 采购单 · 明细]
核准扣款金额   [输入框，留空沿用采购确认金额]
审批意见       [多行文本，必填]

[提交审批]
```

表单规则：

1. 审批结论默认 `approve`。
2. 业务绑定默认当前异常绑定。
3. 当前绑定即使不在 `launch-options` 中，也必须作为第一项兜底选项。
4. 核准金额默认采购确认金额。
5. 核准金额允许留空；留空时不提交 `approvedAmount`，由后端沿用采购确认金额。
6. 核准金额非空时必须是有限数字且不得小于 0。
7. 审批意见去除首尾空格后必须非空。
8. 提交前必须二次确认。
9. 提交中禁用当前卡片所有审批输入和按钮。
10. 一个卡片提交中时，不锁定其他卡片的展开，但禁止再次提交任何审批，避免并发状态混乱。

二次确认文案：

```text
标题：确认提交异常审批
批准：确认批准异常单 {exceptionNo}？核准金额：{amount 或“沿用采购确认金额”}
驳回：确认驳回异常单 {exceptionNo}？驳回后将返回采购处理阶段。
```

---

## 6. 技术落法与文件清单

采用“主管专用组件 + 主管适配器 + 复用 ERP API”的结构。

### 6.1 新增文件

```text
uniappApp/
├─ components/
│  └─ purchase-manager-exception-workbench/
│     └─ purchase-manager-exception-workbench.vue
├─ utils/
│  └─ purchaseManagerException.js
└─ tests/
   └─ purchase-manager-exception-mobile-web-parity.test.mjs
```

### 6.2 修改文件

```text
uniappApp/
├─ pages/purchase/managerAiConversation/index.vue
├─ api/purchase/aiWorkbench.js
└─ pages/purchase/api/purchase/aiWorkbench.js
```

### 6.3 不修改文件

```text
uniappApp/components/supplier-exception-workbench/supplier-exception-workbench.vue
uniappApp/pages/purchase/aiConversation/index.vue
management-system/**
```

本期不顺带重构采购员大页面。先用独立组件完成主管闭环，降低回归范围。

### 6.4 API 归属要求

异常接口属于 ERP `BASE_URL`，必须通过 `http` / `api/request.js` 调用。

禁止将异常接口加入 `purchaseManagerAiConversationApi` 后通过其 `caigouRequest` 访问，因为该请求基址是 `CAIGOU_API_URL`，与异常 ERP 路由的服务归属不一致。

---

## 7. API 契约

### 7.1 查询异常待办

请求：

```http
GET /api/agent/procurement/actions/production-exception-todos
Authorization: Bearer <token>
```

兼容以下响应包络：

```js
{
  code: 200,
  data: {
    items: [],
    archivedItems: []
  }
}
```

同时兼容：

- `data.archived_items`；
- `data.rows`；
- 顶层 `items`、`rows`、`archivedItems`、`archived_items`；
- 直接数组响应。

统一返回：

```js
{
  code: 200,
  message: 'success',
  data: {
    items: [],
    archivedItems: []
  }
}
```

### 7.2 查询绑定候选

请求：

```http
GET /api/agent/procurement/actions/production-exception-negotiation/launch-options
```

统一返回：

```js
{
  code: 200,
  data: {
    orders: [
      {
        supplierId: 91,
        supplierName: '供应商名称',
        orderId: 701,
        orderNo: 'PO20260815001',
        moldNo: 'M250238-P4',
        lines: [
          {
            orderDetailId: 702,
            materialNo: 'MAT-001',
            materialName: '材料名称',
            partNo: '',
            partName: '',
            orderQuantity: 10,
            unit: '件'
          }
        ]
      }
    ]
  }
}
```

候选值统一编码为：

```text
supplierId:orderId:orderDetailId
```

候选展示文本统一为：

```text
供应商名称 · 模具号 · 采购单号 · 物料号/零件号
```

### 7.3 提交审批

请求：

```http
POST /api/agent/procurement/actions/production-exception-negotiation/approval-decision
Content-Type: application/json
Idempotency-Key: erp-exception:{exceptionId}:approval:{expectedVersion}
```

批准示例：

```js
{
  exceptionId: 9,
  negotiationId: 15,
  supplierId: 91,
  orderId: 701,
  orderDetailId: 702,
  expectedVersion: 3,
  tenantId: 1,

  approvalDecision: 'approve',
  approvalBindingKey: '91:701:702',
  approvedAmount: 125.50,
  approvalReason: '同意本次扣款方案',
  idempotencyKey: 'erp-exception:9:approval:3'
}
```

驳回示例：

```js
{
  exceptionId: 9,
  negotiationId: 15,
  supplierId: 91,
  orderId: 701,
  orderDetailId: 702,
  expectedVersion: 3,
  tenantId: 1,

  approvalDecision: 'reject',
  approvalBindingKey: '91:701:702',
  approvalReason: '扣款依据不足，请重新核对',
  rejectReason: '扣款依据不足，请重新核对',
  idempotencyKey: 'erp-exception:9:approval:3'
}
```

驳回时同时提交 `approvalReason` 和 `rejectReason`。前者与 Web 表单字段一致，后者确保后端驳回原因被正确持久化。

API 实现必须：

1. 使用 `http.post`；
2. 设置 `timeout: 120000`；
3. 将 `payload.idempotencyKey` 同时放入 `Idempotency-Key` 请求头；
4. 检查 HTTP 成功后的语义响应；
5. 当 `success === false` 或 `code` 不是 `0/200` 时返回失败；
6. 不吞掉后端返回的业务错误文案。

---

## 8. 状态标准化

### 8.1 归档判断

任一条件满足即视为已归档：

```js
archiveStatus in ['archived', 'closed', 'completed', 'cancelled']
|| todoStatus in ['done', 'closed', 'completed', 'cancelled']
|| status in ['archived', 'closed', 'completed', 'cancelled']
```

### 8.2 主管状态文案

| 原始状态 | 主管端文案 |
|---|---|
| 已归档条件成立 | 已归档 |
| `pending_supplier` / `waiting_supplier_reply` | 待供应商处理 |
| `waiting_internal_approval` | 审批中 |
| `supplier_replied` / `buyer_reviewing` | 采购处理中 |
| `buyer_confirmed` / `supplier_acknowledged` | 待采购执行 |
| 其他进行中状态 | 处理中 |

`waiting_internal_approval` 固定显示“审批中”，与当前 Web 卡片文案保持一致。当前登录人可操作时，通过卡片内“审批供应商扣款方案”和提交按钮表达“待你审批”，不另造“待审批”状态文案。

### 8.3 协同类型文案

| 原始值 | 文案 |
|---|---|
| `deduction` | 扣款协商 |
| `supplier_choice` | 供应商方案协商 |
| `rectification` | 整改协同 |
| 其他 | 供应商/加工方异常协同 |

### 8.4 处理方式文案

| 原始值 | 文案 |
|---|---|
| `refund_return` | 退款/退货 |
| `supplement_price` | 补价 |
| `replacement` | 换货/补料 |
| `no_adjustment` | 无需调整 |
| `partial_adjustment` | 部分调整 |

---

## 9. 前端数据模型

在 `utils/purchaseManagerException.js` 中输出统一卡片模型：

```js
{
  id: 'purchase-manager-exception-9',
  exceptionId: '9',
  exceptionNo: 'EXC-000009',
  negotiationId: '15',
  orderId: '701',
  orderDetailId: '702',
  orderNo: 'PO20260815001',
  supplierId: '91',
  supplierName: '供应商名称',
  moldNo: 'M250238-P4',
  affectedQty: '10',
  unit: '件',
  reason: '异常问题',

  status: 'waiting_internal_approval',
  statusLabel: '审批中',
  archived: false,
  archivedAt: '',
  allowedActions: ['production_exception_internal_approval'],
  actionable: true,

  collaborationMode: 'deduction',
  collaborationLabel: '扣款协商',
  handlingDecision: 'refund_return',
  handlingDecisionLabel: '退款/退货',
  startedAt: '2026-08-15T10:00:00',

  approvedAmount: '125.50',
  currency: 'CNY',
  lineItems: [],
  supplierReplyRemark: '',
  buyerConfirmedRemark: '',

  binding: {
    exceptionId: 9,
    negotiationId: 15,
    supplierId: 91,
    orderId: 701,
    orderDetailId: 702,
    expectedVersion: 3,
    tenantId: 1
  },
  currentBindingKey: '91:701:702',
  bindingOptions: [],
  raw: {}
}
```

工具文件必须导出：

```js
normalizePurchaseManagerExceptionCards(rows, archiveMode, launchOrders)
createPurchaseManagerExceptionApprovalForm(card)
validatePurchaseManagerExceptionApproval(card, form)
buildPurchaseManagerExceptionApprovalPayload(card, form)
purchaseManagerExceptionStatusLabel(card)
purchaseManagerExceptionBindingOptions(card, launchOrders)
```

实现要求：

1. 内部可以调用 `normalizeSupplierExceptionCards` 获取已有基础卡片，避免重复实现异常编号、行项目和绑定标准化。
2. 不修改 `normalizeSupplierExceptionCards` 的现有返回语义，避免影响供应商和采购员页面。
3. 新增的主管适配器只负责主管状态、主管动作和审批 payload。
4. 所有 camelCase/snake_case 兼容集中在工具文件，不散落到模板中。

---

## 10. 分步骤开发任务

## 步骤 0：建立基线

### 操作

1. 记录当前分支和工作区状态。
2. 不覆盖或回退工作区中与本任务无关的修改。
3. 执行现有 UniApp 自动化测试：

```powershell
cd D:\工作\1\uniappApp
npm test
```

4. 如果基线已有失败，记录失败用例和错误，不把既有失败归到本次改造。

### 完成标准

- 已保存测试基线；
- 已确认目标文件是否存在用户未提交修改；
- 没有执行 `git reset --hard`、`git checkout --` 等破坏性命令。

---

## 步骤 1：先增加主管异常适配器测试

### 新增文件

```text
tests/purchase-manager-exception-mobile-web-parity.test.mjs
```

### 先写以下失败测试

1. 进行中和已归档分组。
2. 重复 `exceptionId` 去重。
3. 只有 `waiting_internal_approval + production_exception_internal_approval` 可操作。
4. 仅有状态、没有 `allowedActions` 时不可操作。
5. 当前绑定不在候选列表时自动添加兜底项。
6. `approvalBindingKey` 格式为三段数字或非空 ID。
7. 审批意见为空时校验失败。
8. 金额为空时允许提交并从 payload 中省略。
9. 金额为负数或非数字时校验失败。
10. 批准 payload 包含 `approvalDecision`、绑定、版本和幂等键。
11. 驳回 payload 同时包含 `approvalReason`、`rejectReason`。
12. 幂等键格式固定为 `erp-exception:{exceptionId}:approval:{expectedVersion}`。

### 完成标准

- 新测试因适配器尚未实现而失败；
- 失败原因是缺少目标能力，不是测试语法错误。

---

## 步骤 2：实现主管异常适配器

### 新增文件

```text
utils/purchaseManagerException.js
```

### 实现顺序

1. 实现安全的 `record`、`list`、`firstValue`、`firstText`、`compact` 私有函数。
2. 调用 `normalizeSupplierExceptionCards` 得到基础异常卡片。
3. 从 `raw.latestNegotiation`、`raw.latest_negotiation`、`raw.negotiation`、供应商回复和原始行中读取审批字段。
4. 构造稳定卡片 ID，不把数组下标作为唯一业务标识。
5. 计算 `allowedActions`。
6. 严格计算 `actionable`。
7. 生成状态文案和只读结果。
8. 将 `launchOrders` 展平为绑定候选。
9. 添加当前绑定兜底候选。
10. 实现表单默认值。
11. 实现校验函数。
12. 实现审批 payload。

### 绑定候选去重规则

使用以下 key 去重：

```js
`${supplierId}:${orderId}:${orderDetailId}`
```

去重后保持接口原始顺序；当前绑定不在列表时插入列表首位。

### 完成标准

- 步骤 1 的适配器测试全部通过；
- 不修改采购员和供应商现有工具函数的对外行为。

---

## 步骤 3：补充 ERP API

### 修改文件

```text
api/purchase/aiWorkbench.js
pages/purchase/api/purchase/aiWorkbench.js
```

### 增加方法

两份文件均增加：

```js
async listProductionExceptionTodos()
async listProductionExceptionLaunchOptions()
async submitProductionExceptionApproval(payload = {})
```

前两个方法如果已经存在，只核对响应标准化，不重复定义。

`submitProductionExceptionApproval` 固定调用：

```text
/api/agent/procurement/actions/production-exception-negotiation/approval-decision
```

### 镜像要求

由于采购分包页面运行时从 `pages/purchase/api` 引用 API，根目录 API 和分包 API 必须同时具备相同方法、路径、超时、幂等请求头和错误语义。

不得只改：

```text
api/purchase/aiWorkbench.js
```

否则源码测试可能通过，但采购分包真机运行仍缺少方法。

### 错误返回

失败统一返回：

```js
{
  code: 500,
  message: error.message || '供应商异常审批失败'
}
```

如果请求工具能够取得真实 HTTP 状态码，应保留 `statusCode`。不得将 403、409、422 的后端文案替换为统一“网络错误”。

### 完成标准

- 两份 API 都有三个目标方法；
- 两份 API 都使用 ERP `http`；
- 提交带 `Idempotency-Key`；
- API 静态契约测试通过。

---

## 步骤 4：开发采购主管异常组件

### 新增文件

```text
components/purchase-manager-exception-workbench/purchase-manager-exception-workbench.vue
```

### Props

```js
{
  items: { type: Array, default: () => [] },
  archivedItems: { type: Array, default: () => [] },
  launchOrders: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  warning: { type: String, default: '' },
  submittingKey: { type: String, default: '' }
}
```

### Emits

```js
['refresh', 'submit']
```

提交事件结构：

```js
emit('submit', {
  key: card.id,
  card,
  form: { ...form },
  payload: buildPurchaseManagerExceptionApprovalPayload(card, form)
})
```

### 组件内部状态

```js
const expanded = ref(false)
const filter = ref('active')
const filterChosenByUser = ref(false)
const expandedCards = reactive({})
const forms = reactive({})
const formErrors = reactive({})
```

### 组件行为

1. `items` 或 `archivedItems` 变化后重新标准化卡片。
2. 已存在的本地表单草稿不得被 12 秒静默刷新覆盖。
3. 卡片版本变化、卡片已不再可操作或卡片离开列表时，删除对应旧草稿。
4. 展开卡片时初始化表单。
5. 切换审批结论不清空意见和金额。
6. 点击提交先执行本地校验。
7. 校验通过后 emit，不直接调用 API。
8. 提交失败保留表单内容。
9. 提交成功由父页面刷新后，组件根据新列表清理已完成卡片草稿。

### 空状态

```text
active：暂无进行中的异常
archived：暂无已归档异常
```

### 警告状态

`launch-options` 失败时展示非阻断警告：

```text
可调整的供应商/采购单读取失败，当前审批仅可保留原业务绑定。
```

组件仍应通过当前绑定兜底项允许批准或驳回，不得因为候选接口失败隐藏整个异常列表。

### 完成标准

- 组件不直接依赖页面会话状态；
- 组件不调用采购员的发起、确认和归档 API；
- 模板中不存在大段 snake_case 兼容判断；
- 窄屏不会横向溢出。

---

## 步骤 5：接入采购主管页面

### 修改文件

```text
pages/purchase/managerAiConversation/index.vue
```

### 5.1 模板接入

在以下节点之后：

```vue
<view class="page-title-row">
  <text class="view-title">采购主管待办事项</text>
</view>
```

插入：

```vue
<purchase-manager-exception-workbench
  :items="managerExceptionRows"
  :archived-items="managerExceptionArchivedRows"
  :launch-orders="managerExceptionLaunchOrders"
  :loading="managerExceptionLoading"
  :error="managerExceptionError"
  :warning="managerExceptionWarning"
  :submitting-key="managerExceptionSubmittingKey"
  @refresh="loadManagerExceptionTodos()"
  @submit="submitManagerExceptionApproval"
/>
```

必须位于“审批工具”面板之前。

### 5.2 导入

增加：

```js
import { purchaseAiWorkbenchApi } from '../api/purchase/aiWorkbench'
import PurchaseManagerExceptionWorkbench from '../../../components/purchase-manager-exception-workbench/purchase-manager-exception-workbench.vue'
```

如果项目 easycom 已自动注册组件，仍建议保留显式 import，便于分包依赖分析和契约测试。

### 5.3 页面状态

增加：

```js
const managerExceptionRows = ref([])
const managerExceptionArchivedRows = ref([])
const managerExceptionLaunchOrders = ref([])
const managerExceptionLoading = ref(false)
const managerExceptionError = ref('')
const managerExceptionWarning = ref('')
const managerExceptionSubmittingKey = ref('')
let managerExceptionRefreshing = false
let managerExceptionPollTimer = null
```

### 5.4 加载函数

实现：

```js
async function loadManagerExceptionTodos(options = {})
```

固定行为：

1. 如果已有请求进行中，直接返回，不重复发请求。
2. 非静默加载设置 `managerExceptionLoading = true`。
3. 使用并行但互不连坐的方式读取待办和绑定候选。
4. 待办读取成功：替换 `items`、`archivedItems`。
5. 待办读取失败：
   - 首次/手动加载显示 `managerExceptionError`；
   - 静默加载保留旧数据，不清空卡片；
6. 候选读取失败：保留旧候选，设置 `managerExceptionWarning`；
7. 成功后清空对应 error/warning；
8. finally 恢复 loading 和请求锁。

建议使用 `Promise.allSettled`，确保候选接口失败不影响异常列表展示。

### 5.5 提交函数

实现：

```js
async function submitManagerExceptionApproval({ key, card, payload })
```

固定流程：

1. 如果 `managerExceptionSubmittingKey` 非空，直接返回。
2. 使用 `uni.showModal` 展示第 5.5 节定义的二次确认文案。
3. 用户取消则结束，不改变草稿。
4. 设置 `managerExceptionSubmittingKey = key`。
5. 调用 `purchaseAiWorkbenchApi.submitProductionExceptionApproval(payload)`。
6. `code !== 200` 按失败处理。
7. 成功后显示：
   - 批准：`异常扣款方案已批准`；
   - 驳回：`异常扣款方案已驳回`；
8. 成功后并行刷新：
   - 异常列表和候选；
   - `loadRoleTasks()`，同步主管角色队列数量；
9. 失败时保留草稿和展开状态。
10. finally 清空提交 key。

### 5.6 冲突错误处理

错误文案包含以下内容时，按状态冲突处理：

```text
版本
状态已变化
没有待处理的内部审批
已处理
expectedVersion
```

处理方式：

1. 提示：`该异常状态已变化，正在刷新最新数据。`
2. 立即静默刷新异常列表。
3. 不复用旧 payload 再次自动提交。

403/权限错误：

1. 展示后端真实文案；
2. 立即刷新列表；
3. 不跳转到采购员页面；
4. 不通过前端放宽 `allowedActions`。

### 完成标准

- 面板位置正确；
- 页面首次加载能并行读到异常；
- 手动刷新只刷新异常；
- 提交成功同步异常和角色队列；
- 失败后草稿仍在。

---

## 步骤 6：接入刷新和生命周期

### 常量

```js
const MANAGER_EXCEPTION_REFRESH_INTERVAL = 12 * 1000
```

### 启动条件

只有同时满足以下条件时启动轮询：

```js
页面在前台
&& currentMode.value === PAGE_MODE.TODO
&& 已通过 authGuard
```

### 函数

实现：

```js
function startManagerExceptionPolling()
function stopManagerExceptionPolling()
```

要求：

1. 启动前先停止旧 timer，确保最多一个定时器。
2. 定时器只调用 `loadManagerExceptionTodos({ silent: true })`。
3. 静默轮询不显示全屏/面板 loading，不折叠卡片，不覆盖表单草稿。
4. `onHide`、`onUnload` 必须停止。
5. 切换到订单中心或聊天模式时停止。
6. 切回待办时立即静默刷新一次并启动。
7. 提交中跳过轮询，提交完成后主动刷新。

### 修改现有函数

`refreshTodoPage` 改为：

```js
async function refreshTodoPage() {
  await Promise.all([
    loadManagerExceptionTodos(),
    loadApprovalInbox(),
    loadRoleTasks(),
    refreshReconcilePanel()
  ])
}
```

`changeMode` 增加：

```js
if (mode === PAGE_MODE.TODO) {
  void loadManagerExceptionTodos({ silent: true })
  startManagerExceptionPolling()
} else {
  stopManagerExceptionPolling()
}
```

`onHide`、`onUnload` 在原有对账轮询停止逻辑之外增加异常轮询停止逻辑。

### 完成标准

- 前后台切换不会产生多个 timer；
- 聊天和订单中心不持续请求异常接口；
- 12 秒刷新不会刷新整个对账面板。

---

## 步骤 7：样式实现

### 视觉基准

沿用 Web 红色异常语义，但适配移动端：

- 面板边框：浅红；
- 卡片左边框：深红；
- 协同类型：浅红或浅橙标签；
- 状态：绿色/橙色胶囊；
- 批准按钮：当前系统绿色主按钮；
- 驳回选项：红色危险语义；
- 普通说明：灰色。

### 窄屏强制要求

以下容器必须有 `min-width: 0`：

- 面板标题复制区；
- 卡片标题区；
- 供应商名称；
- 采购单号；
- 绑定 picker 文本；
- 明细物料/零件文本；
- 表单输入所在 grid item。

长文本使用：

```css
overflow-wrap: anywhere;
word-break: break-word;
```

禁止依赖只在 H5 生效的 hover 行为。

### 推荐布局

- 面板头部：`grid-template-columns: auto minmax(0, 1fr) auto`；
- 两个操作按钮可在小屏换行；
- 详情事实：两列网格；异常问题和异常单号可跨两列；
- 审批表单：手机端单列；
- 底部提交按钮宽度 100%；
- textarea 固定最小高度，允许内容滚动或自动增高。

### 完成标准

- 375px 宽 H5 无横向滚动；
- Android 长单号不撑破卡片；
- picker 弹层能完整展示绑定候选；
- 键盘弹出后仍可滚动到审批意见和按钮。

---

## 步骤 8：补齐自动化测试

### 8.1 适配器测试

覆盖步骤 1 中的全部数据测试。

### 8.2 页面静态契约

断言采购主管页面包含：

```text
purchase-manager-exception-workbench
loadManagerExceptionTodos
submitManagerExceptionApproval
MANAGER_EXCEPTION_REFRESH_INTERVAL
startManagerExceptionPolling
stopManagerExceptionPolling
```

并断言组件位于“审批工具”之前。

### 8.3 API 静态契约

分别读取：

```text
api/purchase/aiWorkbench.js
pages/purchase/api/purchase/aiWorkbench.js
```

断言两者都包含：

```text
production-exception-todos
production-exception-negotiation/launch-options
production-exception-negotiation/approval-decision
Idempotency-Key
```

### 8.4 越权回归断言

主管组件不得包含：

```text
production-exception-negotiation/buyer-confirm
production-exception-negotiation/archive
production-exception-negotiation/supplier-reply
确认并发起协商
确认并归档
提交处理方案
```

### 8.5 执行命令

```powershell
cd D:\工作\1\uniappApp
node --test tests/purchase-manager-exception-mobile-web-parity.test.mjs
npm test
```

### 完成标准

- 新增测试通过；
- 全量 UniApp 测试通过，或只剩步骤 0 已记录的既有失败；
- 没有通过放宽正则、删除断言来掩盖回归。

---

## 步骤 9：联调验证

### 9.1 准备数据

至少准备以下数据：

1. 一条 `waiting_internal_approval` 且当前采购主管为指定审批人的扣款异常；
2. 一条 `waiting_internal_approval` 但当前用户不是指定审批人的异常；
3. 一条已归档异常；
4. 一条已被其他端处理、用于制造版本冲突的异常；
5. 一条当前绑定不在 `launch-options` 的历史异常。

### 9.2 查询验证

用同一采购主管账号分别打开：

```text
Web：/ai/role-conversation/purchase-manager
UniApp：/pages/purchase/managerAiConversation/index
```

核对：

- 进行中数量；
- 已归档数量；
- 异常单号；
- 责任供应商；
- 采购单；
- 处理方式；
- 发起时间；
- 状态；
- 当前可操作项。

### 9.3 批准验证

1. 展开待审批卡片。
2. 保留原绑定。
3. 修改核准金额。
4. 填写审批意见。
5. 提交批准。
6. 验证移动端提示成功。
7. 验证该主管待办刷新。
8. 验证采购员端进入执行阶段。
9. 验证 Web 端结果和金额一致。
10. 验证数据库只有一条审批证据，不因重复点击写入两次。

### 9.4 驳回验证

1. 选择驳回。
2. 填写原因。
3. 提交。
4. 验证异常返回采购处理阶段。
5. 验证驳回原因在 Web/ERP 可见。
6. 验证主管不再能重复处理。

### 9.5 改绑验证

1. 选择不同的供应商/采购单/明细绑定。
2. 提交批准。
3. 验证原协商按 ERP 规则作废。
4. 验证异常返回责任采购重新协商。
5. 验证移动端不错误显示为“已批准待归档”。

### 9.6 冲突验证

1. Web 和移动端同时打开同一审批。
2. Web 先提交。
3. 移动端使用旧版本提交。
4. 验证移动端提示状态变化。
5. 验证移动端自动刷新且不再次自动提交。

### 9.7 权限验证

1. 使用非指定审批人账号进入。
2. 验证卡片不显示提交表单，或接口根本不返回该待办。
3. 直接构造请求调用审批接口。
4. 验证后端返回 403。
5. 验证移动端未把 403 转成成功或空结果。

### 完成标准

- 查询、批准、驳回、改绑、冲突、权限六类场景全部通过；
- Web、移动端和 ERP 最终事实一致。

---

## 步骤 10：真机与 H5 验证

### H5

1. 375px、390px、430px 三种宽度检查。
2. 检查长供应商名称、长异常单号和长审批意见。
3. 检查刷新期间卡片不闪空。
4. 检查筛选切换和卡片展开。

### Android

1. 检查 picker 候选展示。
2. 检查数字键盘输入金额。
3. 检查 textarea 输入和页面滚动。
4. 检查退到后台后停止轮询。
5. 回到前台后立即刷新且只有一个轮询。
6. 检查弱网和超时提示。

### 完成标准

- H5 和 Android 均可完成一次批准和一次驳回；
- 无横向溢出；
- 无重复请求风暴；
- 无重复提交。

---

## 步骤 11：发布前检查

### 代码检查

- [ ] 主管组件没有采购员/供应商动作。
- [ ] `actionable` 同时判断状态和 `allowedActions`。
- [ ] API 走 ERP `BASE_URL`。
- [ ] 根 API 和分包 API 同步。
- [ ] 请求头包含幂等键。
- [ ] payload 包含 `expectedVersion`。
- [ ] 驳回同时传两个原因字段。
- [ ] 静默刷新不清空旧数据和草稿。
- [ ] 页面离开后停止 timer。
- [ ] 提交成功后重新查询 ERP。

### 测试检查

- [ ] 新增测试通过。
- [ ] UniApp 全量测试通过。
- [ ] Web/移动端数量一致。
- [ ] 批准链路通过。
- [ ] 驳回链路通过。
- [ ] 改绑链路通过。
- [ ] 版本冲突通过。
- [ ] 非审批人权限通过。
- [ ] Android 真机通过。

---

## 11. 失败处理矩阵

| 场景 | 页面行为 | 是否保留旧数据 | 是否自动重试 |
|---|---|---:|---:|
| 首次列表加载失败 | 面板展示错误和刷新按钮 | 无旧数据 | 否 |
| 静默列表刷新失败 | 不打断操作，可记录日志 | 是 | 下个周期 |
| 候选加载失败 | 展示非阻断警告，只保留当前绑定 | 是 | 下个周期/手动刷新 |
| 提交网络失败 | Toast 提示，保留草稿 | 是 | 否 |
| 版本冲突 | 提示状态变化并刷新 | 刷新前保留 | 只刷新，不重提 |
| 403 | 展示后端权限文案并刷新 | 刷新前保留 | 否 |
| 401 | 沿用统一登录失效处理 | 不保证 | 否 |
| 422 参数错误 | 展示具体字段错误，保留草稿 | 是 | 否 |
| 重复点击 | 第二次点击直接忽略 | 是 | 不适用 |

---

## 12. 验收标准

### 12.1 功能验收

1. 采购主管待办页存在“供应商/加工方异常协同”面板。
2. 面板位置与 Web 一致，位于其他待办工具之前。
3. 进行中、已归档数量来自 ERP 同一接口。
4. 异常详情字段与 Web 一致。
5. 只有当前流程指定审批人可提交审批。
6. 批准、驳回、金额核准和绑定选择均可用。
7. 提交后状态与 Web、ERP 一致。
8. 已归档卡片只读。

### 12.2 安全验收

1. 主管不能发起协商。
2. 主管不能代供应商回复。
3. 主管不能代采购确认。
4. 主管不能执行归档。
5. 旧版本不能覆盖新状态。
6. 重复提交不能产生重复审批证据。

### 12.3 性能验收

1. 首屏异常、审批、角色任务和对账并行加载，不串行阻塞。
2. 12 秒轮询只刷新异常，不刷新整个待办页。
3. 同一时刻最多一个异常列表请求。
4. 页面后台不轮询。
5. 静默刷新不导致卡片闪烁或表单重置。

### 12.4 UI 验收

1. 375px 宽无横向滚动。
2. 长单号和长供应商名称不撑破卡片。
3. 提交按钮不会被软键盘永久遮挡。
4. 加载、空、错误、警告、提交中状态均有明确反馈。

---

## 13. 推荐提交拆分

建议拆成三个提交，便于评审和回滚：

### 提交 1：适配器与 API

```text
feat(purchase-manager): add exception approval model and ERP api
```

包含：

- `utils/purchaseManagerException.js`
- 两份 `aiWorkbench.js`
- 适配器/API 测试

### 提交 2：组件与页面接入

```text
feat(purchase-manager): add supplier exception approval workbench
```

包含：

- 主管异常组件
- 采购主管页面接入
- 轮询和生命周期
- 页面静态契约测试

### 提交 3：联调修正

```text
fix(purchase-manager): align exception approval interaction with web
```

只包含联调发现的字段、样式或错误处理修正，不夹带无关重构。

---

## 14. 最终交付物

开发结束后必须交付：

1. 采购主管异常协同组件；
2. 主管异常适配器；
3. 两份同步的 ERP API 实现；
4. 采购主管页面接入；
5. 自动化测试；
6. Web/H5/Android 联调结果；
7. 批准、驳回、改绑、冲突、权限场景的验证记录。

只有代码合入但未完成真实审批链路验证，不视为本功能完成。
