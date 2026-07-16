# 委外 AI、品质 AI、加工商 AI 与 Web 端对齐开发方案

日期：2026-07-15

## 0. 文档目标

本文档用于指导 `uniappApp` 中以下三个 AI 入口与 `management-system` Web 端完成业务能力对齐：

- 委外 AI：`pages/purchase/outsourceAiConversation/index.vue`
- 品质 AI：`pages/quality/aiConversation/index.vue`
- 加工商 AI：`pages/processor/aiConversation/index.vue`

本文档是可直接拆分开发任务的实施方案，包含：

- 实施基线和非目标。
- 需要修改、新增的文件。
- Agent 会话、任务、通知、动作的数据契约。
- 分步骤开发任务和任务依赖。
- 每一步的验收标准。
- 手工测试用例、联调顺序、风险和回退方案。

本次对齐以“业务能力可达、数据契约一致、操作结果一致”为目标，不要求手机端逐像素复刻 Web 桌面布局。

### 0.1 实施范围

本次开发只允许修改 `D:\工作\1\uniappApp` 内的代码和文档。

- `management-system` 仅用于读取 Web 端现有实现、接口契约和交互结果，不修改其前端、Agent 前端或 Agent 后端代码。
- 所有新增页面适配、动作路由、深链、数据归一化和降级处理均在 `uniappApp` 内完成。
- 如果现有接口不足以支持某项写操作，将其登记为外部阻塞项；本次 UniApp 侧只提供查看详情或跳转已有业务页的降级能力，不代替后端实现接口，也不伪造成功结果。
- 本文出现的 `management-system` 文件路径均是只读参考基线，不属于改造文件清单。

## 1. 参考基线

### 1.1 UniApp 当前页面

- `pages/purchase/outsourceAiConversation/index.vue`
- `pages/quality/aiConversation/index.vue`
- `pages/processor/aiConversation/index.vue`
- `api/purchase/outsourceAiConversation.js`
- `api/quality/aiConversation.js`
- `api/processor/aiConversation.js`
- `api/processor/processor.js`
- `components/agent-notification-bell/agent-notification-bell.vue`

### 1.2 Web 外层入口

- `D:\工作\1\management-system\ruoyi-fastapi-frontend\src\views\ai\procurementConversation\index.vue`

该页面负责：

- ERP 登录身份与角色推断。
- Agent iframe 鉴权和 handoff。
- 管理端页面跳转、文件下载和业务接口桥接。
- 加工商通知补发和通知轮询。

### 1.3 Web Agent 前端

- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\app\todo\page.tsx`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\components\SessionConversation.tsx`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\components\sessionConversationUiActions.ts`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\components\AppSidebar.tsx`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\components\OrderCenter.tsx`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\modules\quality\taskCards`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\modules\outsource\taskCards`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\modules\conversationToolbar`

### 1.4 Agent 后端契约

- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\backend\app\routers\sessions.py`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\backend\app\routers\quality_actions.py`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\backend\app\agent\role_profiles.py`

接口返回中的会话主键字段为：

```json
{
  "session_id": "uuid",
  "user_id": "uuid",
  "title": "会话标题",
  "state": {}
}
```

手机端必须以 `session_id` 为主字段，同时兼容历史 camelCase 数据。

## 2. 实施目标

### 2.1 必须实现

1. 委外 AI 新建会话、历史会话、常驻会话均能稳定取得会话 ID。
2. 品质 AI 不再展示硬编码提醒。
3. 品质 AI 可以完成领取质检和提交质检结果的完整流程。
4. 品质异常与质检任务使用不同卡片展示。
5. 加工商 AI 可以处理报价、接单/拒单、收料、进度、异常、催单回复、报价时限和图纸下载动作。
6. 委外 AI 可以打开审批、定标、发料、异常、项目和图纸等业务入口。
7. 三个角色的通知点击后可以进入对应任务或业务页面，而不是只弹出文本。
8. 委外和加工商接入服务端历史摘要，Web 与手机端创建的会话可以互相打开。
9. 委外和加工商接入订单中心或等价的流程追踪入口。
10. 未识别的 `actionType` 必须显示明确提示并记录日志，不允许静默失败。

### 2.2 明确不做

- 不修改 `management-system` 中的任何前端或后端代码。
- 不在本次任务中新增、修改或发布 Agent 后端接口。
- 不直接移植 Web React 组件、Zustand store 或 iframe bridge。
- 不在第一阶段复刻 Web 的桌面端侧边栏布局。
- 不为了页面复用而一次性重写三个现有 AI 页面。
- 不在手机端实现 Web 的 Debug、State、Timeline 开发工具页面。
- 不把本地缓存继续作为会话历史的权威数据源。
- 不照搬已经退场或会直接抛错的 Web 占位 API。

## 3. 当前问题和优先级

| 优先级 | 模块 | 问题 | 结果 |
|---|---|---|---|
| P0 | 委外 AI | 未读取 `session_id` | 新会话可能无法发送，常驻交互无法提交 |
| P0 | 品质 AI | 提醒数据硬编码 | 展示过期或虚假业务信息 |
| P0 | 品质 AI | `uiActions`、`interaction` 未渲染 | 操作型消息可能显示空白 |
| P1 | 品质 AI | 只能领取，不能提交质检 | 业务无法闭环 |
| P1 | 品质 AI | 未区分质检任务和质量异常 | 字段和操作错误 |
| P1 | 加工商 AI | 交互提交固定禁用 | Web 可操作、手机只能看 |
| P1 | 加工商 AI | 缺少多种动作路由 | 报价、接单、收料等无法从 AI 进入 |
| P1 | 委外 AI | 待办只有标题摘要 | 审批和委外处理无法闭环 |
| P2 | 公共 | 历史记录只存本地 | Web/手机历史不互通 |
| P2 | 公共 | 通知“查看”只弹窗 | 无法进入业务处理页面 |
| P2 | 公共 | 委外、加工商缺订单中心 | 无流程追踪入口 |
| P3 | 公共 | 三个页面重复实现会话逻辑 | 后续持续产生不一致 |

## 4. 总体技术方案

### 4.1 采用渐进式改造

禁止第一步就重写三个页面，实施顺序为：

```text
修复当前阻断问题
  → 建立统一数据归一化和动作路由
  → 补齐各角色业务闭环
  → 接入服务端历史、通知和订单中心
  → 最后抽取共享组件和 composable
```

这样可以让每个提交都可以单独验证和回退。

### 4.2 新增公共层

建议新增：

```text
api/ai/
├─ roleConversation.js
├─ roleTaskAction.js
└─ roleHistory.js

components/ai-conversation/
├─ ai-ui-action-list.vue
├─ ai-interaction-card.vue
├─ ai-role-task-card.vue
└─ ai-session-drawer.vue

config/
└─ aiRoleProfiles.js

services/
├─ aiActionRouter.js
└─ aiNotificationRouter.js

utils/
└─ aiConversationContract.js

hooks/
└─ useRoleAiConversation.js
```

第一阶段只创建 `utils`、`services` 和必要组件。`useRoleAiConversation` 放到最后抽取，避免大范围回归。

### 4.3 角色配置

`config/aiRoleProfiles.js` 建议结构：

```js
export const AI_ROLE_PROFILES = {
  outsource_manager: {
    key: 'outsource_manager',
    label: '委外主管',
    title: '委外主管常驻会话',
    permission: 'ai:procurementConversation:outsourceManager'
  },
  quality_user: {
    key: 'quality_user',
    label: '品质人员',
    title: '品质人员常驻会话',
    permission: 'ai:procurementConversation:qualityUser'
  },
  processor: {
    key: 'processor',
    label: '加工商',
    title: '加工商常驻会话',
    permission: 'ai:procurementConversation:processor'
  }
}
```

页面显示统一使用配置，避免“加工方”“加工商”多处写死。

## 5. 数据契约

### 5.1 会话 ID 归一化

新增 `utils/aiConversationContract.js`：

```js
export function resolveSessionState(response = {}) {
  return response.state || response.data?.state || response.data || {}
}

export function resolveSessionId(response = {}) {
  const data = response.data || response || {}
  const state = resolveSessionState(response)
  return firstText(
    data.session_id,
    data.sessionId,
    data.id,
    state.session_id,
    state.sessionId,
    state.id
  )
}
```

所有创建、加载和历史会话代码禁止再次自行拼接 ID 兼容逻辑。

### 5.2 消息归一化

统一输出：

```js
{
  id: '',
  role: 'user' | 'assistant' | 'system',
  content: '',
  createdAt: '',
  widgets: [],
  uiActions: [],
  interaction: null
}
```

兼容字段：

- `createdAt` / `created_at` / `timestamp`
- `widgets` / `messageWidgets` / `message_widgets`
- `uiActions` / `ui_actions` / `actions`
- `interaction` / `interaction_request`
- `actionType` / `action_type`
- `routePath` / `route_path`
- `routeQuery` / `route_query`

### 5.3 任务归一化

统一输出：

```js
{
  id: '',
  domain: '',
  taskType: '',
  status: '',
  version: null,
  title: '',
  summary: '',
  sourceBizId: '',
  sourceBizType: '',
  updatedAt: '',
  payload: {}
}
```

任务类型读取顺序：

```js
task.task_type || task.taskType || task.kind || task.payload?.todoType
```

### 5.4 动作执行结果

统一动作路由返回：

```js
{
  handled: true,
  refreshConversation: false,
  refreshTasks: false,
  refreshNotifications: false
}
```

如果动作未识别：

```js
{
  handled: false,
  reason: 'UNSUPPORTED_ACTION'
}
```

页面收到 `handled: false` 后必须显示：

```text
当前移动端暂不支持该操作，请前往对应业务页面处理。
```

同时输出不含敏感数据的日志：

```js
console.warn('[ai-action] unsupported', {
  roleKey,
  actionType,
  routePath
})
```

## 6. 动作映射

### 6.1 公共动作

| `actionType` | 手机端行为 |
|---|---|
| `chat.suggested_question.send` | 立即发送或填入输入框，由配置决定 |
| `conversation.focus` | 定位消息；无法定位时转成建议问题 |
| `erp.page.open` | 通过移动端路由映射进入业务页面 |
| 未知动作 | 明确提示，不静默失败 |

### 6.2 委外动作

| `actionType` | 第一阶段行为 | 第二阶段行为 |
|---|---|---|
| `outsource.award.open` | 打开委外询价/定标业务页 | AI 内展示定标确认卡 |
| `outsource.award.confirm` | 调 Agent 定标确认接口 | 保持 |
| `outsource.material_ship.open` | 打开对应发料页面 | AI 内展示发料卡 |
| `outsource.material_ship.submit` | 调有效发料接口 | 保持 |
| `procurement.approval_inbox.open` | 打开委外审批列表 | AI 内审批抽屉 |
| `scheduling.outsource.select` | 使用现有 scheduling action | 保持 |
| `scheduling.outsource.confirm` | 使用现有 scheduling action | 保持 |

注意：Web 的 `resolveSchedulingOutsourceConfirmationTask` 当前是退场占位方法，调用会直接抛出“本地投影待办已退场”。手机端不得照搬。`outsource_confirmation` 的写操作必须在联调前确认当前有效后端接口；未确认前任务卡只能查看，不能伪造成功结果。

### 6.3 品质动作

| 业务动作 | 手机端行为 |
|---|---|
| 领取质检 | `POST /api/quality/actions/claim-inspection` |
| 提交质检 | 优先复用现有 `pages/quality/inspectionTask/index.vue`；AI 内提交时调用 `/api/quality/actions/submit-inspection` |
| 查看质量异常 | 打开 `pages/quality/exceptionCenter/index.vue` |
| 查看质检任务 | 打开 `pages/quality/inspectionTask/index.vue` 并自动定位任务 |

### 6.4 加工商动作

| `actionType` | 目标页面/操作 |
|---|---|
| `processor.inquiry_quote.open` | `/pages/processor/inquiry/index?action=quote&invitationId=...` |
| `processor.order_accept.open` | `/pages/processor/order/index?autoOpen=1&orderId=...` |
| `processor.material_receipt.open` | `/pages/processor/material-receipt/index?autoOpen=1&shipmentId=...` |
| `processor.progress_report.open` | `/pages/processor/progress/index?autoOpen=1&orderId=...` |
| `processor.exception_report.open` | `/pages/entrust/exceptionReport/index?mode=processor&autoOpen=1&orderId=...` |
| `processor.followup_response.open` | AI 内简单回复弹层，提交 `/entrust/todo/{todoId}/respond-followup` |
| `processor.quote_time.open` | AI 内承诺时长弹层，提交 `/entrust/inquiry/invitation/{id}/quote-time-commitment` |
| `processor.inquiry.merged_drawing.download` | 优先使用现有图纸下载能力，失败时进入图纸页 |

目标页面不支持上述参数时，必须先完成深链参数改造，再接动作路由。

## 7. 文件改造清单

### 7.1 新增文件

- `utils/aiConversationContract.js`
- `config/aiRoleProfiles.js`
- `services/aiActionRouter.js`
- `services/aiNotificationRouter.js`
- `api/ai/roleConversation.js`
- `api/ai/roleHistory.js`
- `components/ai-conversation/ai-ui-action-list.vue`
- `components/ai-conversation/ai-interaction-card.vue`
- `components/ai-conversation/ai-session-drawer.vue`

是否新增 `components/ai-conversation/ai-role-task-card.vue`，在品质和委外任务卡完成后再决定。

### 7.2 必改文件

- `pages/purchase/outsourceAiConversation/index.vue`
- `pages/quality/aiConversation/index.vue`
- `pages/processor/aiConversation/index.vue`
- `api/purchase/outsourceAiConversation.js`
- `api/quality/aiConversation.js`
- `api/processor/aiConversation.js`
- `components/agent-notification-bell/agent-notification-bell.vue`

### 7.3 业务页深链改造

- `pages/quality/inspectionTask/index.vue`
- `pages/quality/exceptionCenter/index.vue`
- `pages/processor/order/index.vue`
- `pages/processor/inquiry/index.vue`
- `pages/processor/material-receipt/index.vue`
- `pages/processor/progress/index.vue`
- `pages/processor/drawing/index.vue`
- `pages/entrust/exceptionReport/index.vue`
- `pages/entrust/project/index.vue`
- `pages/entrust/inquiry/index.vue`

## 8. 分步骤开发任务

## 步骤 0：建立开发基线

目标：确保后续每一步都能单独验证。

开发动作：

1. 记录三个页面当前进入路径和测试账号角色。
2. 准备三个角色各一个可用账号。
3. 准备以下真实业务数据：
   - 一条委外审批或委外确认待办。
   - 一条待领取品质质检任务。
   - 一条已领取、可提交结果的品质任务。
   - 一条质量异常。
   - 一条加工商待报价询价。
   - 一条加工商待接单订单。
   - 一条加工商待收料记录。
4. 在 Web 端截取对应接口响应，脱敏后保存在开发者本地，不提交真实业务数据。
5. 确认 `CAIGOU_API_URL` 指向当前 Agent 服务。
6. 确认 ERP token 可以通过 `x-procurement-token` 被 Agent 识别。

完成标准：

- [ ] 三个角色均能进入对应 AI 页面。
- [ ] 可以在浏览器或抓包工具中看到会话和角色队列响应。
- [ ] 每个 P1 业务至少有一条可操作数据。

## 步骤 1：增加公共契约工具

目标：消除三个页面的数据字段兼容差异。

修改文件：

- 新增 `utils/aiConversationContract.js`

开发动作：

1. 实现 `firstText`。
2. 实现 `getRecord`、`getArray`。
3. 实现 `resolveSessionState`、`resolveSessionId`。
4. 实现 `normalizeAiMessage`。
5. 实现 `normalizeAiUiAction`。
6. 实现 `normalizeAiInteraction`。
7. 实现 `normalizeRoleTask`。
8. 工具函数不得依赖 Vue、页面实例或 `uni` 全局对象。

完成标准：

- [ ] `session_id`、`sessionId`、`id` 均可解析。
- [ ] snake_case 和 camelCase 消息结果一致。
- [ ] 空数组、空对象和异常字段不会抛错。

## 步骤 2：修复委外会话 ID 阻断问题

目标：委外 AI 新对话和常驻会话可以正常工作。

修改文件：

- `pages/purchase/outsourceAiConversation/index.vue`
- `api/purchase/outsourceAiConversation.js`

开发动作：

1. 引入 `resolveSessionId` 和 `resolveSessionState`。
2. `applySession` 改为通过公共工具设置 `residentSessionId` 或 `sessionId`。
3. `ensureChatSession` 创建成功后使用 `resolveSessionId(res)`。
4. ID 为空时抛出明确错误：`创建会话成功，但响应缺少 session_id`。
5. 发送消息前再次校验 ID。
6. 常驻交互提交前校验 `residentSessionId`。
7. 新会话第一次发送失败时保留用户输入，允许重试。
8. `roleContextTitle` 统一使用角色配置，不再写死为“委外主管对话”。

完成标准：

- [ ] 新建委外对话可以连续发送两条消息。
- [ ] 刷新页面后可以重新打开该会话。
- [ ] 常驻会话 ID 不为空。
- [ ] ID 缺失时用户能看到明确错误。

## 步骤 3：移除品质模拟提醒并补操作消息渲染

目标：品质页面不再展示模拟数据，所有 Agent 消息都有可见结果。

修改文件：

- `pages/quality/aiConversation/index.vue`
- `components/agent-notification-bell/agent-notification-bell.vue`
- 新增 `components/ai-conversation/ai-ui-action-list.vue`
- 新增 `components/ai-conversation/ai-interaction-card.vue`

开发动作：

1. 删除 `qualityReminderItems` 固定数组。
2. 删除品质页面第二个硬编码提醒铃铛和对应弹层。
3. 页面头部只保留公共 `agent-notification-bell`。
4. 在消息模板中渲染 `message.uiActions`。
5. 在消息模板中渲染 `message.interaction`。
6. 操作组件只负责展示，点击后统一交给 `aiActionRouter`。
7. 暂不支持提交的 interaction 显示“前往业务页面处理”按钮。
8. 纯 `uiActions` 或纯 `interaction` 消息不得显示为空白气泡。

完成标准：

- [ ] 页面不再出现固定的青岛公司、E26-0009 等模拟提醒。
- [ ] 只有操作、没有正文的消息仍能正常展示。
- [ ] 未支持动作有明确提示。

## 步骤 4：建立公共动作路由

目标：页面不再分别维护不完整的 `handleUiAction`。

新增文件：

- `services/aiActionRouter.js`
- `config/aiRoleProfiles.js`

开发动作：

1. 实现动作注册表：

```js
const handlers = new Map()

export function registerAiAction(actionType, handler) {}
export async function executeAiAction(context) {}
```

2. `context` 至少包含：

```js
{
  roleKey,
  sessionId,
  action,
  interaction,
  sendPrompt,
  refreshConversation,
  refreshTasks,
  refreshNotifications
}
```

3. 实现 `chat.suggested_question.send`。
4. 实现 `erp.page.open` 移动路由映射。
5. 实现未知动作兜底。
6. 禁止通过正则拼接任意页面路径；只允许白名单路由。
7. 所有业务参数必须使用 `encodeURIComponent`。

完成标准：

- [ ] 三个页面的 UI action 均通过同一入口处理。
- [ ] 未知 action 不会造成异常。
- [ ] 路由参数包含中文或特殊字符时可以正常打开。

## 步骤 5：品质任务分类与深链改造

目标：质检任务和质量异常展示、跳转正确。

修改文件：

- `pages/quality/aiConversation/index.vue`
- `pages/quality/inspectionTask/index.vue`
- `pages/quality/exceptionCenter/index.vue`

开发动作：

1. 根据 `task_type/taskType/kind` 区分：
   - `quality_inspection`
   - `quality_issue`
2. 保留现有质检任务卡字段。
3. 新增质量异常卡字段：
   - 异常单号。
   - 对象/物料/零件。
   - 异常类型。
   - 数量。
   - 原因。
   - 责任方。
   - 截止时间。
4. `inspectionTask/index.vue` 增加参数：
   - `taskId`
   - `inspectionNo`
   - `autoOpen=1`
5. 页面加载列表后按 ID 或质检单号定位并打开详情。
6. `exceptionCenter/index.vue` 增加参数：
   - `exceptionId`
   - `keyword`
   - `autoOpen=1`
7. 质量异常任务点击后进入异常中心并定位记录。

完成标准：

- [ ] 质量异常不再显示“领取质检”。
- [ ] AI 中点击质检任务可以自动打开对应任务。
- [ ] AI 中点击质量异常可以自动打开异常详情。

## 步骤 6：补齐品质质检提交闭环

目标：品质人员可以从 AI 待办进入并完成质检。

建议第一期复用现有 `pages/quality/inspectionTask/index.vue`，避免在 AI 页重复一套复杂表单。

修改文件：

- `pages/quality/aiConversation/index.vue`
- `pages/quality/inspectionTask/index.vue`
- `api/quality/aiConversation.js`

开发动作：

1. AI 待领取卡保留“领取质检”。
2. 领取成功后刷新角色队列。
3. 状态为 `in_progress` 或 `inspecting` 时显示“填写质检结果”。
4. 点击后携带 `taskId` 和 `autoOpen=1` 进入质检任务页。
5. 在质检任务页复用现有免检、抽检、全检表单和校验。
6. 提交成功后通过 `uni.$emit('quality-inspection-updated')` 通知 AI 页面刷新。
7. AI 页面监听事件，并刷新：
   - 角色队列。
   - 当前会话。
   - 通知列表。
8. 如果后续需要 AI 内直接提交，再在 `api/quality/aiConversation.js` 增加 `submitQualityInspection`；第一期不重复实现表单。

完成标准：

- [ ] 待领取任务可领取。
- [ ] 已领取任务可进入填写结果。
- [ ] 免检、抽检、全检均可提交。
- [ ] 提交后 AI 待办数量自动刷新。

## 步骤 7：加工商业务页深链支持

目标：AI 动作可以准确打开已有移动业务页面。

修改文件：

- `pages/processor/order/index.vue`
- `pages/processor/inquiry/index.vue`
- `pages/processor/material-receipt/index.vue`
- `pages/processor/progress/index.vue`
- `pages/processor/drawing/index.vue`
- `pages/entrust/exceptionReport/index.vue`

开发动作：

1. 订单页新增：
   - `orderId`
   - `orderNo`
   - `stage`
   - `autoOpen`
2. 询价页保留并验证已有：
   - `invitationId/invitation_id`
   - `action=quote`
3. 收料页新增：
   - `shipmentId`
   - `orderId`
   - `orderNo`
   - `autoOpen`
4. 进度页新增：
   - `orderId/order_id`
   - `orderNo/order_no`
   - `projectNo/project_no`
   - `moldCode/mold_code`
   - `autoOpen`
5. 图纸页继续兼容：
   - `projectNo/project_no`
   - `moldCode/mold_code`
   - `partCode/part_code`
6. 委外异常上报页新增：
   - `mode=processor`
   - `orderId/order_id`
   - `orderNo/order_no`
   - `projectNo/project_no`
   - `moldCode/mold_code`
   - `partNo/part_no`
   - `autoOpen`
7. 列表数据未返回目标记录时显示明确提示，不自动选择第一条。

完成标准：

- [ ] 每个目标页可通过手工 URL 自动定位指定业务记录。
- [ ] 找不到记录时不会误操作其他记录。
- [ ] 返回 AI 页面后页面状态正常。

## 步骤 8：接入加工商动作路由

目标：加工商 AI 操作能力与 Web 可见业务对齐。

修改文件：

- `pages/processor/aiConversation/index.vue`
- `api/processor/aiConversation.js`
- `api/processor/processor.js`
- `services/aiActionRouter.js`

开发动作：

1. 删除 `canSubmitInteraction() { return false }`。
2. 注册第 6.4 节所有加工商动作。
3. 接单/拒单优先复用订单页；简单确认也可调用现有 `acceptOrder/rejectOrder`。
4. 报价进入已有询价页。
5. 收料进入已有收料页。
6. 进度进入已有进度页。
7. 异常进入委外异常上报页并启用 processor 模式。
8. 催单回复增加简单弹层：回复内容、预计完成时间、备注。
9. 报价时限增加分钟数输入，限制 `1～1440`。
10. 合并图纸下载复用现有图纸下载逻辑；无法直接下载时进入图纸页。
11. 动作完成后刷新当前会话和通知。

完成标准：

- [ ] 八类加工商动作均不再是禁用状态。
- [ ] 每类动作都能进入正确页面或提交接口。
- [ ] 后端拒绝时显示真实错误，不显示伪成功。

## 步骤 9：加工商待办模式和通知补发

目标：加工商常驻待办行为与 Web 一致。

修改文件：

- `pages/processor/aiConversation/index.vue`
- `api/processor/aiConversation.js`

开发动作：

1. `currentMode === 'todo'` 时隐藏输入框。
2. 新对话和历史对话模式显示输入框。
3. 进入页面时调用：

```http
POST /entrust/todo/sync-material-notifications
```

4. 补发成功或失败都继续加载常驻会话，补发失败不阻断页面。
5. 补发后刷新角色队列和 Agent 通知。
6. 常驻会话消息只读展示，禁止用户消息写入常驻会话。

完成标准：

- [ ] 待办模式没有输入框。
- [ ] 新对话模式可以正常发送。
- [ ] 待收料通知数量与 Web 一致。

## 步骤 10：补齐委外快捷入口和业务路由

目标：先实现委外业务能力可达，再实现复杂的 AI 内联操作。

修改文件：

- `pages/purchase/outsourceAiConversation/index.vue`
- `services/aiActionRouter.js`
- `pages/entrust/project/index.vue`
- `pages/entrust/inquiry/index.vue`
- `pages/entrust/exception/index.vue`
- `pages/processor/drawing/index.vue`

开发动作：

1. 增加三个 Web 同款快捷问题：
   - 查看全部委外项目。
   - 有哪些委外异常。
   - 查看零件图纸。
2. 快捷问题直接创建新会话并发送，不只填入输入框。
3. 建立 Web ERP 路径到移动端路径的白名单映射。
4. 委外项目动作进入 `pages/entrust/project/index.vue`。
5. 询价/定标动作进入 `pages/entrust/inquiry/index.vue`。
6. 异常动作进入 `pages/entrust/exception/index.vue` 或 `exceptionReport/index.vue`。
7. 图纸动作进入 `pages/processor/drawing/index.vue`，携带项目、模号和零件号。
8. 文件下载动作调用移动端下载，不再提示“移动端暂未配置”。

完成标准：

- [ ] 三个快捷工具与 Web 文案和结果一致。
- [ ] AI 返回的委外业务链接可以打开移动页面。
- [ ] 图纸动作可以预筛选或下载对应图纸。

## 步骤 11：补齐委外待办和审批

目标：委外常驻待办具备真实处理能力。

修改文件：

- `pages/purchase/outsourceAiConversation/index.vue`
- `api/purchase/outsourceAiConversation.js`
- 视接口归属新增 `api/ai/roleTaskAction.js`

任务分类：

- `approval_todo`
- `outsource_confirmation`
- `outsource_material_supply_task`
- `outsource_exception`
- `outsource_followup`

开发动作：

1. 为每类任务展示独立标题、状态、业务主键和明细。
2. `approval_todo` 接入当前有效审批详情、通过、驳回接口。
3. 审批提交必须携带后端要求的版本号或幂等字段。
4. `outsource_material_supply_task` 根据来源决定：
   - 仓库来源：跳转仓库委外发料页面或调用有效发料接口。
   - 供应商直发：跳转对应供应商发货页面。
5. `outsource_exception` 和 `outsource_followup` 先实现详情与业务页跳转。
6. `outsource_confirmation` 实施前完成接口门禁：
   - 禁止调用 Web 已退场的 `resolveSchedulingOutsourceConfirmationTask`。
   - 确认 `/api/sessions/{sessionId}/scheduling/actions` 是否支持该任务的 confirm/done/reject。
   - 如果不支持，将其记录为外部接口阻塞项；本次不修改 `management-system` 后端。
7. 未通过接口门禁时只显示“查看详情”，不显示无效提交按钮。
8. 所有写操作成功后刷新任务、会话、通知。

完成标准：

- [ ] 委外审批可以查看并提交。
- [ ] 发料任务能进入正确业务页面。
- [ ] 异常和跟进任务不再只有两行摘要。
- [ ] 不存在调用退场 API 的代码。

## 步骤 12：服务端历史同步

目标：Web 与手机端会话历史互通。

新增/修改文件：

- 新增 `api/ai/roleHistory.js`
- 新增 `components/ai-conversation/ai-session-drawer.vue`
- 修改三个 AI 页面

接口：

```http
GET /api/sessions/sidebar-summaries/{roleKey}
DELETE /api/sessions/{sessionId}
POST /api/sessions/{sessionId}/archive
POST /api/sessions/{sessionId}/read
```

开发动作：

1. 委外、品质、加工商统一读取服务端摘要。
2. 本地历史只作为接口失败时的回退缓存。
3. 按服务端 `updatedAt/updated_at` 排序。
4. 排除角色常驻会话。
5. 支持删除。
6. 支持归档和取消归档。
7. 置顶先存本地，并以 `sessionId + roleKey` 为 key。
8. 打开会话后调用 mark-read。
9. 处理 Web 已删除、手机仍缓存的会话：收到 `SESSION_NOT_FOUND` 后移除本地缓存。

完成标准：

- [ ] Web 新建会话能在手机显示。
- [ ] 手机新建会话能在 Web 显示。
- [ ] 删除、归档和未读状态正常。
- [ ] 清除手机缓存后仍可重新加载历史。

## 步骤 13：通知动作路由

目标：三个 AI 的通知可以直接进入业务处理。

新增/修改文件：

- 新增 `services/aiNotificationRouter.js`
- 修改 `components/agent-notification-bell/agent-notification-bell.vue`

开发动作：

1. `agent-notification-bell` 点击“查看”时向外抛出完整通知。
2. 父页面统一调用 `openAiNotification(notification)`。
3. 路由优先级：
   - `payload.uiActions[0]`
   - `payload.routePath + payload.routeQuery`
   - `payload.todoType`
   - `notificationType`
4. 建立通知类型白名单。
5. 先完成路由，再标记已读；路由失败时仍保留通知。
6. 支持单条已读和全部已读。
7. 返回页面后刷新通知列表。

首批通知映射：

| 通知类型 | 角色 | 行为 |
|---|---|---|
| `quality_inspection_todo` | 品质 | 打开质检任务 |
| `quality_exception` | 品质 | 打开异常中心 |
| `quotation_submitted` | 委外 | 打开询价/定标 |
| `outsource_order_approval_pending` | 委外 | 打开审批 |
| `processor_exception_reported` | 委外 | 打开委外异常 |
| `processor_progress_reported` | 委外 | 打开进度详情 |
| `order_pending_accept` | 加工商 | 打开接单 |
| `material_shipment_pending` | 加工商 | 打开收料 |
| `processor_order_cancelled` | 加工商 | 打开订单详情 |

完成标准：

- [ ] 通知“查看”不再只是弹窗。
- [ ] 路由失败不会错误清除通知。
- [ ] 三个角色各至少一类通知完成端到端验证。

## 步骤 14：订单中心对齐

目标：委外和加工商具备与 Web 等价的流程查询入口。

第一阶段不复制 Web `OutsourceTraceCard`，采用移动端已有页面组合：

### 委外主管

- 委外项目。
- 委外询价。
- 委外异常。
- 委外生产/进度。

### 加工商

- 我的加工订单。
- 加工进度。
- 询价报价。
- 图纸。
- 成品发货。

开发动作：

1. 三个 AI 抽屉统一增加“订单中心”。
2. 品质继续展示 Web 同款“当前角色暂未接入流程追踪”。
3. 委外和加工商展示角色化入口卡片和搜索框。
4. 搜索关键字透传给目标业务页面。
5. 第二阶段如需完整时间线，再封装 `/entrust/monitor/flow-traces`。

完成标准：

- [ ] 委外和加工商抽屉均有订单中心。
- [ ] 订单中心搜索可进入对应业务列表。
- [ ] 品质占位文案与 Web 一致。

## 步骤 15：主动刷新和生命周期

目标：手机端及时看到 Web 或后台产生的新消息和任务。

开发动作：

1. 页面 `onShow` 刷新：
   - 当前会话。
   - 角色队列。
   - 通知。
   - 服务端历史摘要。
2. 页面前台时每 10 秒刷新通知。
3. 常驻待办页面每 15 秒刷新角色队列。
4. 普通聊天会话不做全量轮询；发送后、操作后、收到相关通知后刷新。
5. H5 如需实时性，可单独启用 EventSource；App 和小程序不依赖 SSE。
6. 定时器必须在 `onHide/onUnload` 清理。
7. 同一个请求正在执行时跳过下一次轮询。

完成标准：

- [ ] 页面后台不会继续轮询。
- [ ] Web 新增通知在手机前台 10 秒左右可见。
- [ ] 重复轮询不会产生重复任务卡或重复消息。

## 步骤 16：抽取共享会话逻辑

目标：在功能稳定后降低三个页面的重复代码。

新增/修改文件：

- 新增 `hooks/useRoleAiConversation.js`
- 逐步修改三个 AI 页面

可抽取范围：

- 创建会话。
- 加载会话。
- 发送消息。
- 乐观用户消息。
- 消息刷新。
- 服务端历史摘要。
- 删除、归档、置顶。
- 页面滚动。
- 通知刷新。

暂不抽取：

- 品质质检任务表单。
- 委外审批卡。
- 加工商复杂业务弹层。
- 各角色首页布局。

完成标准：

- [ ] 三个页面不再各自维护 session ID 兼容逻辑。
- [ ] 三个页面不再各自维护历史同步逻辑。
- [ ] 角色专属代码仍能独立阅读和调试。

## 步骤 17：静态检查和回归

项目当前 `package.json` 没有有效自动化测试脚本，因此必须执行以下检查：

1. 搜索遗留模拟数据：

```powershell
rg -n "quote-e26-0009|青岛铂锐迪|qualityReminderItems" pages/quality
```

预期无结果。

2. 搜索失效提交逻辑：

```powershell
rg -n "canSubmitInteraction\(\).*return false|移动端暂未配置" pages/purchase pages/processor
```

预期不再命中三个目标页面的动作处理逻辑。

3. 搜索会话 ID 手工解析：

```powershell
rg -n "data\.id.*data\.sessionId|state\.sessionId" pages/purchase pages/quality pages/processor
```

预期三个目标页面统一调用 `resolveSessionId`。

4. 检查页面注册：

- 新增页面必须写入 `pages.json`。
- 本方案优先复用现有页面，原则上不新增业务页面。

5. 在 HBuilderX 或当前项目构建环境执行：

- H5 编译。
- Android App 编译或真机运行。
- 如果项目仍支持小程序，再执行目标小程序编译。

## 9. 手工测试用例

### 9.1 公共会话

| 编号 | 场景 | 操作 | 预期 |
|---|---|---|---|
| AI-COM-001 | 创建会话 | 三个角色分别新建对话并发送消息 | 均取得 `session_id` 并收到回复 |
| AI-COM-002 | Web 历史同步 | Web 新建会话后打开手机 | 手机历史中可见 |
| AI-COM-003 | 手机历史同步 | 手机新建会话后打开 Web | Web 历史中可见 |
| AI-COM-004 | 删除会话 | 手机删除普通会话 | Web 和手机均不再显示 |
| AI-COM-005 | 归档会话 | 手机归档后查看归档分组 | 会话进入归档分组 |
| AI-COM-006 | 未知动作 | 构造未知 actionType | 显示不支持提示，无异常 |
| AI-COM-007 | 页面恢复 | 切后台再返回 | 当前会话、待办、通知自动刷新 |

### 9.2 委外 AI

| 编号 | 场景 | 操作 | 预期 |
|---|---|---|---|
| AI-OUT-001 | 新建对话 | 首次发送“查看全部委外项目” | 正常返回项目卡 |
| AI-OUT-002 | 快捷项目 | 点击“查看项目” | 自动发送 Prompt |
| AI-OUT-003 | 快捷异常 | 点击“查看所有异常” | 返回异常或空状态 |
| AI-OUT-004 | 查看图纸 | 点击 AI 图纸动作 | 打开图纸页并带筛选条件 |
| AI-OUT-005 | 委外审批 | 打开审批待办并提交通过 | 状态刷新，Web 同步更新 |
| AI-OUT-006 | 委外驳回 | 填写意见后驳回 | 后端返回成功，待办移除或更新 |
| AI-OUT-007 | 退场接口门禁 | 打开 outsource_confirmation | 不调用已退场 Web API |
| AI-OUT-008 | 通知跳转 | 点击加工商进度通知 | 打开对应委外进度/工单 |

### 9.3 品质 AI

| 编号 | 场景 | 操作 | 预期 |
|---|---|---|---|
| AI-QUA-001 | 模拟提醒清理 | 打开品质页面 | 不存在固定公司和固定日期提醒 |
| AI-QUA-002 | 领取质检 | 点击待领取任务 | 进入质检中，列表刷新 |
| AI-QUA-003 | 免检 | 填写免检说明并提交 | 提交成功 |
| AI-QUA-004 | 抽检 | 填写抽检、合格、不合格数量 | 校验通过后提交成功 |
| AI-QUA-005 | 数量错误 | 合格加不合格不等于入库数 | 阻止提交并提示 |
| AI-QUA-006 | 质量异常 | 打开 quality_issue | 展示异常卡，无领取按钮 |
| AI-QUA-007 | 操作消息 | 返回纯 uiActions 消息 | 按钮正常显示 |
| AI-QUA-008 | 通知跳转 | 点击质检提醒 | 自动打开对应质检任务 |

### 9.4 加工商 AI

| 编号 | 场景 | 操作 | 预期 |
|---|---|---|---|
| AI-PRO-001 | 待办模式 | 进入加工商常驻会话 | 不显示输入框 |
| AI-PRO-002 | 新对话 | 点击新对话 | 显示输入框并可发送 |
| AI-PRO-003 | 报价 | 点击询价报价动作 | 打开指定 invitation |
| AI-PRO-004 | 接单 | 点击接单动作并确认 | 订单状态更新 |
| AI-PRO-005 | 拒单 | 填写理由后拒单 | 订单状态更新 |
| AI-PRO-006 | 收料 | 点击收料动作 | 打开指定 shipment |
| AI-PRO-007 | 进度 | 点击上报进度 | 打开指定订单进度表单 |
| AI-PRO-008 | 异常 | 点击异常上报 | 表单预填订单和项目 |
| AI-PRO-009 | 催单回复 | 填写并提交回复 | 后端成功，通知刷新 |
| AI-PRO-010 | 报价时限 | 填写 60 分钟 | 提交成功 |
| AI-PRO-011 | 图纸下载 | 点击合并图纸下载 | 下载或进入正确图纸页 |
| AI-PRO-012 | 收料补发 | Web 有待收料数据后进入手机 | 待收料通知可见 |

## 10. 联调顺序

必须按以下顺序联调：

1. Agent 会话创建和 `session_id`。
2. 角色常驻会话和角色队列。
3. 品质领取、提交质检。
4. 加工商现有 ERP 业务页深链。
5. 加工商动作路由。
6. 委外审批接口。
7. 委外确认有效接口门禁。
8. 服务端历史摘要、删除、归档。
9. 通知路由。
10. 订单中心和主动刷新。

如果前一步未通过，禁止用模拟成功结果推进下一步。

## 11. 建议提交拆分

### 提交 1：公共数据契约和委外会话修复

- 新增 `aiConversationContract.js`。
- 修复委外 `session_id`。
- 统一角色名称配置。

### 提交 2：品质模拟数据清理和消息动作展示

- 删除硬编码品质提醒。
- 增加 UI action、interaction 组件。
- 增加未知动作提示。

### 提交 3：品质任务闭环

- 任务分类。
- 质检任务深链。
- 质量异常深链。
- 领取、提交后刷新。

### 提交 4：加工商业务页深链

- 订单、收料、进度、异常页面接收参数。
- 验证询价和图纸已有深链。

### 提交 5：加工商动作闭环

- 八类动作路由。
- 催单回复和报价时限弹层。
- 待办模式和通知补发。

### 提交 6：委外快捷入口和待办

- 三个快捷工具。
- 委外业务页面路由。
- 审批、发料、异常和跟进任务。

### 提交 7：历史、通知和订单中心

- 服务端历史。
- 通知动作路由。
- 订单中心入口。

### 提交 8：公共逻辑收敛和回归

- 抽取 `useRoleAiConversation`。
- 清理重复实现。
- 完成全角色回归。

## 12. 风险与处理

### 风险 1：Web 可见按钮背后的接口已经退场

已确认 `resolveSchedulingOutsourceConfirmationTask` 当前会直接抛错。

处理：

- 不能仅根据 Web UI 判断接口可用。
- 所有写操作必须以实际网络请求或后端路由为准。
- 接口未确认前只提供查看和业务页跳转。

### 风险 2：Agent 接口与 ERP 接口认证头不同

处理：

- Agent 会话接口继续使用 CAIGOU base 和 `x-procurement-token`。
- ERP 业务页继续使用项目现有 `http` 封装。
- 禁止在动作路由中手工复制 token。

### 风险 3：业务页面没有深链能力

处理：

- 先完成步骤 7，再接加工商动作。
- 目标记录未找到时不自动打开第一条记录。

### 风险 4：Web 或其他设备已处理任务

处理：

- 写操作前使用后端版本号或最新详情。
- 409、任务已处理、状态冲突均提示后刷新。
- 不在本地强行修改为成功状态。

### 风险 5：轮询造成重复请求

处理：

- 每类请求增加 loading 锁。
- 页面隐藏时清理定时器。
- 通知按 ID 去重，消息按 message ID 去重。

### 风险 6：一次性抽公共组件引发大回归

处理：

- P0、P1 先在现有页面完成。
- 共享 composable 放在最后一个独立提交。
- 每抽一个公共能力就回归三个角色。

## 13. 回退方案

### 13.1 P0 回退

- `resolveSessionId` 可以只在委外页面局部使用，不影响其他角色。
- 删除模拟提醒不可回退为固定数据；如通知接口异常，展示“暂无提醒”。

### 13.2 业务动作回退

- 动作路由可以按角色或 actionType 增加开关。
- 单个动作异常时回退为“前往业务页面处理”。
- 禁止回退为静默按钮或伪成功。

### 13.3 历史同步回退

- 服务端摘要失败时读取本地缓存。
- 服务端恢复后自动以服务端结果为主合并本地临时会话。

### 13.4 订单中心回退

- 移除订单中心入口不影响待办和新对话。
- 品质始终保留 Web 同款未接入提示。

## 14. 完成定义

只有全部满足以下条件，才算本次对齐完成：

- [ ] 委外 AI 可以稳定创建、发送和打开历史会话。
- [ ] 品质页面不存在硬编码业务提醒。
- [ ] 品质质检可以领取并完成结果提交。
- [ ] 品质异常使用独立卡片展示。
- [ ] 加工商八类动作均有可执行结果或明确业务页跳转。
- [ ] 加工商待办模式不允许向常驻会话发消息。
- [ ] 委外审批、发料、异常和跟进至少具备有效处理入口。
- [ ] 未调用任何已退场的委外确认 API。
- [ ] 委外、品质、加工商历史均以服务端摘要为主。
- [ ] 通知点击可以进入对应业务，不再只弹文本。
- [ ] 委外和加工商具备订单中心入口。
- [ ] Web 和手机端处理同一业务后状态一致。
- [ ] H5 和至少一个 App 真机完成回归。
- [ ] 不存在无响应按钮、空白操作消息或伪成功提示。

## 15. 推荐排期

按一名前端主开发、后端按需配合估算：

| 阶段 | 内容 | 预计 |
|---|---|---:|
| P0 | 公共契约、委外 ID、品质模拟数据和消息动作 | 1～2 人日 |
| P1-A | 品质任务和质检闭环 | 2～3 人日 |
| P1-B | 加工商深链和动作闭环 | 3～4 人日 |
| P1-C | 委外快捷入口、待办和审批 | 3～5 人日，取决于有效接口 |
| P2 | 历史、通知、订单中心和刷新 | 3～4 人日 |
| P3 | 公共逻辑抽取和全量回归 | 2～3 人日 |

总计约 14～21 人日，仅包含 `uniappApp` 开发和联调工作。委外确认等能力如果缺少有效接口，不计入本次后端开发范围，UniApp 按本文约定降级为查看详情或跳转已有业务页。
