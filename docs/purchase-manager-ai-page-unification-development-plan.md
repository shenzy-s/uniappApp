# 采购主管 AI 页面统一改造分步骤开发方案

日期：2026-07-16  
状态：代码改造与自动化契约已完成；真实 ERP 联调、真机 UI 与灰度待验证  
目标端：`uniappApp`  
关联端：`management-system`、Agent Backend、ERP Workflow  
页面正式名称：**采购主管AI页面**

---

## 1. 文档目的

本文用于指导采购主管 UniApp AI 页面的完整改造，解决以下问题：

1. 采购主管入口实际跳转到采购人员页面，导致标题、能力和角色语义混用。
2. 采购主管页面框架与其他角色 AI 页面不一致。
3. ERP 审批和 AI 待办概念混合，容易产生数量、状态和完成口径冲突。
4. management-system 与 UniApp 展示的审批结果不一致。
5. 页面中的采购执行任务、ERP 审批、AI 业务待办缺少明确的数据归属。

本文不仅描述页面样式，还规定数据权威、接口职责、权限校验、状态流转、异常处理、测试方法和发布顺序。开发过程中如遇到实现与本文边界冲突，应先调整设计或重新评审，不允许通过前端补数据、改文案掩盖数据源问题。

---

## 2. 最终目标

改造完成后，采购主管从首页进入独立的“采购主管AI页面”，页面结构与其他角色 AI 页面保持一致。

### 2.1 侧边栏固定结构

```text
待办事项
订单中心
新对话

历史记录
├─ 历史会话 A
├─ 历史会话 B
└─ 历史会话 C
```

### 2.2 页面主导航固定结构

```text
待办事项 | 订单中心 | 新对话
```

主导航不得出现以下旧入口名称：

- 审批待办
- 主管总览
- 采购决策
- 历史记录

其中“历史记录”只放在侧边栏中，不占用页面主导航位置。

### 2.3 待办事项页内部结构

```text
采购主管待办事项

ERP审批工具
└─ 直接读取当前登录用户在 ERP Workflow 中可处理的审批任务

AI待办
└─ 只展示 AI 处理业务过程中生成的待处理事项

AI提醒（如本期保留）
└─ 只展示风险和建议，不具备审批或完成业务的权威性
```

### 2.4 订单中心

订单中心展示采购主管权限范围内的 ERP 采购业务订单、执行状态和异常情况。订单中心不等于 AI 待办，也不负责计算 ERP 审批数量。

### 2.5 新对话

新对话使用采购主管角色上下文创建 AI 会话，历史记录只展示采购主管自己的可见会话，不得与采购人员会话串用。

---

## 3. 不可突破的业务边界

本节是整个改造的强制边界。

### 3.1 ERP 审批归 ERP 所有

ERP Workflow 是以下信息的唯一权威来源：

- 流程实例；
- 当前审批节点；
- 当前审批任务；
- 审批任务分配；
- 可审批用户；
- 审批权限；
- 审批状态；
- 通过、驳回结果；
- 审批历史；
- 并发和重复提交校验。

AI 系统只提供读取和操作入口，不拥有审批状态，不建立第二套审批任务。

### 3.2 AI 待办归 AI 业务处理所有

AI 待办只允许表示 AI 业务处理过程中生成的事项，例如：

- 待补充业务资料；
- 待确认 AI 生成的拆单建议；
- 待处理询价异常；
- 待确认供应商回复；
- 待跟进交期风险；
- 待确认替代料或闲置料方案；
- 待处理 AI 检测到的业务阻塞。

以下内容不得作为 AI 待办生成：

- 采购主管审批；
- 设计主管审批；
- 总经理审批；
- 委外审批；
- “等待某人审批”；
- 根据 ERP 订单状态推算出来的“虚拟审批任务”；
- ERP Workflow 已存在 task 的镜像副本。

### 3.3 订单中心归 ERP 业务查询所有

订单中心负责展示业务订单和执行状态，例如：

- 待拆单；
- 待下单；
- 跟单中；
- 待转单；
- 待发货；
- 已完成；
- 异常订单。

这些状态可以来自 ERP 采购业务接口，但不得直接计入 AI 待办数量，也不得直接计入 ERP 审批数量。

### 3.4 三类数据不得互相补算

```text
ERP审批数 != AI待办数 != 订单状态数
```

禁止以下行为：

1. 根据订单的“当前审批节点”补出 ERP 审批任务。
2. 根据 AI 通知消息补出 ERP 审批任务。
3. 根据 role-queue 中的审批提示补出 ERP 审批任务。
4. 把“待拆单、待下单、跟单中”等订单状态合并成 AI 待办数量。
5. 把 ERP 审批和 AI 待办合并显示成含义不明的“总待办数”。

### 3.5 AI 页面允许操作审批，但动作必须落到 ERP

允许用户在采购主管 AI 页面点击“通过”或“驳回”，但完整链路必须为：

```text
用户在 AI 页面点击审批操作
→ Agent Backend 使用当前登录身份调用 ERP 正式审批接口
→ ERP 校验 task、用户、权限、节点和版本
→ ERP 返回正式审批结果
→ AI 页面重新读取 ERP 审批列表
```

禁止出现：

```text
用户点击“完成”
→ 只修改 AI 本地状态
→ ERP task 仍处于待审批状态
```

### 3.6 “直接读取 ERP”不等于客户端绕过后端

UniApp 不建议直接跨域调用 ERP 内部 Workflow 服务。推荐链路为：

```text
UniApp
→ Agent Backend 的 ERP 审批适配接口
→ ERP Workflow 正式接口
```

这里的“直接读取 ERP”指审批数据不经过 AI 推理、不从 AI 队列推导、不使用本地镜像作为权威；Agent Backend 只做认证传递、字段标准化、错误映射和审计。

---

## 4. 当前实现盘点

### 4.1 UniApp 页面

采购人员页面：

```text
pages/purchase/aiConversation/index.vue
```

采购主管独立页面：

```text
pages/purchase/managerAiConversation/index.vue
```

采购主管 API：

```text
api/purchase/managerAiConversation.js
```

页面配置：

```text
pages.json
```

首页角色入口：

```text
pages/index/index.vue
```

### 4.2 当前关键问题

采购主管独立页面当前在 `onLoad` 中执行：

```js
uni.redirectTo({
  url: '/pages/purchase/aiConversation/index?roleKey=purchase_manager'
})
```

因此实际运行时：

1. 采购主管进入采购人员页面。
2. 原生导航栏使用采购人员页面在 `pages.json` 中的固定标题。
3. 页面只通过 `roleKey=purchase_manager` 局部开启主管能力。
4. 采购人员和采购主管的页面职责混合。
5. 已存在的采购主管独立页面主体没有真正运行。

### 4.3 当前审批链路

当前采购主管 API 通过常驻会话调用：

```text
POST /api/sessions/{sessionId}/procurement/approval/bootstrap
POST /api/sessions/{sessionId}/procurement/approval/detail
POST /api/sessions/{sessionId}/procurement/approval/action
```

Agent Backend 最终会读取 ERP Workflow 的 `my-todos`，但当前 profile 识别依赖会话角色状态和部分兼容判断。方案实施时应逐步将 ERP 审批读取从“会话展示能力”收敛为“当前用户的 ERP 能力”，避免普通聊天会话状态影响审批列表。

### 4.4 当前 AI 角色队列

现有接口：

```text
GET /api/sessions/role-queue/purchase_manager
```

需要确认其数据中是否混入 ERP 审批投影。如果混入，必须在服务端完成分类或排除；不能仅在 UniApp 通过中文标题过滤，因为中文标题和展示文案不是稳定的数据契约。

---

## 5. 目标页面信息架构

### 5.1 页面标题

以下位置统一使用“采购主管AI页面”：

- `pages.json` 原生导航栏标题；
- 页面内部顶部标题；
- 首页菜单名称；
- 页面路由配置名称；
- 埋点页面名称；
- 测试用例描述。

不再使用：

- 采购主管AI对话；
- 采购主管常驻会话；
- 采购人员AI对话；
- 采购主管工作台。

“采购主管常驻会话”可以继续作为后端会话记录内部标题，但不能作为用户可见页面名称。

### 5.2 页面布局

```text
┌──────────────────────────────┐
│ 返回       采购主管AI页面   菜单 │
├──────────────────────────────┤
│ [待办事项] [订单中心] [新对话] │
├──────────────────────────────┤
│                              │
│ 当前模式内容                  │
│                              │
├──────────────────────────────┤
│ 对话模式下显示输入框           │
└──────────────────────────────┘
```

侧边栏：

```text
┌────────────────────┐
│ 采购主管AI页面      │
├────────────────────┤
│ 待办事项            │
│ 订单中心            │
│ 新对话              │
├────────────────────┤
│ 历史记录            │
│ 会话一              │
│ 会话二              │
└────────────────────┘
```

### 5.3 模式枚举

页面内部模式统一为：

```js
const PAGE_MODE = {
  TODO: 'todo',
  ORDER: 'order',
  CHAT: 'chat'
}
```

禁止继续使用采购主管旧页面中的：

```text
approval
overview
chat
```

ERP 审批是 `todo` 页面内的一个业务区块，不是一级页面模式。

### 5.4 默认入口

采购主管首次进入页面：

```text
默认模式 = todo
```

进入后并行加载：

1. ERP 审批列表；
2. AI 待办列表；
3. 顶部通知数量（如果保留）；
4. 历史记录摘要可延迟到打开侧边栏时加载。

订单中心不应在默认进入时全量加载，避免无关请求影响首屏。

---

## 6. 统一 AI 页面框架方案

### 6.1 实施原则

采购主管保留独立路由和独立角色配置，但复用其他 AI 页面的页面壳、侧边栏、主导航、历史记录和聊天组件。

目标关系：

```text
采购人员入口
→ pages/purchase/aiConversation/index.vue

采购主管入口
→ pages/purchase/managerAiConversation/index.vue
```

两个入口可以共享组件，但不能通过页面重定向实现角色复用。

### 6.2 建议抽取的公共组件

如当前仓库尚无等价公共组件，建议在不一次性重构所有 AI 页面的前提下，按以下边界抽取：

```text
components/ai/AiPageHeader.vue
components/ai/AiModeTabs.vue
components/ai/AiConversationDrawer.vue
components/ai/AiHistoryList.vue
components/ai/AiChatTimeline.vue
components/ai/AiChatComposer.vue
components/ai/AiLoadingState.vue
components/ai/AiEmptyState.vue
components/ai/AiErrorState.vue
```

公共组件只接收通用数据和事件，不读取采购主管专用 API，不内置 `purchase_manager` 判断。

示例：

```vue
<ai-mode-tabs
  :active-mode="currentMode"
  :items="modeItems"
  @change="handleModeChange"
/>
```

采购主管角色配置：

```js
const pageConfig = {
  roleKey: 'purchase_manager',
  pageTitle: '采购主管AI页面',
  modes: [
    { key: 'todo', label: '待办事项' },
    { key: 'order', label: '订单中心' },
    { key: 'chat', label: '新对话' }
  ]
}
```

### 6.3 本期公共化边界

本期必须统一：

- 标题栏；
- 菜单按钮；
- 侧边栏结构；
- 三个主导航；
- 历史记录展示；
- 新对话空状态；
- 消息区；
- 输入区；
- loading、empty、error 视觉状态；
- 安全区和键盘避让。

本期不要求一次性重写所有角色 AI 页面的业务内容。可先让采购主管复用已稳定的通用组件，后续再逐角色迁移。

### 6.4 禁止在公共组件内实现的逻辑

- ERP 审批字段归一化；
- 采购主管审批权限判断；
- 采购订单分组；
- AI 待办状态流转；
- `purchase_manager` 专用提示词；
- 供应商、设计、生产等角色专用文案。

这些逻辑应保留在角色页面、角色 composable 或对应 API 适配层中。

---

## 7. 待办事项页详细设计

### 7.1 页面区块顺序

固定顺序：

```text
采购主管待办事项

1. ERP审批工具
2. AI待办
3. AI提醒（存在数据或产品确认保留时显示）
```

不得把订单中心的订单分组直接嵌入待办事项页。

### 7.2 ERP 审批工具区

区块标题：

```text
ERP审批工具
```

区块副标题：

```text
直接读取 ERP 当前账号可处理的审批任务
```

数量文案：

```text
2项待审批
```

禁止使用：

```text
2条AI待办
2项AI审批
AI生成2条审批
```

每张卡片至少展示：

| UI 字段 | 数据字段 |
|---|---|
| 业务单号 | `businessNo` / `requestNo` / `businessKey` |
| 模号 | `moldNo` |
| 审批类型 | `businessTypeLabel` |
| 当前节点 | `nodeName` |
| 提交时间 | `createdAt` |
| 状态 | `statusLabel` |

每条审批必须具备稳定标识：

```text
taskId
processInstanceId
businessKey
```

缺少 `taskId` 的数据不能显示可操作的“通过/驳回”按钮。

### 7.3 ERP 审批区状态

加载中：

```text
正在读取 ERP 审批任务...
```

真实空数据：

```text
当前账号暂无可处理的 ERP 审批任务。
```

查询失败：

```text
ERP 审批读取失败，请重试。
```

检测到业务状态异常：

```text
检测到业务单据处于采购主管审批阶段，但当前账号未匹配到可处理的 ERP 流程任务。
```

错误状态不得降级为空状态。

### 7.4 AI 待办区

区块标题：

```text
AI待办
```

区块副标题：

```text
AI 处理业务过程中生成的待处理事项
```

每条 AI 待办至少包含：

| 字段 | 说明 |
|---|---|
| `todoId` | AI 待办唯一标识 |
| `todoType` | 稳定的待办类型编码 |
| `title` | 展示标题 |
| `summary` | 摘要 |
| `status` | AI 待办状态 |
| `businessKey` | 可选，关联 ERP 业务单据 |
| `actionType` | 允许的处理动作 |
| `createdBy` | 必须可识别为 AI/Agent 来源 |
| `createdAt` | 创建时间 |
| `updatedAt` | 更新时间 |

推荐状态：

```text
pending      待处理
processing   处理中
blocked      被阻塞
completed    已完成
cancelled    已取消
```

AI 待办不得使用 ERP 的 `taskId` 作为自身唯一标识。

### 7.5 被 ERP 审批阻塞的 AI 待办

如果某个后续 AI 业务事项必须等待 ERP 审批结果，例如“审批通过后启动供应商询价”，则 AI 待办可以存在，但必须标记为阻塞：

```json
{
  "todoId": "ai-todo-1001",
  "status": "blocked",
  "blockedBy": {
    "type": "erp_approval",
    "processInstanceId": "5001",
    "businessKey": "PR20260716145614"
  }
}
```

该待办不得显示“审批通过”按钮，也不得允许用户手工将其完成。ERP 审批事件到达后，由 AI 业务服务决定激活、取消或重建后续事项。

### 7.6 AI 提醒区

AI 提醒不是 AI 待办，默认只允许：

- 查看；
- 进入关联业务；
- 标记已读；
- 忽略提醒。

AI 提醒不得：

- 直接修改 ERP 业务状态；
- 代表 ERP 审批通过；
- 代表 AI 待办完成；
- 计入 ERP 审批数；
- 默认计入 AI 待办数。

---

## 8. 订单中心详细设计

### 8.1 数据范围

订单中心读取采购主管有权查看的 ERP 采购业务数据。是否包含全部采购员订单，由 ERP 权限决定，不由 UniApp 前端通过 `roleKey` 扩大范围。

### 8.2 建议分组

与现有采购 AI 页面可见订单框架保持一致，建议分组：

```text
待处理
跟单中
异常
已完成
```

具体状态映射必须由订单中心接口或共享适配层输出，页面不通过中文状态文本进行判断。

### 8.3 搜索和筛选

至少支持：

- 模号；
- 采购单号；
- 设计订单号；
- 供应商；
- 订单状态；
- 时间范围。

移动端首期可保留现有搜索能力，但接口参数和状态映射必须与采购人员订单中心保持兼容。

### 8.4 与审批的关系

订单详情可以显示：

```text
当前业务节点：采购主管审批
```

如果当前账号同时存在对应 ERP task，可显示：

```text
打开ERP审批
```

但订单中心不得自行生成审批操作参数。打开审批时必须使用 ERP 审批列表或详情接口返回的 `taskId`。仅有订单号、节点名称或业务状态时，不允许提交审批。

---

## 9. 新对话与历史记录详细设计

### 9.1 新对话

创建会话时必须传递：

```json
{
  "roleContextKey": "purchase_manager",
  "roleContextLabel": "采购主管",
  "roleContextTitle": "采购主管常驻会话或采购主管对话"
}
```

用户可见页面标题仍为“采购主管AI页面”。

### 9.2 新对话快捷问题

建议：

- 汇总当前采购异常和阻塞原因；
- 分析当前待决策报价；
- 汇总供应商交期风险；
- 查询指定采购订单；
- 给出当前采购执行建议。

“打开 ERP 审批”可以作为导航快捷操作，但不得让大模型自行构造审批结果或绕过正式审批交互。

### 9.3 历史记录

历史记录只展示符合以下条件的会话：

```text
roleResidentKey == purchase_manager
或 roleContextKey == purchase_manager
```

不得仅依靠标题中是否含有“采购主管”进行过滤。

历史记录支持：

- 打开会话；
- 删除会话；
- 加载更多（如已有分页）；
- 空数据；
- 加载失败。

如其他 AI 页面已支持重命名，则保持相同能力；如尚未统一支持，本期不单独新增。

### 9.4 会话隔离

必须验证：

- 采购主管看不到采购人员私有会话；
- 采购人员看不到采购主管私有会话；
- 切换会话不会改变当前页面角色；
- 打开旧会话不会把原生标题改成“采购人员AI对话”；
- 普通聊天会话删除不影响 ERP 审批读取能力。

---

## 10. 后端接口与数据契约

### 10.1 推荐拆分

推荐将审批接口从聊天会话路径中解耦，形成当前用户维度的 ERP 能力接口。

建议接口：

```http
GET  /api/erp-approvals/me
GET  /api/erp-approvals/{taskId}
POST /api/erp-approvals/{taskId}/approve
POST /api/erp-approvals/{taskId}/reject
```

如本期为了控制改造范围继续复用现有 `/api/sessions/{sessionId}/procurement/approval/*`，也必须满足：

1. 数据仍直接来自 ERP Workflow。
2. 使用当前登录 token 权限。
3. 会话只承载 UI 上下文，不能决定用户是否有审批权限。
4. 不从 session message、role-queue 或订单状态补审批数据。
5. 后续保留迁移到无会话接口的明确任务。

### 10.2 ERP 审批列表返回契约

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "source": "erp_workflow",
    "total": 2,
    "updatedAt": "2026-07-16T15:30:00+08:00",
    "items": [
      {
        "taskId": "1001",
        "processInstanceId": "5001",
        "businessKey": "PR20260716145614",
        "businessType": "design_order",
        "businessTypeLabel": "设计订单",
        "processCode": "design_new_model_approval",
        "nodeCode": "purchase_manager_approval",
        "nodeName": "采购主管审批",
        "requestId": "537",
        "requestNo": "PR20260716145614",
        "moldNo": "M250238-P4",
        "title": "设计订单采购主管审批",
        "status": "pending",
        "statusLabel": "待审批",
        "createdAt": "2026-07-16T14:56:00+08:00",
        "version": "1",
        "actions": ["approve", "reject"]
      }
    ]
  }
}
```

### 10.3 列表契约强制要求

- `source` 必须为 `erp_workflow`。
- `total` 必须等于本次返回并可解释的任务总数。
- 每个可操作任务必须有 `taskId`。
- `actions` 由后端根据 ERP 权限输出。
- 前端不能因为角色参数是 `purchase_manager` 就自行添加 `approve`。
- `status=pending` 才能显示审批动作。
- `taskId` 集合是跨端一致性验收的主键集合。

### 10.4 审批详情契约

详情至少包括：

- 列表中的全部任务字段；
- 申请信息；
- 业务单据信息；
- 物料或明细；
- 流程节点；
- 历史审批记录；
- 可执行动作；
- 当前版本号；
- 是否必须填写意见。

详情接口必须再次从 ERP 校验 task 状态，不能完全信任列表缓存。

### 10.5 审批提交契约

通过请求：

```json
{
  "comment": "同意",
  "version": "1",
  "idempotencyKey": "purchase-manager-1001-approve-uuid"
}
```

驳回请求：

```json
{
  "comment": "请补充材料信息",
  "version": "1",
  "idempotencyKey": "purchase-manager-1001-reject-uuid"
}
```

提交成功后：

1. 关闭详情弹层。
2. 提示 ERP 已提交成功。
3. 重新读取 ERP 审批列表。
4. 不直接使用前端数组 `splice` 作为最终状态。
5. 不直接修改订单业务状态。

### 10.6 AI 待办接口契约

建议接口：

```http
GET /api/ai-todos/me?roleKey=purchase_manager
```

或保留：

```http
GET /api/sessions/role-queue/purchase_manager
```

但返回项必须有稳定来源分类：

```json
{
  "todoId": "ai-todo-001",
  "source": "agent",
  "roleKey": "purchase_manager",
  "todoType": "supplier_quote_exception",
  "title": "确认供应商报价异常",
  "summary": "报价与历史价格偏差较大",
  "status": "pending",
  "actionType": "manual_confirm",
  "businessKey": "PR20260716145614",
  "createdBy": "ai",
  "createdAt": "2026-07-16T15:00:00+08:00"
}
```

服务端必须排除：

```text
source == erp_workflow
todoType == approval
任何仅用于投递审批通知的 role-queue 项
```

### 10.7 错误码建议

| 错误码 | 含义 | 前端处理 |
|---|---|---|
| `ERP_APPROVAL_UNAVAILABLE` | ERP审批服务不可用 | 显示错误和重试，不显示为空 |
| `ERP_APPROVAL_TASK_NOT_FOUND` | task不存在或已处理 | 提示状态变化并刷新 |
| `ERP_APPROVAL_FORBIDDEN` | 当前用户无权审批 | 提示无权限并刷新 |
| `ERP_APPROVAL_VERSION_CONFLICT` | 并发版本冲突 | 提示已变化并刷新详情和列表 |
| `ERP_APPROVAL_COMMENT_REQUIRED` | 审批意见必填 | 保留弹层并定位输入框 |
| `AI_TODO_LOAD_FAILED` | AI待办读取失败 | 只影响AI待办区 |
| `ORDER_CENTER_LOAD_FAILED` | 订单中心读取失败 | 只影响订单中心 |

不同区块的错误必须隔离。ERP 审批失败时，AI 待办仍可正常显示；AI 待办失败时，ERP 审批仍可操作。

---

## 11. 身份与权限边界

### 11.1 权限依据

审批授权必须以 ERP 识别的当前登录身份为准：

- ERP userId；
- ERP roleKeys；
- ERP permissions；
- task assignee；
- task candidate users/groups；
- ERP 当前节点状态。

以下信息只用于页面路由和显示，不能用于后端授权：

- URL 中的 `roleKey=purchase_manager`；
- 页面标题；
- 前端本地缓存角色；
- 会话标题；
- AI 提示词。

### 11.2 前端保护

前端仍需根据接口返回的 `actions` 控制按钮显示，但该控制只是用户体验保护，不替代后端权限验证。

### 11.3 后端保护

每次列表、详情和提交都必须携带并验证当前用户 token。提交时 ERP 必须再次验证 task 是否属于当前用户可处理范围。

### 11.4 角色切换

如果应用支持同一账号多角色切换：

1. 切换角色后清理当前页面缓存。
2. 重新读取角色对应历史会话。
3. ERP审批仍以当前 token 的实际权限为准。
4. 不允许仅切换前端 `roleKey` 获得采购主管审批按钮。

---

## 12. 状态管理边界

采购主管页面至少拆分以下状态：

```js
const currentMode = ref('todo')

const erpApprovalState = reactive({
  loading: false,
  error: '',
  items: [],
  total: 0,
  updatedAt: ''
})

const aiTodoState = reactive({
  loading: false,
  error: '',
  items: [],
  total: 0
})

const orderCenterState = reactive({
  loading: false,
  error: '',
  items: [],
  filters: {}
})

const chatState = reactive({
  sessionId: '',
  messages: [],
  sending: false
})
```

禁止把 ERP 审批响应的整个 `state` 覆盖到聊天 `sessionState`。不同数据域应独立更新，避免审批刷新清空消息、订单刷新污染待办等问题。

---

## 13. 分步骤实施计划

## 阶段 0：需求基线与数据核验

### 任务 0.1：冻结术语

在需求、接口和页面中统一：

| 名称 | 定义 |
|---|---|
| 采购主管AI页面 | UniApp采购主管独立AI页面 |
| ERP审批工具 | 读取并操作ERP Workflow的页面区块 |
| AI待办 | AI业务处理生成的事项 |
| 订单中心 | ERP采购业务订单查询与执行状态 |
| AI提醒 | AI风险和建议，不是待办或审批 |

### 任务 0.2：核验两张现有订单

以以下订单作为联调样本：

```text
PR20260716145614
PR20260715161404
```

逐项记录：

- ERP business record；
- workflow instanceId；
- active taskId；
- processCode；
- nodeCode；
- task assignee/candidates；
- 当前采购主管 ERP userId；
- ERP `my-todos` 原始返回；
- Agent Backend 标准化后返回；
- management-system 显示结果；
- UniApp 显示结果。

### 阶段 0 完成标准

- 两张订单是否真实生成 ERP task 已确认。
- 当前账号是否有权限处理已确认。
- Agent 过滤前后的数量差异已确认。
- 数据问题与页面问题已分开记录。

---

## 阶段 1：恢复采购主管独立页面入口

### 修改文件

```text
uniappApp/pages/purchase/managerAiConversation/index.vue
uniappApp/pages/index/index.vue
uniappApp/pages.json
```

### 任务 1.1：删除无条件重定向

删除采购主管页面 `onLoad` 中跳往采购人员页面的逻辑。

### 任务 1.2：确认首页入口

首页“采购主管AI页面”必须直接导航至：

```text
/pages/purchase/managerAiConversation/index
```

不再通过采购人员页面和 query 参数间接进入。

### 任务 1.3：统一标题

`pages.json` 中采购主管页面标题设置为：

```json
{
  "navigationBarTitleText": "采购主管AI页面"
}
```

页面内部标题也设置为“采购主管AI页面”。

### 任务 1.4：移除采购人员标题兜底

检查采购主管路径下所有：

```text
采购人员AI对话
采购主管AI对话
```

用户可见文案统一为“采购主管AI页面”。后端会话内部标题不做强制迁移。

### 阶段 1 完成标准

- 采购主管入口不再打开采购人员 route。
- 原生标题和页面标题均为“采购主管AI页面”。
- 返回、刷新、重新进入后标题不变化。
- 采购人员页面行为不受影响。

---

## 阶段 2：统一 AI 页面框架

### 任务 2.1：对齐参考页面

选择一个已经稳定具备以下结构的 AI 页面作为视觉参考：

- 侧边栏；
- 待办事项；
- 订单中心；
- 新对话；
- 历史记录；
- 消息区；
- 输入区。

优先参考仓库中已上线且交互完整的角色页面，不直接复制全部业务代码。

### 任务 2.2：抽取或复用公共页面壳

按第 6 节边界提取公共组件。若本期不宜大范围抽取，至少应提取侧边栏和三入口导航，避免采购主管继续维护特殊结构。

### 任务 2.3：替换一级模式

将采购主管页面：

```text
审批待办 | 主管总览 | 新对话
```

替换为：

```text
待办事项 | 订单中心 | 新对话
```

### 任务 2.4：实现侧边栏

侧边栏固定顺序：

1. 待办事项；
2. 订单中心；
3. 新对话；
4. 分隔线；
5. 历史记录标题；
6. 历史会话列表。

### 任务 2.5：统一视觉状态

统一以下样式和交互：

- 顶部高度；
- 返回按钮；
- 菜单按钮；
- 导航选中态；
- 卡片间距；
- 加载占位；
- 空状态；
- 错误状态；
- 底部安全区；
- 键盘弹出；
- 对话滚动到底部。

### 阶段 2 完成标准

- 页面框架与其他 AI 页面一致。
- 页面和侧边栏入口名称完全符合需求。
- 历史记录只出现在侧边栏。
- ERP审批不再作为一级导航。

---

## 阶段 3：ERP 审批数据链路收敛

### 涉及文件

```text
uniappApp/api/purchase/managerAiConversation.js
uniappApp/pages/purchase/managerAiConversation/index.vue
management-system/ruoyi-fastapi-backend/agent/backend/app/routers/procurement.py
management-system/ruoyi-fastapi-backend/agent/backend/app/modules/procurement/handlers/approval_entry.py
management-system/ruoyi-fastapi-backend/agent/backend/app/modules/procurement/handlers/approval_conversation.py
management-system/ruoyi-fastapi-backend/agent/backend/app/agent/skills/purchase_approval.py
management-system/ruoyi-fastapi-backend/agent/backend/app/workflow/approval/client.py
```

### 任务 3.1：确认唯一读取源

采购主管 ERP 审批列表只允许调用 ERP Workflow `my-todos` 或其正式等价接口。

### 任务 3.2：服务端统一标准化

在 Agent Backend 完成：

- 多业务类型查询；
- 采购主管节点筛选；
- 字段标准化；
- taskId 去重；
- 错误映射；
- 权限透传；
- 日志和 traceId。

UniApp 不重复实现流程节点识别。

### 任务 3.3：明确支持的审批业务类型

首期至少确认：

```text
design_order
```

如采购主管还需要委外等审批，应在服务端通过明确的 `businessType` 和 `processCode` 纳入，不得用模糊标题匹配。

### 任务 3.4：审批列表接入

待办事项页的 ERP审批工具区加载统一列表，独立维护 loading/error/items。

### 任务 3.5：审批详情接入

点击卡片后使用 `taskId` 打开详情。详情加载过程中禁用提交按钮。

### 任务 3.6：审批提交接入

提交必须携带：

- taskId；
- action；
- comment；
- version；
- idempotencyKey。

驳回意见默认必填；通过意见是否必填由接口 `commentRequired` 决定。

### 任务 3.7：提交后刷新

ERP 成功后重新请求列表。ERP 返回失败时保留详情和用户输入，不移除列表项。

### 阶段 3 完成标准

- ERP、management-system、UniApp 的 taskId 集合一致。
- ERP 查询失败与空数据有不同 UI。
- 页面不从订单状态补审批。
- 页面不从 AI 待办补审批。
- 审批操作最终由 ERP 完成。

---

## 阶段 4：AI 待办数据清理与接入

### 涉及文件

```text
uniappApp/api/purchase/managerAiConversation.js
uniappApp/pages/purchase/managerAiConversation/index.vue
management-system/ruoyi-fastapi-backend/agent/backend/app/modules/approval/adapters/role_queue_provider.py
management-system/ruoyi-fastapi-backend/agent/backend/app/modules/procurement/adapters/role_queue_policy.py
```

### 任务 4.1：盘点 role-queue 项目来源

为每种当前返回项标记：

- 生成服务；
- source；
- todoType；
- 是否 AI 业务处理产生；
- 是否只是 ERP 审批通知投影；
- 完成动作落在哪个系统。

### 任务 4.2：排除审批投影

所有 ERP 审批通知投影从 AI 待办集合排除。通知可以保留在消息中心，但不能出现在 AI 待办列表中。

### 任务 4.3：补齐稳定字段

避免前端通过以下方式判断待办类型：

- 中文标题包含“审批”；
- 摘要包含“主管”；
- session title；
- 卡片 UI 类型猜测。

必须返回 `source`、`todoType`、`actionType` 等稳定字段。

### 任务 4.4：接入 AI 待办区

AI 待办区只渲染：

```text
source == agent/ai
且 todoType 不属于 approval
```

最终过滤应以服务端为主，前端校验为防御性保护。

### 任务 4.5：独立刷新和错误状态

ERP审批与AI待办分别刷新。一个区块失败不能清空另一个区块。

### 阶段 4 完成标准

- AI待办列表中不存在 ERP 审批 task 镜像。
- 每条AI待办都有独立 `todoId`。
- AI待办完成不修改ERP审批状态。
- AI待办数量只统计AI业务事项。

---

## 阶段 5：订单中心接入

### 任务 5.1：复用采购订单中心能力

复用采购人员页面中成熟的订单查询、分组、详情能力，但通过采购主管角色权限读取数据。

### 任务 5.2：拆除待办混算

现有页面中类似：

```text
3个待处理 · 4个跟单中
```

应作为订单中心摘要，不得作为 AI 待办区摘要。

### 任务 5.3：权限验证

由后端/ERP决定采购主管可见订单范围。前端不通过切换 `roleKey` 放大查询范围。

### 任务 5.4：审批入口关联

订单存在对应可处理 ERP task 时，允许跳转到 ERP审批工具详情；不存在 task 时只显示业务节点，不显示审批按钮。

### 阶段 5 完成标准

- 订单中心可独立加载、查询和查看详情。
- 订单状态数不计入AI待办。
- 订单状态不用于生成审批task。

---

## 阶段 6：新对话和历史记录对齐

### 任务 6.1：采购主管上下文

新建会话和常驻会话均使用 `purchase_manager` 上下文。

### 任务 6.2：历史记录过滤

后端优先按角色返回会话；前端仅展示采购主管会话。禁止使用标题文本作为唯一过滤依据。

### 任务 6.3：聊天与业务区状态隔离

打开历史对话、删除历史对话、新建对话，不得清空 ERP审批或 AI待办状态；切回待办事项时可按刷新策略重新拉取。

### 任务 6.4：统一聊天体验

与其他 AI 页面统一：

- 空白欢迎态；
- 快捷问题；
- 消息气泡；
- 卡片渲染；
- 输入框；
- 发送防重复；
- 失败重试；
- 自动滚动。

### 阶段 6 完成标准

- 历史记录位置和样式与其他 AI 页面一致。
- 采购主管和采购人员会话不串用。
- 新对话标题和角色正确。

---

## 阶段 7：management-system 一致性调整

UniApp 改造时必须同步核对 management-system，避免只让移动端正确。

### 任务 7.1：统一 ERP 审批 task 集合

Web 与 UniApp 使用相同 Agent Backend 适配逻辑，或至少使用相同 ERP Workflow 查询和筛选模块。

### 任务 7.2：统一术语

Web 可继续显示“审批工具”，但应明确为“ERP审批工具”；“当前待办任务”只代表 AI 待办。

### 任务 7.3：统一错误含义

Web 和 UniApp 都必须区分：

- 加载中；
- 真正无审批；
- ERP不可用；
- 无权限；
- 业务节点与task不一致。

### 阶段 7 完成标准

- 同一用户、同一时刻、相同筛选条件下，Web与UniApp taskId集合一致。
- 两端AI待办来源口径一致。

---

## 阶段 8：测试、灰度和发布

### 任务 8.1：单元测试

后端至少覆盖：

- ERP task字段标准化；
- 采购主管节点识别；
- taskId去重；
- 多businessType合并；
- 错误码映射；
- role-queue排除审批投影；
- 权限不足；
- 版本冲突；
- 重复提交幂等。

前端至少覆盖：

- 模式切换；
- 标题；
- ERP审批三种状态；
- AI待办三种状态；
- 两区错误隔离；
- 详情打开；
- 驳回必填；
- 防重复提交；
- 提交成功刷新；
- 历史记录角色隔离。

### 任务 8.2：集成测试

使用真实或稳定测试环境验证：

1. ERP创建采购主管审批task。
2. Web出现task。
3. UniApp出现同一taskId。
4. UniApp打开详情。
5. UniApp提交通过。
6. ERP记录审批结果。
7. Web和UniApp刷新后task消失。
8. 后续AI待办按业务事件生成或激活。

### 任务 8.3：UI回归

至少对比：

- 采购人员AI页面；
- 采购主管AI页面；
- 设计主管AI页面；
- 其他已统一的角色AI页面。

检查侧边栏、导航、空状态、消息区、输入区和安全区是否一致。

### 任务 8.4：灰度

建议通过角色或账号灰度：

1. 测试采购主管账号；
2. 单个真实采购主管；
3. 全部采购主管；
4. 清理旧重定向兼容逻辑。

### 任务 8.5：监控

至少记录：

- ERP审批列表请求成功率；
- ERP原始task数；
- Agent标准化后task数；
- 前端展示task数；
- 审批详情失败率；
- 审批提交成功率；
- `TASK_NOT_FOUND`数量；
- `VERSION_CONFLICT`数量；
- Web/UniApp task集合差异告警；
- AI待办中错误混入审批类型的数量。

---

## 14. 文件级改造清单

| 文件/目录 | 改造内容 | 是否必须 |
|---|---|---|
| `uniappApp/pages.json` | 标题改为采购主管AI页面 | 是 |
| `uniappApp/pages/index/index.vue` | 采购主管入口直达独立页面 | 是 |
| `uniappApp/pages/purchase/managerAiConversation/index.vue` | 删除重定向、统一框架、三模式、分区状态 | 是 |
| `uniappApp/api/purchase/managerAiConversation.js` | ERP审批、AI待办、订单、会话API分域 | 是 |
| `uniappApp/pages/purchase/aiConversation/index.vue` | 移除主管运行时承载或保留兼容跳转 | 是 |
| `uniappApp/components/ai/*` | 公共AI页面框架组件 | 建议 |
| `agent/backend/app/workflow/approval/client.py` | ERP Workflow task读取和标准化 | 是 |
| `agent/backend/app/agent/skills/purchase_approval.py` | 采购主管审批查询与动作 | 是 |
| `agent/backend/app/modules/procurement/handlers/approval_*` | profile、详情、提交、状态隔离 | 是 |
| `agent/backend/app/modules/approval/adapters/role_queue_provider.py` | 排除审批投影、明确AI待办来源 | 是 |
| `agent/frontend/.../ProcurementApprovalConversation.tsx` | Web术语和一致性核对 | 视现状 |
| 对应测试目录 | 单测、集成、E2E | 是 |

---

## 15. 接口调用时序

### 15.1 打开待办事项

```text
用户进入采购主管AI页面
  ├─ GET ERP审批列表
  │    └─ Agent Backend → ERP Workflow my-todos
  └─ GET AI待办列表
       └─ Agent任务存储/role-queue（排除ERP审批投影）
```

两个请求并行，状态独立。

### 15.2 审批通过

```text
用户点击ERP审批卡片
→ GET审批详情(taskId)
→ 用户填写意见并点击通过
→ POST approve(taskId, comment, version, idempotencyKey)
→ ERP校验并提交
→ 返回成功
→ 重新GET ERP审批列表
→ 关闭详情并提示成功
```

### 15.3 AI 待办完成

```text
用户打开AI待办
→ 执行该todoType定义的AI业务动作
→ AI业务服务校验结果
→ AI待办更新为completed
→ 重新GET AI待办列表
```

该时序不调用 ERP 审批完成接口，除非用户执行的是独立的“ERP审批工具”动作。

---

## 16. 缓存与刷新策略

### 16.1 ERP审批

- 页面首次进入立即读取。
- 手动下拉或点击刷新时读取。
- 审批提交成功后强制读取。
- App从后台恢复且超过建议阈值时读取。
- 不使用本地持久化审批列表作为当前结果。

建议恢复阈值：60秒，可按实际性能调整。

### 16.2 AI待办

- 页面首次进入读取。
- 完成、转交或取消后读取。
- 收到Agent任务事件后读取或局部更新。
- 可以短时缓存，但服务端仍是AI待办权威。

### 16.3 订单中心

- 首次切换到订单中心时读取。
- 筛选改变时读取或本地筛选，按现有接口能力决定。
- 从订单详情返回时根据是否执行业务动作决定刷新。

### 16.4 历史记录

- 打开侧边栏时读取。
- 新对话创建成功后刷新。
- 删除历史会话后局部移除，并在失败时恢复。

---

## 17. 异常和并发处理

### 17.1 task已被其他人处理

ERP返回 task不存在或状态已变化时：

1. 提示“该审批任务状态已变化，正在刷新”。
2. 关闭或禁用当前详情操作。
3. 重新读取列表。
4. 不显示通用“系统异常”。

### 17.2 重复点击

- 提交开始后按钮进入loading。
- 通过和驳回同时禁用。
- 每次业务提交生成唯一 `idempotencyKey`。
- 网络超时后再次提交使用明确策略：若不能确认上次结果，先刷新task状态。

### 17.3 token失效

- ERP审批、AI待办、订单中心统一进入登录失效流程。
- 不把401转为空列表。
- 重新登录后重新读取，不使用旧审批缓存。

### 17.4 部分成功

如果ERP审批成功，但列表刷新失败：

- 提示“审批已提交，列表刷新失败，请手动刷新”。
- 不提示审批失败。
- 当前卡片可以暂时标记“结果待刷新”，但不能伪造最终流程状态。

### 17.5 数据不一致

如果订单状态显示采购主管审批，但当前用户没有task：

- 订单中心显示业务节点。
- ERP审批区不补任务。
- 后端记录一致性告警。
- 有条件时提供联系管理员或查看流程信息入口。

---

## 18. 测试用例清单

### 18.1 页面框架

| 编号 | 场景 | 预期 |
|---|---|---|
| PM-AI-UI-001 | 从首页进入采购主管入口 | 打开独立采购主管页面 |
| PM-AI-UI-002 | 检查标题 | 原生和页面标题均为采购主管AI页面 |
| PM-AI-UI-003 | 打开侧边栏 | 依次显示待办事项、订单中心、新对话、历史记录 |
| PM-AI-UI-004 | 检查主导航 | 只显示待办事项、订单中心、新对话 |
| PM-AI-UI-005 | 切换三个模式 | 内容正确、选中态正确 |
| PM-AI-UI-006 | 打开历史会话 | 页面角色和标题保持采购主管 |

### 18.2 ERP审批

| 编号 | 场景 | 预期 |
|---|---|---|
| PM-AI-ERP-001 | ERP有2条当前用户task | 显示2条且taskId一致 |
| PM-AI-ERP-002 | ERP无task | 显示真实空状态 |
| PM-AI-ERP-003 | ERP接口500 | 显示错误，不显示暂无审批 |
| PM-AI-ERP-004 | token无权限 | 显示无权限，不展示操作按钮 |
| PM-AI-ERP-005 | 打开详情 | 以taskId读取ERP详情 |
| PM-AI-ERP-006 | 点击通过 | ERP成功后列表刷新 |
| PM-AI-ERP-007 | 驳回不填意见 | 前端阻止提交 |
| PM-AI-ERP-008 | task已被处理 | 提示状态变化并刷新 |
| PM-AI-ERP-009 | 连续点击提交 | ERP只产生一次有效结果 |
| PM-AI-ERP-010 | 订单处于审批节点但无task | 不补审批，显示一致性提示或告警 |

### 18.3 AI待办

| 编号 | 场景 | 预期 |
|---|---|---|
| PM-AI-TODO-001 | AI生成业务待办 | 出现在AI待办区 |
| PM-AI-TODO-002 | ERP产生审批task | 只出现在ERP审批区 |
| PM-AI-TODO-003 | AI待办完成 | 不改变ERP审批task |
| PM-AI-TODO-004 | AI待办被ERP审批阻塞 | 显示blocked，不允许手工审批 |
| PM-AI-TODO-005 | AI待办加载失败 | ERP审批区仍正常 |
| PM-AI-TODO-006 | role-queue存在审批通知 | 不进入AI待办集合 |

### 18.4 订单中心

| 编号 | 场景 | 预期 |
|---|---|---|
| PM-AI-ORDER-001 | 进入订单中心 | 加载采购主管可见订单 |
| PM-AI-ORDER-002 | 显示3待处理4跟单 | 只作为订单摘要 |
| PM-AI-ORDER-003 | 订单有对应task | 可打开ERP审批 |
| PM-AI-ORDER-004 | 订单无对应task | 不显示审批按钮 |
| PM-AI-ORDER-005 | 修改筛选 | 结果和数量同步更新 |

### 18.5 跨端一致性

| 编号 | 场景 | 预期 |
|---|---|---|
| PM-AI-X-001 | 同一用户同时打开ERP/Web/UniApp | taskId集合一致 |
| PM-AI-X-002 | UniApp审批通过一条 | ERP变更，Web刷新后同步 |
| PM-AI-X-003 | Web审批通过一条 | UniApp刷新后同步 |
| PM-AI-X-004 | 两端同时提交同一task | ERP只接受一个，另一端刷新 |

---

## 19. 验收清单

### 19.1 页面验收

- [ ] 页面正式名称为“采购主管AI页面”。
- [ ] 采购主管拥有独立route。
- [ ] 不再跳转到采购人员页面。
- [ ] 侧边栏显示待办事项、订单中心、新对话、历史记录。
- [ ] 页面主导航显示待办事项、订单中心、新对话。
- [ ] 历史记录只在侧边栏。
- [ ] 页面框架与其他角色AI页面一致。

### 19.2 业务边界验收

- [ ] ERP审批只来自ERP Workflow。
- [ ] AI待办只来自AI业务处理。
- [ ] 订单中心状态不计入AI待办。
- [ ] ERP审批不计入AI待办。
- [ ] AI提醒不默认计入AI待办。
- [ ] 三类数据不互相补算。

### 19.3 审批验收

- [ ] 同一用户Web和UniApp的taskId集合一致。
- [ ] 审批详情以ERP taskId读取。
- [ ] 通过和驳回调用ERP正式接口。
- [ ] ERP失败时AI不自行修改状态。
- [ ] 提交成功后重新读取ERP列表。
- [ ] 空数据、查询失败和无权限状态明确区分。

### 19.4 权限验收

- [ ] 前端roleKey不能扩大ERP权限。
- [ ] 采购人员不能操作采购主管审批。
- [ ] 采购主管和采购人员历史会话隔离。
- [ ] 每次审批提交由ERP重新校验权限。

### 19.5 稳定性验收

- [ ] 防重复点击有效。
- [ ] 幂等键有效。
- [ ] 并发冲突提示清晰。
- [ ] 一个业务区块失败不影响其他区块。
- [ ] token失效不会被显示成空数据。

---

## 20. 明确不做的内容

本次不做：

- 重写ERP Workflow引擎；
- 在AI数据库复制完整审批流；
- 允许AI绕过ERP权限直接审批；
- 根据订单状态生成虚拟审批task；
- 将所有采购订单状态改造成AI待办；
- 一次性重构全部角色AI业务页面；
- 将采购主管和采购人员重新合并成同一个route；
- 用中文标题匹配作为长期业务类型判断；
- 用页面本地缓存作为审批权威状态；
- 将AI建议自动作为审批意见提交。

---

## 21. 发布与回滚方案

### 21.1 发布前

1. 完成两张样本订单的全链路核验。
2. 完成接口契约评审。
3. 完成Web与UniApp跨端测试。
4. 确认首页入口和pages配置。
5. 确认旧采购主管URL的兼容策略。

### 21.2 兼容策略

旧地址：

```text
/pages/purchase/aiConversation/index?roleKey=purchase_manager
```

如外部仍可能打开该地址，可在采购人员页面检测到 `purchase_manager` 后仅执行一次兼容跳转：

```text
旧采购人员route + purchase_manager
→ 新采购主管独立route
```

这与当前方向相反：兼容入口应跳向正确的独立页面，而不是独立页面跳向采购人员页面。

兼容逻辑应带埋点，并在确认无旧入口访问后删除。

### 21.3 回滚原则

前端页面可以通过版本回滚，但不得回滚到“前端补算审批”或“AI待办代替ERP审批”的逻辑。

如果新页面出现问题，允许暂时关闭AI待办或订单中心区块，但ERP审批仍应保持只读或明确不可用状态，不能展示伪造的空数据。

---

## 22. 推荐开发拆单

### 后端任务

1. `BE-01`：核验采购主管ERP workflow task读取链路。
2. `BE-02`：统一ERP审批列表字段和错误码。
3. `BE-03`：统一审批详情、通过、驳回和幂等校验。
4. `BE-04`：清理role-queue中的ERP审批投影。
5. `BE-05`：补齐AI待办来源和类型字段。
6. `BE-06`：增加Web/UniApp task集合监控信息。

### UniApp任务

1. `APP-01`：恢复采购主管独立route并修正标题。
2. `APP-02`：统一AI页面壳和侧边栏。
3. `APP-03`：实现待办事项、订单中心、新对话三模式。
4. `APP-04`：实现ERP审批工具区。
5. `APP-05`：实现AI待办区。
6. `APP-06`：迁移采购主管订单中心。
7. `APP-07`：统一新对话和历史记录。
8. `APP-08`：补齐错误、空态、并发和登录失效处理。

### Web任务

1. `WEB-01`：确认使用同一ERP审批数据契约。
2. `WEB-02`：将ERP审批与AI待办文案和计数分开。
3. `WEB-03`：补齐跨端一致性验证。

### 测试任务

1. `QA-01`：页面框架和入口回归。
2. `QA-02`：ERP审批主流程和异常流程。
3. `QA-03`：AI待办边界验证。
4. `QA-04`：订单中心计数边界验证。
5. `QA-05`：Web/UniApp/ERP跨端一致性。
6. `QA-06`：权限、并发、幂等和token失效。

---

## 23. 建议实施顺序与依赖

```text
阶段0 数据核验
   ↓
后端ERP审批契约（BE-01~03）
   ├──────────────┐
   ↓              ↓
独立页面入口      AI待办清理（BE-04~05）
   ↓              ↓
统一页面框架      AI待办区
   ↓              ↓
ERP审批工具区 ────┘
   ↓
订单中心
   ↓
新对话与历史记录
   ↓
Web一致性调整
   ↓
跨端测试、灰度、发布
```

ERP审批契约与独立页面入口可以并行开发。AI待办区必须等待服务端来源分类明确后再完成最终接入，避免前端临时按标题过滤形成新债务。

---

## 24. 最终验收示例

ERP 中当前采购主管账号拥有：

```text
task-1001 → PR20260716145614
task-1002 → PR20260715161404
```

采购主管AI页面应显示：

```text
待办事项

ERP审批工具
2项待审批
├─ PR20260716145614
└─ PR20260715161404

AI待办
3项待处理
├─ 确认供应商报价异常
├─ 补充交期风险处理意见
└─ 确认闲置料使用建议
```

订单中心可以另外显示：

```text
待处理 3
跟单中 4
异常 2
```

页面不得显示：

```text
共9条待办
```

因为 ERP审批2项、AI待办3项、订单状态4项属于不同数据域。

在UniApp通过 `task-1001` 后：

1. ERP正式记录审批结果。
2. UniApp重新读取后显示1项ERP审批。
3. management-system刷新后显示同一1项ERP审批。
4. AI待办仍为3项，除非ERP审批结果触发了明确的AI业务状态变化。
5. 订单中心根据ERP业务状态独立刷新。

---

## 25. 最终原则

> 采购主管使用独立的“采购主管AI页面”，页面框架与其他AI页面统一；侧边栏固定包含待办事项、订单中心、新对话和历史记录，主页面固定包含待办事项、订单中心和新对话。

> ERP审批是AI页面可调用的ERP能力，不属于AI待办；AI待办只表示AI处理业务过程中生成的事项；订单中心只表示ERP业务订单和执行状态。三者可以通过业务标识关联，但不得互相补算、替代或混合计数。
