# 总经理价格审批 UniApp 迁移开发文档

日期：2026-07-14  
状态：代码实现完成，待真机联调  
目标端：`uniappApp`  
参考端：`management-system` Web 前端

## 0. 实施基线修订（2026-07-14）

联调确认后，移动端价格审批统一采用 Web 同源的 `price_approval_todo + todoId` 链路：

- 列表读取 `GET /api/sessions/role-queue/general_manager`，不再调用审批 bootstrap。
- 只展示 `sourceMode === 'price_approval_todo'` 且具有有效 `todoId` 的总经理价格审批行。
- 详情请求固定令 `requestId = taskId = todoId`，并携带 `sourceMode: 'price_approval_todo'`。
- 通过、驳回请求固定令 `requestId = taskId = todoId`，不依赖 `approvalIds` 或 `groupId`。
- `price_approval_group` 仅为历史兼容链路，不进入移动端列表、详情或提交。

本文后续涉及 bootstrap、`price_approval_group`、`approvalIds` 或 `groupId` 的示例均为实施前方案，以上述修订为准。

## 1. 文档目标

本文档用于指导开发人员把 Web 端已经存在的“总经理价格审批”前端能力迁移到 UniApp：

```text
首页
└─ 总经理 AI 对话
   └─ 待办事项
      └─ 价格审批
         ├─ 查看待审批列表
         ├─ 查看价格审批详情
         ├─ 通过
         └─ 驳回
```

完成后，总经理可以在手机端完成与 Web 端一致的价格审批闭环，不必跳转到只读价格列表或通用流程待办页面。

## 2. 本次范围

### 2.1 必须实现

1. 在“总经理 AI 对话”的待办页展示价格审批待办。
2. 价格审批与现有对账待办分区展示，不能混成一类任务。
3. 展示审批单概要、供应商、当前节点、待审批数量。
4. 展示物料、规格、供应商、报价参考、审批单价和明细状态。
5. 支持填写审批意见。
6. 支持“通过”和“驳回”。
7. 驳回时必须填写审批意见。
8. 提交成功后关闭详情并刷新价格审批列表。
9. 支持加载中、空数据、加载失败、提交失败和重复点击防护。
10. 只展示总经理价格审批，不能混入采购主管、设计主管或委外审批。

### 2.2 明确不做

- 不开发“五金定标”页面。
- 不修改总经理订单中心。
- 不修改现有对账审批流程。
- 不迁移提醒中心、会话置顶、归档和删除功能。
- 不允许总经理在审批页修改审批单价。
- 不新建后端接口。
- 不直接照搬 Web 的 React 组件或桌面端布局。
- 不重构采购主管 AI 页面。
- 不把当前只读的“价格审批”主数据页面改成审批工作台。

## 3. 当前实现与参考实现

### 3.1 UniApp 目标文件

- 页面：`pages/generalManager/aiConversation/index.vue`
- API：`api/generalManager/aiConversation.js`
- Agent 地址配置：`constants/app.js`

当前总经理页面已经具备：

- `general_manager` 常驻会话。
- 待办事项、订单中心、新对话三个入口。
- 角色队列读取。
- 对账待办和归档对账记录。
- 历史会话。

当前缺少：

- 价格审批 bootstrap。
- 价格审批详情读取。
- 价格审批通过和驳回。
- 价格审批详情弹层。

### 3.2 UniApp 可复用参考

采购主管手机端已经实现统一审批交互，可复用其前端组织方式：

- `pages/purchase/managerAiConversation/index.vue`
- `api/purchase/managerAiConversation.js`

需要复用的逻辑：

- `bootstrapApproval`
- `openApprovalDetail`
- `submitApprovalAction`
- 审批列表 loading/error/empty 状态
- 审批详情弹层
- 驳回意见校验
- 防重复提交
- 成功后刷新列表

只复用模式和数据兼容逻辑，不要直接引用采购主管角色文案，也不要把采购主管审批数据带入总经理页面。

### 3.3 Web 前端展示基准

ERP Web 价格审批详情参考：

- `management-system/ruoyi-fastapi-frontend/src/views/workflow/myTodo/index.vue`

Agent Web 统一审批参考：

- `management-system/ruoyi-fastapi-backend/agent/frontend/src/modules/procurement/approval/ProcurementApprovalConversation.tsx`

Web 端价格审批的核心展示字段为：

| 区域 | 字段 |
|---|---|
| 审批概要 | 标题、业务单号、状态 |
| 汇总 | 报价供应商、明细数、待审批数、当前节点 |
| 价格明细 | 物料、规格、供应商、报价参考、审批单价、状态 |
| 审批操作 | 审批意见、驳回、通过 |

## 4. 迁移原则

### 4.1 以 Web 可见能力为基准

本次只迁移 Web 前端当前已经展示的价格审批能力。后端存在但 Web 未展示的能力，不进入本次范围。

### 4.2 使用总经理常驻会话

审批接口必须使用：

```js
const residentSessionId = await ensureResidentSession()
```

不要使用普通聊天的 `sessionId`。普通聊天会话可能被新建、切换或删除，审批工作台必须绑定 `general_manager` 常驻会话。

### 4.3 使用总经理价格审批 profile

目标审批 profile：

```text
general_manager_price
```

目标业务类型：

```text
purchase_price_approval
```

页面必须对返回行进行前端过滤，避免其他审批类型误显示。

### 4.4 审批状态与聊天状态隔离

不要把 bootstrap 返回的整个 `state` 覆盖到总经理聊天的 `sessionState`。

建议新增独立状态：

```js
const priceApprovalState = ref({})
```

原因：总经理页面现有 `sessionState`、消息、对账流程展示具有独立用途。直接覆盖可能导致聊天记录或对账流程展示被审批状态污染。

## 5. 页面交互设计

### 5.1 待办页布局

在当前“总经理待办事项”标题下，按以下顺序展示：

```text
总经理待办事项                         [刷新]

┌ 价格审批 ─────────────────────────┐
│ 待审批 3 条                         │
│ [价格审批卡片]                      │
│ [价格审批卡片]                      │
└───────────────────────────────────┘

┌ 当前对账待办 ─────────────────────┐
│ 保留现有对账任务卡                  │
└───────────────────────────────────┘

┌ 已归档对账记录 ───────────────────┐
│ 保留现有归档记录                    │
└───────────────────────────────────┘
```

价格审批必须独立成区，不能复用“当前待办任务”的对账卡片字段。

### 5.2 价格审批列表卡片

每张卡片至少展示：

```text
价格审批：PA202607140001                 待审批
供应商：青岛某供应商
物料 4 项 · 待审批 4 项
当前节点：总经理价格审批
                                      查看详情 >
```

字段优先级：

| UI 字段 | 数据候选 |
|---|---|
| 唯一键 | `taskId` → `todoId` → `requestId` → `businessNo` |
| 业务单号 | `businessNo` → `requestNo` → `approvalNo` → `title` |
| 标题 | `title` → `summary.title` → `价格审批` |
| 供应商 | `supplierName` → `summary.supplierName` |
| 明细数 | `materialCount` → `summary.materialCount` → `rows.length` |
| 待审批数 | `pendingCount` → `summary.pendingCount` |
| 当前节点 | `nodeName` → `todo.nodeName` → `nextActionLabel` |
| 状态 | `statusLabel` → `status` → `待审批` |

### 5.3 详情弹层

使用底部弹层：

```vue
<uni-popup ref="priceApprovalPopup" type="bottom">
```

弹层分为四个区域：

1. 标题栏：价格审批详情、业务单号、关闭按钮。
2. 汇总区：供应商、明细数、待审批数、当前节点。
3. 明细区：价格明细卡片列表。
4. 操作区：审批意见、驳回、通过。

移动端明细不使用横向六列表格，改用卡片：

```text
物料名称                         待审批
规格：100 × 50 × 20
供应商：青岛某供应商
报价参考：¥12.5000
审批单价：¥12.0000
```

### 5.4 按钮规则

“通过”和“驳回”按钮仅在以下条件全部成立时启用：

- 详情加载完成。
- 当前记录存在 `taskId`、`todoId` 或接口要求的有效业务标识。
- `pendingCount > 0`，或明细状态明确包含待审批项。
- 当前没有正在提交的请求。

驳回额外要求：

```js
if (action === 'reject' && !approvalComment.value.trim()) {
  toast.showErrorToast('驳回时请填写审批意见')
  return
}
```

通过时审批意见允许为空。

## 6. 接口方案

### 6.1 接口基址和认证

继续使用当前总经理 AI API 文件中的：

- `CAIGOU_API_URL`
- `x-procurement-token`
- `x-erp-token`
- `x-erp-authorization`
- `caigouRequest`

不要新建另一套 request 封装。

### 6.2 审批待办初始化

```http
POST /api/sessions/{residentSessionId}/procurement/approval/bootstrap
```

UniApp API 方法：

```js
async bootstrapPriceApproval(sessionId) {
  try {
    const data = await caigouRequest({
      url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/bootstrap`,
      method: 'POST',
      timeout: 120000
    })
    return success(data, { state: normalizeState(data) })
  } catch (error) {
    return failure(error, '总经理价格审批待办读取失败', { state: {} })
  }
}
```

### 6.3 审批详情

```http
POST /api/sessions/{residentSessionId}/procurement/approval/detail
```

UniApp API 方法：

```js
async openPriceApprovalDetail(sessionId, payload = {}) {
  try {
    const data = await caigouRequest({
      url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/detail`,
      method: 'POST',
      data: payload,
      timeout: 120000
    })
    return success(data, { state: normalizeState(data) })
  } catch (error) {
    return failure(error, '总经理价格审批详情打开失败', { state: {} })
  }
}
```

详情请求 payload 需要尽量保留列表行上的原始标识：

```js
{
  requestId,
  taskId,
  todoId,
  instanceId,
  sourceMode,
  businessType: 'purchase_price_approval',
  processCode,
  profile: 'general_manager_price'
}
```

未定义字段在提交前删除，禁止发送字符串 `undefined` 或 `null` 占位。

### 6.4 通过和驳回

```http
POST /api/sessions/{residentSessionId}/procurement/approval/action
```

UniApp API 方法：

```js
async submitPriceApprovalAction(sessionId, payload = {}) {
  try {
    const data = await caigouRequest({
      url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/action`,
      method: 'POST',
      data: payload,
      timeout: 120000
    })
    return success(data, { state: normalizeState(data) })
  } catch (error) {
    return failure(error, '总经理价格审批提交失败', { state: {} })
  }
}
```

操作 payload：

```js
{
  action: 'approve' | 'reject',
  requestId,
  taskId,
  todoId,
  sourceMode,
  businessType: 'purchase_price_approval',
  profile: 'general_manager_price',
  comment,
  approvalVersion,
  idempotencyKey
}
```

幂等键建议：

```js
const bizId = firstText(row.taskId, row.todoId, row.requestId, row.businessNo)
const idempotencyKey = `general-manager-price-${bizId}-${action}-${Date.now()}`
```

不要沿用 `purchase-manager-*` 前缀。

## 7. 数据兼容方案

Agent 接口可能同时返回 camelCase 和 snake_case。页面需要统一做兼容读取，不要在模板中堆叠大量 `a || a_b`。

### 7.1 基础工具函数

如果页面已有等价函数，直接复用；不要重复声明同名函数。

```js
function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) {
      return String(value).trim()
    }
  }
  return ''
}

function cleanRecord(value = {}) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined && item !== null && item !== '')
  )
}
```

### 7.2 从响应中提取审批状态

建议新增：

```js
function extractPriceApprovalState(response = {}) {
  const data = record(response.data)
  const payload = record(data.data)
  const state = record(response.state || data.state)

  return record(
    state.approvalState
    || state.approval_state
    || data.approvalState
    || data.approval_state
    || payload.approvalState
    || payload.approval_state
  )
}
```

禁止使用：

```js
sessionState.value = response.state
```

正确做法：

```js
const nextApprovalState = extractPriceApprovalState(response)
if (Object.keys(nextApprovalState).length) {
  priceApprovalState.value = nextApprovalState
}
```

### 7.3 提取待办列表

```js
function priceApprovalRowsFromState(state = {}) {
  return normalizeList(
    state.rows
    || state.items
    || state.tasks
    || state.inbox?.rows
  ).filter(isGeneralManagerPriceApproval)
}
```

过滤函数：

```js
function isGeneralManagerPriceApproval(row = {}) {
  const source = record(row.payload)
  const businessType = firstText(
    row.businessType,
    row.business_type,
    source.businessType,
    source.business_type
  ).toLowerCase()
  const profile = firstText(
    row.profile,
    row.approvalProfile,
    row.approval_profile,
    source.profile,
    source.approvalProfile,
    source.approval_profile
  ).toLowerCase()
  const title = firstText(row.title, row.summary)

  return businessType === 'purchase_price_approval'
    || profile === 'general_manager_price'
    || title.includes('价格审批')
}
```

标题兜底仅用于兼容旧数据。只要接口稳定返回业务类型或 profile，后续应删除标题判断。

### 7.4 提取详情

```js
function extractPriceApprovalDetail(response = {}) {
  const data = record(response.data)
  const payload = record(data.data)
  const state = extractPriceApprovalState(response)

  return record(
    state.detail
    || state.detailWidget
    || data.detail
    || data.detailWidget
    || payload.detail
    || payload.detailWidget
  )
}
```

详情归一化后的页面模型建议固定为：

```js
{
  summary: {
    title: '',
    businessNo: '',
    supplierName: '',
    materialCount: 0,
    pendingCount: 0,
    status: '',
    nodeName: ''
  },
  rows: [],
  taskId: '',
  todoId: '',
  requestId: '',
  approvalVersion: ''
}
```

## 8. 分步骤开发任务

### 步骤 0：建立开发基线

执行：

```powershell
Set-Location 'D:\工作\1\uniappApp'
git status --short
git branch --show-current
```

要求：

- 记录当前分支。
- 不覆盖工作区已有修改。
- 本次只修改本文档“涉及文件”列出的文件。

建议先确认当前代码中不存在五金定标前端实现：

```powershell
rg -n -i "五金定标|hardware[-_]?award|hardwareAward|hardware_award" pages api components router
```

该检查只用于确认范围，不能因此增加五金定标代码。

### 步骤 1：扩展总经理 API 封装

修改：

```text
api/generalManager/aiConversation.js
```

在 `generalManagerAiConversationApi` 中新增：

```js
bootstrapPriceApproval(sessionId)
openPriceApprovalDetail(sessionId, payload)
submitPriceApprovalAction(sessionId, payload)
```

实现要求：

- 复用现有 `caigouRequest`。
- timeout 使用 `120000`。
- 成功时带回 `state: normalizeState(data)`。
- 错误文案必须使用“总经理价格审批”，不能残留“采购主管”或“财务人员”。
- 不修改现有聊天、角色队列、对账和会话 API。

完成后执行：

```powershell
node --check api/generalManager/aiConversation.js
rg -n "bootstrapPriceApproval|openPriceApprovalDetail|submitPriceApprovalAction" api/generalManager/aiConversation.js
```

### 步骤 2：增加页面状态

修改：

```text
pages/generalManager/aiConversation/index.vue
```

在现有 `ref` 声明区域增加：

```js
const priceApprovalPopup = ref(null)
const priceApprovalLoading = ref(false)
const priceApprovalError = ref('')
const priceApprovalState = ref({})
const selectedPriceApproval = ref(null)
const priceApprovalDetail = ref({})
const priceApprovalDetailLoading = ref(false)
const priceApprovalActionLoading = ref(false)
const priceApprovalComment = ref('')
```

新增 computed：

```js
const priceApprovalRows = computed(() => priceApprovalRowsFromState(priceApprovalState.value))
const priceApprovalSummary = computed(() => normalizePriceApprovalDetail(priceApprovalDetail.value).summary)
const priceApprovalDetailRows = computed(() => normalizePriceApprovalDetail(priceApprovalDetail.value).rows)
const canSubmitPriceApproval = computed(() => {
  const detail = normalizePriceApprovalDetail(priceApprovalDetail.value)
  return !priceApprovalDetailLoading.value
    && !priceApprovalActionLoading.value
    && Boolean(detail.taskId || detail.todoId || detail.requestId)
    && (detail.summary.pendingCount > 0 || detail.rows.some(isPendingPriceRow))
})
```

要求：

- 不复用 `todoLoading` 作为价格审批 loading。
- 不复用 `previewStatement` 作为价格审批详情。
- 不复用对账弹窗。
- 不覆盖现有 `sessionState`。

### 步骤 3：实现价格审批列表加载

新增：

```js
async function loadPriceApprovalInbox() {
  if (priceApprovalLoading.value) return
  priceApprovalLoading.value = true
  priceApprovalError.value = ''
  try {
    const residentId = await ensureResidentSession()
    const response = await generalManagerAiConversationApi.bootstrapPriceApproval(residentId)
    if (response.code !== API_CODE_SUCCESS) {
      throw new Error(response.message || '读取价格审批待办失败')
    }
    priceApprovalState.value = extractPriceApprovalState(response)
  } catch (error) {
    priceApprovalState.value = {}
    priceApprovalError.value = error?.message || '读取价格审批待办失败'
  } finally {
    priceApprovalLoading.value = false
  }
}
```

先把现有 `loadTodo()` 中读取角色队列的代码提取成独立函数：

```js
async function loadRoleQueueTodo() {
  const response = await generalManagerAiConversationApi.getRoleQueueSummary()
  if (response.code !== API_CODE_SUCCESS) {
    throw new Error(response.message || '读取总经理待办失败')
  }
  const summary = normalizeRoleQueueSummary(response.data)
  todoItems.value = summary.activeTasks
}
```

再修改现有 `loadTodo()`：

```js
async function loadTodo() {
  todoLoading.value = true
  try {
    await ensureResidentSession()
    const results = await Promise.allSettled([
      loadPriceApprovalInbox(),
      loadRoleQueueTodo(),
      loadArchivedStatements()
    ])
    const roleQueueResult = results[1]
    if (roleQueueResult.status === 'rejected') {
      todoItems.value = []
    }
  } finally {
    todoLoading.value = false
  }
}
```

实际开发时可以保留当前 `loadTodo` 结构，只需满足以下行为：

- 价格审批失败不能阻止对账待办展示。
- 对账接口失败不能清空已成功加载的价格审批。
- 点击总刷新按钮时，同时刷新价格审批、对账待办和归档记录。
- 不要重复调用 `ensureResidentSession()` 创建多个常驻会话。

### 步骤 4：渲染价格审批列表

在待办页、现有对账面板之前加入：

```vue
<view class="panel price-approval-panel">
  <view class="panel-head">
    <view>
      <text class="panel-title">价格审批</text>
      <text class="panel-subtitle">总经理待审批 {{ priceApprovalRows.length }} 项</text>
    </view>
    <button
      class="small-btn"
      :disabled="priceApprovalLoading"
      @click="loadPriceApprovalInbox"
    >
      <uni-icons type="refreshempty" size="15" color="#334155" />
      <text>刷新</text>
    </button>
  </view>

  <view v-if="priceApprovalError" class="plain-state error-state">
    {{ priceApprovalError }}
  </view>
  <view v-else-if="priceApprovalLoading && !priceApprovalRows.length" class="plain-state">
    正在读取价格审批待办...
  </view>
  <view v-else-if="!priceApprovalRows.length" class="empty-card">
    <uni-icons type="checkbox" size="18" color="#334155" />
    <view>
      <text>暂无价格审批待办</text>
      <text>当前没有需要总经理处理的价格审批。</text>
    </view>
  </view>
  <view v-else class="price-approval-list">
    <button
      v-for="row in priceApprovalRows"
      :key="priceApprovalKey(row)"
      class="price-approval-card"
      @click="openPriceApproval(row)"
    >
      <!-- 按 5.2 节字段渲染 -->
    </button>
  </view>
</view>
```

要求：

- 列表行必须可点击。
- 列表不展示“通过/驳回”快捷按钮，防止未查看明细就误操作。
- 状态使用文字加颜色，不只依赖颜色表达。
- 卡片点击区域高度不小于 `88rpx`。

### 步骤 5：实现详情读取

新增：

```js
async function openPriceApproval(row = {}) {
  if (priceApprovalDetailLoading.value) return

  selectedPriceApproval.value = row
  priceApprovalDetail.value = {}
  priceApprovalComment.value = ''
  priceApprovalDetailLoading.value = true
  priceApprovalPopup.value?.open('bottom')

  try {
    const residentId = await ensureResidentSession()
    const payload = buildPriceApprovalDetailPayload(row)
    if (!payload.requestId && !payload.taskId && !payload.todoId) {
      throw new Error('该价格审批缺少业务标识，无法打开详情')
    }

    const response = await generalManagerAiConversationApi.openPriceApprovalDetail(
      residentId,
      payload
    )
    if (response.code !== API_CODE_SUCCESS) {
      throw new Error(response.message || '读取价格审批详情失败')
    }

    const detail = extractPriceApprovalDetail(response)
    if (!Object.keys(detail).length) {
      throw new Error('价格审批详情为空')
    }
    priceApprovalDetail.value = detail

    const nextState = extractPriceApprovalState(response)
    if (Object.keys(nextState).length) {
      priceApprovalState.value = nextState
    }
  } catch (error) {
    toast.showErrorToast(error?.message || '读取价格审批详情失败')
  } finally {
    priceApprovalDetailLoading.value = false
  }
}
```

详情请求构建函数：

```js
function buildPriceApprovalDetailPayload(row = {}) {
  const payload = record(row.payload)
  return cleanRecord({
    requestId: firstText(row.requestId, row.request_id, payload.requestId, payload.request_id),
    taskId: firstText(row.taskId, row.task_id, payload.taskId, payload.task_id),
    todoId: firstText(row.todoId, row.todo_id, row.id, payload.todoId, payload.todo_id),
    instanceId: firstText(row.instanceId, row.instance_id, payload.instanceId, payload.instance_id),
    sourceMode: firstText(row.sourceMode, row.source_mode, payload.sourceMode, payload.source_mode),
    businessType: 'purchase_price_approval',
    processCode: firstText(row.processCode, row.process_code, payload.processCode, payload.process_code),
    profile: 'general_manager_price'
  })
}
```

### 步骤 6：渲染详情弹层

在页面根节点结束前加入独立 `uni-popup`。

必须展示：

- 标题和业务单号。
- 审批状态。
- 报价供应商。
- 明细数。
- 待审批数。
- 当前节点。
- 全部价格明细；数据量较多时使用纵向滚动。
- 审批意见输入框。
- 驳回、通过按钮。

金额格式：

```js
function formatPrice(value) {
  if (value === undefined || value === null || value === '') return '-'
  const number = Number(value)
  return Number.isFinite(number) ? `¥${number.toFixed(4)}` : String(value)
}
```

不要用 `toFixed(2)`，避免五金、钢料等单价精度丢失。

明细超过 20 条时仍应可查看全部数据。可以使用 `scroll-view`，不要沿用采购主管页面的 `.slice(0, 20)` 截断方式。

### 步骤 7：实现通过和驳回

新增：

```js
async function submitPriceApproval(action) {
  if (!canSubmitPriceApproval.value || priceApprovalActionLoading.value) return
  if (action === 'reject' && !priceApprovalComment.value.trim()) {
    toast.showErrorToast('驳回时请填写审批意见')
    return
  }

  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: action === 'approve' ? '确认通过' : '确认驳回',
      content: action === 'approve'
        ? '确认通过当前价格审批吗？'
        : '确认驳回当前价格审批吗？',
      confirmColor: action === 'approve' ? '#2563eb' : '#ef4444',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false)
    })
  })
  if (!confirmed) return

  priceApprovalActionLoading.value = true
  try {
    const residentId = await ensureResidentSession()
    const row = record(selectedPriceApproval.value)
    const detail = normalizePriceApprovalDetail(priceApprovalDetail.value)
    const bizId = firstText(detail.taskId, detail.todoId, detail.requestId, row.businessNo)

    const payload = cleanRecord({
      action,
      requestId: detail.requestId,
      taskId: detail.taskId,
      todoId: detail.todoId,
      sourceMode: detail.sourceMode,
      businessType: 'purchase_price_approval',
      profile: 'general_manager_price',
      comment: priceApprovalComment.value.trim() || undefined,
      approvalVersion: detail.approvalVersion,
      idempotencyKey: `general-manager-price-${bizId}-${action}-${Date.now()}`
    })

    const response = await generalManagerAiConversationApi.submitPriceApprovalAction(
      residentId,
      payload
    )
    if (response.code !== API_CODE_SUCCESS) {
      throw new Error(response.message || '价格审批提交失败')
    }

    toast.showSuccessToast(action === 'approve' ? '价格审批已通过' : '价格审批已驳回')
    closePriceApprovalPopup()
    await loadPriceApprovalInbox()
  } catch (error) {
    toast.showErrorToast(error?.message || '价格审批提交失败')
  } finally {
    priceApprovalActionLoading.value = false
  }
}
```

要求：

- 提交失败时不关闭弹层、不清空审批意见。
- 提交成功后才关闭弹层。
- 提交期间两个按钮都禁用。
- 关闭弹层时清空选择项、详情和意见。
- 接口返回版本冲突或任务已处理时，提示后立即刷新列表。

### 步骤 8：接入页面生命周期

当前页面：

```js
onLoad(() => {
  loadHistory()
})

onShow(() => {
  if (initialized.value) return
  initialized.value = true
  loadTodo()
})
```

本次不需要每次 `onShow` 都强制刷新，避免从系统弹窗或文件预览返回时重复请求。

要求：

- 首次进入待办时加载价格审批。
- 点击待办 tab 时继续通过现有 `switchTab('todo')` 调用 `loadTodo()`。
- 审批成功后主动刷新价格审批。
- 手动点击刷新时刷新价格审批。

### 步骤 9：补充样式

建议新增以下 class，避免污染现有对账样式：

```text
.price-approval-panel
.price-approval-list
.price-approval-card
.price-approval-card-head
.price-approval-card-title
.price-approval-card-meta
.price-approval-status
.price-approval-detail-popup
.price-approval-summary-grid
.price-approval-detail-list
.price-approval-detail-row
.price-approval-comment
.price-approval-actions
.price-approval-approve-btn
.price-approval-reject-btn
```

样式约束：

- 通过按钮使用现有主色。
- 驳回按钮使用危险色但不要整块高饱和背景。
- 弹层最大高度建议 `88vh`。
- 操作按钮固定在弹层底部，详情内容单独滚动。
- 适配 `env(safe-area-inset-bottom)`。
- 小屏宽度下汇总区使用两列，不做四列横排。

### 步骤 10：静态检查

执行：

```powershell
Set-Location 'D:\工作\1\uniappApp'
node --check api/generalManager/aiConversation.js
rg -n "采购主管审批|财务人员审批" api/generalManager pages/generalManager
rg -n "bootstrapPriceApproval|openPriceApprovalDetail|submitPriceApprovalAction" api/generalManager pages/generalManager
rg -n "general_manager_price|purchase_price_approval" api/generalManager pages/generalManager
git diff --check
git diff -- api/generalManager/aiConversation.js pages/generalManager/aiConversation/index.vue
```

预期：

- API 文件语法检查通过。
- 新增代码不含错误角色文案。
- 三个审批 API 方法都被页面使用。
- profile 和业务类型均明确出现。
- `git diff --check` 无空白错误。

## 9. 手工测试用例

### 9.1 列表加载

| 编号 | 场景 | 操作 | 预期 |
|---|---|---|---|
| GM-PA-001 | 有待办 | 进入总经理 AI 待办 | 显示价格审批卡片 |
| GM-PA-002 | 无待办 | 进入总经理 AI 待办 | 显示“暂无价格审批待办” |
| GM-PA-003 | 接口失败 | 模拟 Agent 不可用 | 价格审批区显示错误，对账区仍可使用 |
| GM-PA-004 | 手动刷新 | 点击价格审批刷新 | 只触发一次刷新，按钮显示 loading |
| GM-PA-005 | 类型隔离 | 返回多种审批 | 只显示总经理价格审批 |

### 9.2 详情展示

| 编号 | 场景 | 操作 | 预期 |
|---|---|---|---|
| GM-PA-011 | 正常详情 | 点击卡片 | 弹层展示概要、节点和价格明细 |
| GM-PA-012 | 多明细 | 打开超过 20 条的审批 | 全部明细可通过滚动查看 |
| GM-PA-013 | 高精度单价 | 查看四位小数价格 | 保留四位小数 |
| GM-PA-014 | 缺少字段 | 某字段为空 | 显示 `-`，页面不报错 |
| GM-PA-015 | 缺少业务标识 | 点击异常卡片 | 提示无法打开，不发送无效详情请求 |

### 9.3 通过

| 编号 | 场景 | 操作 | 预期 |
|---|---|---|---|
| GM-PA-021 | 无意见通过 | 不填意见，点击通过 | 二次确认后提交成功 |
| GM-PA-022 | 有意见通过 | 填写意见后通过 | 意见随请求提交 |
| GM-PA-023 | 取消确认 | 点击通过后取消 | 不发送审批请求 |
| GM-PA-024 | 快速连点 | 连续点击通过 | 只发送一次请求 |
| GM-PA-025 | 提交成功 | 完成通过 | 关闭详情并刷新列表 |

### 9.4 驳回

| 编号 | 场景 | 操作 | 预期 |
|---|---|---|---|
| GM-PA-031 | 空意见驳回 | 不填意见，点击驳回 | 阻止提交并提示填写意见 |
| GM-PA-032 | 正常驳回 | 填意见后驳回 | 二次确认后提交成功 |
| GM-PA-033 | 提交失败 | 模拟网络失败 | 弹层保持打开，意见不丢失 |
| GM-PA-034 | 已被处理 | Web 先处理，手机再提交 | 提示任务已变化并刷新列表 |

### 9.5 回归

| 编号 | 场景 | 预期 |
|---|---|---|
| GM-PA-041 | 对账待办 | 原有预览、展开正常 |
| GM-PA-042 | 已归档对账 | 搜索、预览、下载正常 |
| GM-PA-043 | 订单中心 | 仍显示当前角色未接入，不新增逻辑 |
| GM-PA-044 | 新对话 | 创建会话、发消息、历史记录正常 |
| GM-PA-045 | 采购主管 AI | 原有采购主管审批不受影响 |

## 10. 联调验收步骤

1. 使用具有总经理权限且存在价格审批待办的账号登录 Web。
2. 记录 Web 待办中的业务单号、供应商、明细数、参考价和审批价。
3. 使用同一账号登录 UniApp。
4. 进入“总经理 AI 对话 → 待办事项”。
5. 对比 Web 和手机端待办数量及业务单号。
6. 打开同一审批，逐项对比供应商、物料、规格、参考价、审批价和状态。
7. 在手机端通过一条审批。
8. 刷新 Web，确认该待办消失或状态更新。
9. 新建另一条审批，在手机端填写意见并驳回。
10. 刷新 Web，确认驳回状态和审批意见一致。
11. 回归总经理对账待办和新对话。

## 11. 完成定义

以下条件全部满足才算开发完成：

- [ ] 总经理待办页出现独立价格审批区域。
- [ ] 价格审批列表与 Web 数据一致。
- [ ] 非价格审批任务不会进入该区域。
- [ ] 详情字段与 Web 核心字段一致。
- [ ] 所有价格明细均可查看。
- [ ] 通过操作成功并同步 Web。
- [ ] 驳回必须填写意见。
- [ ] 驳回结果和意见同步 Web。
- [ ] 重复点击不会重复提交。
- [ ] 失败时保留弹层和审批意见。
- [ ] 操作成功后自动刷新列表。
- [ ] 对账、订单中心、聊天和历史会话回归通过。
- [ ] 没有新增五金定标代码。
- [ ] 没有修改后端代码。
- [ ] `git diff --check` 通过。

## 12. 建议提交拆分

建议分两个提交，便于审查和回退：

### 提交 1：接口和数据模型

```text
feat(uniapp): 接入总经理价格审批接口
```

包含：

- 三个 API 方法。
- 页面审批状态。
- 响应归一化和审批类型过滤。
- 列表加载。

### 提交 2：详情和审批操作

```text
feat(uniapp): 完成总经理价格审批移动端闭环
```

包含：

- 价格审批列表 UI。
- 详情弹层。
- 通过和驳回。
- 样式和错误状态。
- 联调修复。

## 13. 风险与处理

### 风险 1：总经理常驻会话未识别审批 profile

表现：bootstrap 返回空列表，但 Web 同账号有待办。

处理：

1. 核对请求使用的是 `general_manager` 常驻会话，而不是聊天会话。
2. 核对响应中的 `approvalProfile/profile` 是否为 `general_manager_price`。
3. 核对手机和 Web 是否使用同一登录身份。
4. 前端不得自动改用 `purchase_manager` 兜底，否则会造成越权展示。

### 风险 2：bootstrap 返回结构与采购主管不同

处理：

- 使用第 7 节的多层数据提取。
- 保存原始列表行，详情请求透传业务标识。
- 不根据数组下标生成审批业务 ID。

### 风险 3：任务被 Web 或另一台手机处理

处理：

- 请求携带 `approvalVersion`。
- 展示接口返回的冲突信息。
- 冲突后刷新价格审批列表。
- 不在本地伪造“已通过”状态。

### 风险 4：审批状态覆盖聊天状态

处理：

- 使用独立的 `priceApprovalState`。
- 禁止用 bootstrap 响应整体覆盖 `sessionState`。

### 风险 5：明细太多导致弹层卡顿

处理：

- 首期使用纵向 `scroll-view`。
- 不截断明细。
- 如果真实数据超过 100 条，再单独评估虚拟列表；本次不提前引入新依赖。

## 14. 回退方案

如果联调失败，回退范围仅包括：

```text
api/generalManager/aiConversation.js
pages/generalManager/aiConversation/index.vue
```

回退后应恢复到：

- 总经理待办只展示原有对账任务。
- 总经理订单中心保持未接入提示。
- 总经理新对话和历史记录不受影响。

不得通过删除或修改采购主管审批实现来完成回退。
