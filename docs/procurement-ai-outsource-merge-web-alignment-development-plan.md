# UniApp 采购 AI 与委外能力合并开发方案

日期：2026-07-24  
状态：开发完成（自动化、H5 与真实只读链路已验证；部署升级、真机及审批写链路待验收）  
目标项目：`uniappApp`  
对齐基准：`management-system/ruoyi-fastapi-backend/agent`  
方案结论：**采购人员 AI、采购主管 AI 保留两套独立页面；取消独立委外 AI，委外执行能力并入采购人员 AI，委外审批并入采购主管 AI。**

---

## 1. 文档用途

本文是本次改造的主执行方案，用于开发拆单、联调、测试、验收和发布。

本方案以当前已经确认的产品决策为准：

1. 采购人员和采购主管保留两个入口、两个路由、两个页面。
2. 两个页面允许后续独立演进，不合并成一个大页面。
3. 消息、会话、请求封装等稳定基础能力可以复用，但不强制本期先完成大规模公共组件重构。
4. UniApp 不再保留独立的“委外 AI 对话”产品入口。
5. 委外采购人员仍使用 `purchase_user` 身份，通过 ERP 返回的 `procurementScopes` 判断是否为委外范围采购人员。
6. 采购主管使用 `purchase_manager` 身份，审批使用 `approvalProfile=purchase_manager` 的正式 ERP 审批接口。
7. 不再创建或使用新的 `outsource_manager` / `outmanager` 会话。

已有文档：

```text
docs/purchase-manager-ai-page-unification-development-plan.md
docs/purchase-manager-ai-page-unification-verification.md
```

继续作为采购主管页面与 ERP 审批边界的详细参考；如与本文的“委外合并、入口迁移、两套页面”要求冲突，以本文为准。

---

## 2. 本次范围

### 2.1 必须完成

- 首页移除“委外 AI 对话”入口。
- 角色路由不再把 `outsource_manager` 导向旧页面。
- 采购人员 AI 读取 ERP Context。
- 委外范围采购人员在采购人员 AI 中获得委外查询、跟进、异常、流程追踪和下单审批发起能力。
- 采购主管 AI 展示并处理其有权审批的委外订单审批。
- 采购人员和采购主管会话严格隔离。
- 旧委外深链提供兼容跳转，完成灰度后再删除旧页面和旧 API。
- 补齐自动化契约测试、真实账号联调和回归清单。

### 2.2 本次不做

- 不把采购人员和采购主管改成同一个页面或同一个路由。
- 不重写 ERP Workflow。
- 不在 UniApp 创建第二套委外审批状态。
- 不把所有委外业务菜单都塞进 AI 页面。
- 不因为前端传入 `roleKey` 就扩大当前用户权限。
- 不一次性抽取所有角色 AI 页面公共组件。
- 不删除委外工作台、委外项目、委外工单等正常业务页面。
- 不删除后端仍被 Web 或其他业务使用的委外查询、跟进和审批能力。

---

## 3. Web 端对齐基准

### 3.1 角色定义

| 项目 | 采购人员 | 采购主管 |
|---|---|---|
| 角色键 | `purchase_user` | `purchase_manager` |
| 采购工作台 | 有 | 有 |
| AI 对话 | 有 | 有 |
| 数据范围 | 本人负责或 ERP 授权范围 | 部门/全局授权范围 |
| 询价、跟进、异常协商 | 有 | 有 |
| 提交报价结果 | 有 | 不默认开放 |
| 供应商中标接受 | 有 | 不默认开放 |
| 审批中心 | 无 | 有 |
| 采购员分配、异常升级 | 无 | 有 |
| 对账发起等主管能力 | 无 | 有 |

Web 端的主管不是“采购人员权限的无条件超集”。UniApp 不得通过复制采购人员全部按钮再增加审批按钮的方式实现主管页。

### 3.2 委外范围采购人员

Web 判定规则：

```text
roleResidentKey == purchase_user
且 procurementScopes 仅包含 outsource
```

满足条件时：

- 身份仍然是 `purchase_user`。
- 对话、会话历史和写入操作仍以 `purchase_user` 执行。
- 页面可展示委外专属查询、项目流程、跟进和异常能力。
- 不创建 `outsource_manager` 会话。

### 3.3 采购主管与委外

采购主管：

- 使用 `purchase_manager` 常驻会话和历史会话。
- 从主管订单范围查看委外订单。
- 委外审批统一进入采购主管 ERP 审批工具。
- 审批列表、详情、通过和驳回以 ERP 返回的 `taskId`、权限和版本为准。
- 不继承采购人员专属的报价结果提交、供应商中标接受等动作。

---

## 4. 当前 UniApp 现状

### 4.1 当前页面

```text
pages/purchase/aiConversation/index.vue
pages/purchase/managerAiConversation/index.vue
pages/purchase/outsourceAiConversation/index.vue
```

当前采购主管已经有独立页面，且正式 ERP 审批接口已经接入：

```text
GET  /api/erp-approvals/me?profile=purchase_manager
GET  /api/erp-approvals/tasks/{taskId}?profile=purchase_manager
POST /api/erp-approvals/tasks/{taskId}/{action}?profile=purchase_manager
```

### 4.2 当前遗留委外能力

旧委外 AI 页面仍包含：

- `outsource_manager` 通知和常驻会话。
- 委外流程追踪。
- 委外 AI 查询和历史会话。
- 委外下单审批待办读取。
- 委外下单审批发起，包括审批人选择。
- 委外排产交互动作。
- 委外异常、发料、询价和项目动作跳转。

这些能力不能随着入口删除而一起丢失，必须先分类迁移。

### 4.3 当前主要问题

1. 首页仍显示“委外 AI 对话”。
2. `pages.json` 仍注册旧委外页面。
3. 首页角色映射仍将 `outsource_manager` 导向旧页面。
4. `config/aiRoleProfiles.js` 仍以 `outsource_manager` 作为默认兜底角色，存在误建委外主管会话的风险。
5. 采购人员 AI 尚未以 ERP Context 作为委外范围判断依据。
6. 旧委外审批读取走会话路径，和采购主管当前正式 ERP 审批接口不一致。
7. 旧委外自动化测试绑定旧页面，删除页面前必须迁移测试断言。

---

## 5. 目标页面和职责

### 5.1 采购人员 AI 页面

路由：

```text
/pages/purchase/aiConversation/index
```

基础职责：

- 采购待办。
- 订单中心。
- 新对话和历史会话。
- 询价、报价跟进、交期跟进和采购异常。
- 采购人员有权执行的业务动作。

委外范围扩展：

- 页面显示身份文案“委外采购人员”，但角色键仍为 `purchase_user`。
- 新对话快捷问题增加委外项目、委外工单、加工商、交付风险。
- 订单中心提供委外流程追踪或委外筛选。
- AI 消息支持委外查询结果、异常、发料、询价和项目跳转。
- 支持发起委外下单审批。
- 不显示采购主管审批通过/驳回入口。

### 5.2 采购主管 AI 页面

路由：

```text
/pages/purchase/managerAiConversation/index
```

职责：

- 主管采购待办。
- 主管订单中心和授权范围数据。
- 采购主管 AI 新对话和独立历史会话。
- ERP 审批工具，包括委外订单审批。
- 采购员分配、异常升级和主管专属管理能力。
- 后续可独立增加统计、批量处理、对账等功能。

限制：

- 不承载委外采购人员的专属页面形态。
- 不用前端判断替代 ERP 审批权限。
- 不显示 Web 明确保留给采购人员的写入动作。

### 5.3 页面关系

```text
采购人员 AI 页面
├─ 普通采购人员模式
└─ 委外范围采购人员模式

采购主管 AI 页面
├─ 主管采购工作台
├─ 主管订单中心
└─ ERP 审批工具（包含有权处理的委外订单）
```

---

## 6. 旧委外能力迁移表

| 旧委外能力 | 目标位置 | 处理方式 |
|---|---|---|
| 委外项目/工单/加工商查询 | 采购人员 AI | 使用 `purchase_user` 会话和委外 scope |
| 委外流程追踪 | 采购人员 AI 订单中心 | 迁移现有查询和分组展示 |
| 委外异常待办 | 采购人员 AI 待办 | 按 `allowedSkills` 和后端数据展示 |
| 委外跟进 | 采购人员 AI | 迁移查询与交互 |
| 委外发料任务入口 | 采购人员 AI | 保留业务页面跳转，不复制业务页面 |
| 委外询价入口 | 采购人员 AI | 保留业务页面跳转 |
| 委外下单审批发起 | 采购人员 AI | 保留审批人选择和正式发起链路 |
| 委外订单审批待办 | 采购主管 AI | 使用 `profile=purchase_manager` ERP 审批工具 |
| 委外审批通过/驳回 | 采购主管 AI | 使用正式 ERP `taskId` 接口 |
| 委外排产交互 | 采购人员 AI | 仅在后端允许该 `purchase_user` 动作时展示 |
| 旧委外主管历史会话 | 只读迁移/归档 | 不直接改写成采购人员会话 |
| `outsource_manager` 通知 | 按主题迁移 | 执行类到采购人员，审批类到采购主管 |

关键规则：

1. “发起审批”和“审批处理”是两个不同权限。
2. 采购人员可以发起自己有权发起的委外下单审批。
3. 采购主管只能处理 ERP 分配给当前账号的审批 task。
4. 旧 `outsource_manager` 历史会话不能批量改角色后继续写入，避免审计身份失真。

---

## 7. 数据和权限契约

### 7.1 ERP Context

采购人员页面进入时调用：

```http
GET /api/auth/erp-context
```

前端至少读取：

```js
{
  roleResidents: [],
  availableRoleResidents: [],
  procurementScopes: [],
  isScopedMaterialBuyer: false,
  capabilities: {},
  allowedSkills: []
}
```

实际字段以接口真实响应为准，前端必须兼容缺省值，但不能在字段缺失时自行认定用户有委外权限。

建议新增适配函数：

```text
api/purchase/procurementRoleContext.js
```

输出统一模型：

```js
{
  roleKey: 'purchase_user',
  isPurchaseUser: true,
  isPurchaseManager: false,
  isOutsourceOnlyBuyer: true,
  procurementScopes: ['outsource'],
  capabilities: {},
  allowedSkills: []
}
```

### 7.2 委外范围判定

```js
isOutsourceOnlyBuyer =
  roleKey === 'purchase_user' &&
  procurementScopes.length === 1 &&
  procurementScopes[0] === 'outsource'
```

注意：

- `isScopedMaterialBuyer=true` 只能说明存在分类范围，不能单独证明是委外范围。
- 页面 query 参数不能覆盖 ERP Context。
- 本地缓存只能用于短时展示，不能作为写操作权限来源。

### 7.3 操作按钮判定

前端展示条件：

```text
角色正确
AND scope 正确
AND allowedSkills/capability 允许
AND 后端返回可执行 action
```

后端写入时仍必须再次校验 ERP token 和业务权限。

### 7.4 会话角色

采购人员创建会话：

```json
{
  "roleContextKey": "purchase_user",
  "roleContextLabel": "采购人员",
  "activeRoleKey": "purchase_user"
}
```

采购主管创建会话：

```json
{
  "roleContextKey": "purchase_manager",
  "roleContextLabel": "采购主管",
  "activeRoleKey": "purchase_manager"
}
```

禁止发送：

```json
{
  "roleContextKey": "outsource_manager"
}
```

### 7.5 审批权威

采购主管审批继续使用：

```http
GET  /api/erp-approvals/me?profile=purchase_manager
GET  /api/erp-approvals/tasks/{taskId}?profile=purchase_manager
POST /api/erp-approvals/tasks/{taskId}/approve?profile=purchase_manager
POST /api/erp-approvals/tasks/{taskId}/reject?profile=purchase_manager
```

不得迁移旧委外页面的以下会话审批接口到采购人员页面：

```text
/api/sessions/{sessionId}/procurement/approval/bootstrap
/api/sessions/{sessionId}/procurement/approval/detail
/api/sessions/{sessionId}/procurement/approval/action
```

委外下单审批“发起”仍使用正式业务动作接口，不得误走审批通过/驳回接口。

---

## 8. 分阶段执行方案

### 阶段 0：建立基线和测试样本

目标：改造前锁定现有行为，防止迁移时遗漏。

### APP-00-01：准备测试账号

至少准备：

1. 普通采购人员账号。
2. `procurementScopes=['outsource']` 的采购人员账号。
3. 同时具有多采购范围的采购人员账号。
4. 有委外审批 task 的采购主管账号。
5. 无委外审批权限的采购主管或对照账号。

### APP-00-02：准备测试数据

至少准备：

- 一个可查询的委外项目。
- 一个存在流程追踪记录的委外工单。
- 一个可发起下单审批的委外定标结果。
- 一个待采购主管审批的委外订单。
- 一个已被他人处理的过期审批 task。

### APP-00-03：保存基线

记录：

- 三个现有页面的截图。
- 旧委外页面可执行动作。
- 请求接口、请求角色、关键响应字段。
- 当前自动化测试结果。

执行：

```bash
cd uniappApp
npm test
```

完成标准：

- 测试账号和样本业务单号写入测试记录，不写入源码。
- 当前失败用例有明确记录。
- 旧委外能力迁移表逐项有可验证样本。

回滚点：无代码变更。

---

### 阶段 1：接入采购角色上下文

目标：采购人员页面能可靠识别普通采购和委外范围采购，所有后续功能都基于该结果。

### APP-01-01：新增角色上下文适配层

建议新增：

```text
api/purchase/procurementRoleContext.js
```

职责：

- 请求 `/api/auth/erp-context`。
- 归一化 `procurementScopes`。
- 计算 `isOutsourceOnlyBuyer`。
- 归一化 `capabilities`、`allowedSkills`。
- 统一处理 401、403、网络错误和缺失字段。

### APP-01-02：采购人员页面接入上下文

修改：

```text
pages/purchase/aiConversation/index.vue
```

要求：

- 首次进入先确认登录，再读取 ERP Context。
- 请求失败时显示明确错误，不自动开放委外能力。
- 页面标题可根据 scope 显示“采购人员 AI 对话”或“委外采购人员 AI 对话”。
- 通知角色始终传 `purchase_user`。
- 会话角色始终传 `purchase_user`。

### APP-01-03：增加上下文契约测试

建议新增：

```text
tests/procurement-ai-outsource-merge.test.mjs
```

至少覆盖：

- 仅 `outsource` 时为委外采购人员。
- 多 scope 时不进入委外专属模式。
- query 传 `outsource_manager` 不能改变角色。
- ERP Context 失败时不显示委外写操作。

完成标准：

- 委外采购人员进入采购人员页面。
- 网络响应中不再创建 `outsource_manager` 会话。
- 普通采购人员现有功能无回归。

回滚点：角色上下文适配层和页面接入可单独回滚，不影响现有主管页面。

---

### 阶段 2：迁移委外只读能力

目标：先迁移低风险查询展示，再迁移写操作。

### APP-02-01：迁移委外流程追踪 API

从：

```text
api/purchase/outsourceAiConversation.js
```

迁移到以下二选一位置：

```text
api/purchase/aiWorkbench.js
```

或：

```text
api/purchase/outsourceScope.js
```

推荐使用独立 `outsourceScope.js`，避免继续放大已经较大的 `aiWorkbench.js`。

保留能力：

```http
GET /entrust/monitor/flow-traces
```

### APP-02-02：迁移订单中心展示

修改：

```text
pages/purchase/aiConversation/index.vue
```

委外范围采购人员在订单中心显示：

- 项目号、模号和项目名称搜索。
- 流程数、模具数、待处理/阻塞数和最新状态。
- 工单、询价单、流程阶段、下一步和阻塞原因。
- 流程事件记录。

普通采购人员保持现有订单中心，不加载委外流程接口。

### APP-02-03：迁移快捷问题和结构化展示

委外范围模式增加：

- 查看全部委外项目。
- 查看委外异常。
- 查询指定工单/批次。
- 查询加工商匹配或交付风险。

消息中的委外 widget 继续使用统一消息契约，不以页面名称判断组件。

完成标准：

- 委外采购人员可在采购人员页面完成旧页面的只读查询。
- 普通采购人员不会多发委外接口请求。
- 查询失败、空数据和无权限状态可区分。

回滚点：只读区块可通过功能开关或条件渲染关闭，旧委外页面仍保留。

---

### 阶段 3：迁移委外待办和业务跳转

目标：将旧委外待办按责任归入采购人员，避免继续读取 `outsource_manager` 队列。

### APP-03-01：确定后端待办归属

后端需确认以下 topic 对 `purchase_user` 委外 scope 可见：

```text
outsource_confirmation
outsource_material_supply_task
outsource_exception
outsource_followup
outsource_project_decision_needed
```

审批类：

```text
approval_todo
outsource_order_approval_pending
```

不得作为采购人员的可审批待办，采购主管从 ERP 审批工具读取。

### APP-03-02：迁移待办列表和动作路由

采购人员页面支持：

- 委外确认进入询价业务页。
- 委外发料进入发料业务页。
- 委外异常进入异常业务页。
- 委外项目进入项目业务页。

跳转统一走：

```text
services/aiActionRouter.js
services/aiNotificationRouter.js
```

如缺少 action 映射，在路由服务增加稳定 action type；禁止按中文标题判断。

### APP-03-03：通知角色调整

- 委外采购执行通知投递给 `purchase_user`。
- 委外审批通知投递给 `purchase_manager`。
- 前端不再请求 `roleResident=outsource_manager` 的通知。

完成标准：

- 委外采购人员能看到并打开有权限的委外执行待办。
- 采购人员页面不出现“通过/驳回”按钮。
- 采购主管审批数量不混入采购人员 AI 待办数量。

回滚点：通知路由调整应支持灰度期双投递，但前端只能展示一份并按稳定业务 ID 去重。

---

### 阶段 4：迁移委外下单审批发起和交互动作

目标：把旧委外页面的写操作迁给正确的采购人员身份。

### APP-04-01：迁移下单审批发起

从旧页面迁移：

- 识别 `outsource.award.confirm` interaction。
- 读取 `outsource_order_approval` 流程发起配置。
- 显示候选审批人。
- 提交 `nodeCode`、`userIds`、`roleIds` 和业务参数。
- 审批发起成功后刷新关联业务状态。

目标文件建议：

```text
pages/purchase/aiConversation/index.vue
api/purchase/outsourceScope.js
```

可以抽取专用组件：

```text
components/purchase/OutsourceAwardLaunchPanel.vue
```

该组件只负责审批发起，不负责审批通过/驳回。

### APP-04-02：迁移排产交互

旧动作：

```text
scheduling.outsource.select
scheduling.outsource.confirm
```

迁移前必须确认 Web 后端允许 scoped `purchase_user` 执行。只有后端返回该 action 且 `allowedSkills` 允许时才显示。

### APP-04-03：写操作安全校验

每个写操作验证：

- 当前会话角色是 `purchase_user`。
- 当前 ERP Context 是委外范围采购人员。
- action 来自后端响应。
- 后端进行 token 和业务权限二次鉴权。
- 防重复点击。
- 请求失败不在本地伪造成功状态。

### APP-04-04：迁移旧测试

将：

```text
tests/outsource-award-approval-mobile.test.mjs
```

改为断言采购人员页面和新委外 scope API，不再断言旧委外页面。

完成标准：

- 委外采购人员能从采购人员 AI 发起委外下单审批。
- 发起后采购主管的 ERP 审批工具出现正式 task。
- 下单审批发起不会误走排产交互接口。
- 普通采购人员和采购主管不会错误显示该发起操作。

回滚点：写操作通过独立 feature flag 灰度；关闭时保留只读查询，不开放本地替代操作。

---

### 阶段 5：采购主管页面接收委外审批

目标：保证委外审批完整收口到采购主管独立页面。

### APP-05-01：核验审批列表

使用当前接口：

```http
GET /api/erp-approvals/me?profile=purchase_manager
```

验证返回中委外审批：

- `businessType=outsource_order`。
- `processCode=outsource_order_approval` 或后端正式编码。
- 存在稳定 `taskId`、`processInstanceId`、`businessKey`。
- `source=erp_workflow`。

### APP-05-02：完善委外审批展示

修改：

```text
pages/purchase/managerAiConversation/index.vue
api/purchase/managerAiConversation.js
```

展示：

- 委外订单号。
- 模号/项目号。
- 加工商/供应商。
- 金额或定标摘要（以 ERP 返回为准）。
- 发起人。
- 当前节点。
- 审批历史。
- 采购明细。

操作：

- 通过。
- 驳回，按流程配置校验意见必填。
- 并发冲突后刷新列表。

### APP-05-03：确认主管动作边界

主管页面不得因为复用了采购数据接口而出现：

- `submit_quote_results`。
- `award_supplier_acceptance`。
- 其他后端未授予主管的采购人员动作。

### APP-05-04：主管管理能力回归

核验：

- AI 待办独立于 ERP 审批。
- 主管采购工作台。
- 主管订单中心。
- 采购员分配和异常升级。
- 对账发起入口（如移动端本期已经实现）。

完成标准：

- 同一主管账号在 Web 与 UniApp 的委外审批 `taskId` 集合一致。
- UniApp 审批后 ERP 正式状态变化，Web 刷新后同步。
- 无权限、空数据、接口失败和 task 已处理四种状态明确区分。

回滚点：主管页面现有审批链路不改接口，只对展示和业务类型兼容做增量修改。

---

### 阶段 6：入口和深链切换

目标：用户不再进入旧委外 AI 页面，但保留一个版本的兼容能力。

### APP-06-01：首页移除旧入口

修改：

```text
pages/index/index.vue
```

删除：

```text
name: 委外AI对话
path: /pages/purchase/outsourceAiConversation/index
routeKeys: ai:outsourceManager
```

保留：

```text
采购人员AI对话 → /pages/purchase/aiConversation/index
采购主管AI页面 → /pages/purchase/managerAiConversation/index
```

### APP-06-02：角色映射调整

首页角色路由：

```text
purchase_user    → 采购人员 AI
purchase_manager → 采购主管 AI
```

旧值兼容：

```text
outsource_manager → 采购人员 AI
```

兼容映射只能用于打开正确页面，进入后必须重新读取 ERP Context，不能把 `outsource_manager` 当成有效写入身份。

### APP-06-03：旧页面改兼容跳转

在一个发布周期内保留旧 route：

```text
/pages/purchase/outsourceAiConversation/index
```

旧页面不再加载旧会话和业务数据，只执行：

```text
鉴权
→ 读取 ERP Context
→ 有 purchase_user 权限：reLaunch/redirectTo 采购人员 AI
→ 无权限：显示无权访问并返回首页
```

记录旧入口命中埋点，便于判断何时可以删除。

### APP-06-04：清理菜单权限依赖

逐步停止前端依赖：

```text
ai:procurementConversation:outsourceManager
ai:outsourceManager
```

后端菜单权限清理必须确认没有其他端依赖后单独执行。

完成标准：

- 新菜单中没有“委外 AI 对话”。
- 旧收藏链接可安全进入采购人员 AI。
- 旧链接不能创建或发送 `outsource_manager` 会话。
- 采购主管入口保持独立。

回滚点：可恢复首页入口，但不能恢复越权或失真的 `outsource_manager` 写操作。

---

### 阶段 7：删除旧实现和收敛配置

前置条件：

- 旧入口埋点在约定观察期内无有效使用。
- 委外能力迁移验收全部通过。
- 旧自动化测试已经迁移。
- 后端确认不再要求移动端使用 `outsource_manager`。

### APP-07-01：删除旧页面注册

修改：

```text
pages.json
```

删除：

```text
pages/purchase/outsourceAiConversation/index
```

### APP-07-02：删除旧页面和 API

删除：

```text
pages/purchase/outsourceAiConversation/index.vue
api/purchase/outsourceAiConversation.js
```

删除前用全仓搜索确认无引用：

```bash
rg "outsourceAiConversation|outsource_manager|ai:outsourceManager" uniappApp
```

### APP-07-03：收敛角色配置

修改：

```text
config/aiRoleProfiles.js
```

要求：

- 删除仅为旧页面服务的 `outsource_manager` 配置。
- `aiRoleProfile()` 不得再默认回退到 `outsource_manager`。
- 未知角色应返回 `null`、抛出明确错误，或回退到调用方显式指定的安全角色。

不要机械删除其他模块用于“历史数据显示”的委外角色中文映射；展示兼容和可执行角色需要分开处理。

### APP-07-04：后端遗留清理另开任务

后端 `outsource_manager` profile、历史会话和兼容接口可能仍被 Web、历史数据或其他端使用，本期前端删除不自动授权后端删除。

后端清理需另行完成：

- 引用扫描。
- 历史会话归档策略。
- 菜单权限数据迁移。
- 通知订阅迁移。
- API 访问日志确认。

完成标准：

- UniApp 构建不包含旧委外 AI 页面。
- 全仓不存在可执行的 `outsource_manager` 会话创建和消息发送。
- 历史展示兼容不影响新业务。

回滚点：删除操作单独提交，可恢复兼容跳转页；不得恢复完整旧业务页作为长期双轨。

---

### 阶段 8：测试、灰度和发布

### APP-08-01：自动化测试

执行：

```bash
cd uniappApp
npm test
```

必须覆盖：

1. 两个独立入口和两个独立页面。
2. 首页不再显示委外 AI。
3. 旧 role/deep link 兼容跳到采购人员页。
4. 委外 scope 判定。
5. 会话角色不再使用 `outsource_manager`。
6. 委外流程追踪迁移。
7. 委外审批发起。
8. 采购主管委外审批列表、详情、通过和驳回。
9. 采购人员、采购主管历史会话隔离。
10. 主管不显示采购人员专属写动作。

### APP-08-02：H5 联调

验证：

- 浏览器刷新。
- 旧 URL 访问。
- token 失效。
- 403 权限不足。
- API 超时。
- 页面返回和重新进入。

### APP-08-03：App 真机回归

至少覆盖：

- Android 主流测试机。
- 输入法弹起和页面安全区。
- 侧边栏历史会话。
- 长列表滚动。
- 审批详情弹层。
- 重复点击和弱网重试。

### APP-08-04：跨端一致性

同一采购主管账号：

```text
ERP Workflow taskId 集合
= Web 采购主管审批 taskId 集合
= UniApp 采购主管审批 taskId 集合
```

同一委外采购人员账号：

```text
Web roleResidentKey
= UniApp roleContextKey
= purchase_user
```

### APP-08-05：灰度顺序

1. 测试环境账号。
2. 一名委外范围采购人员。
3. 一名采购主管。
4. 全部委外采购人员。
5. 全部采购主管。
6. 观察旧入口埋点。
7. 删除兼容页面。

---

## 9. 文件级改造清单

| 文件 | 改造内容 | 阶段 |
|---|---|---|
| `api/purchase/procurementRoleContext.js` | 新增 ERP Context 和 scope 适配 | 1 |
| `pages/purchase/aiConversation/index.vue` | 接入委外采购人员模式、查询、待办和审批发起 | 1～4 |
| `api/purchase/outsourceScope.js` | 承接委外流程追踪和专属业务 API | 2～4 |
| `components/purchase/OutsourceAwardLaunchPanel.vue` | 可选，抽取委外下单审批发起 | 4 |
| `pages/purchase/managerAiConversation/index.vue` | 完善委外审批展示和主管边界 | 5 |
| `api/purchase/managerAiConversation.js` | 继续使用正式 ERP 审批接口 | 5 |
| `pages/index/index.vue` | 删除旧入口、调整角色映射 | 6 |
| `pages/purchase/outsourceAiConversation/index.vue` | 先改兼容跳转，观察后删除 | 6～7 |
| `pages.json` | 最终删除旧页面注册 | 7 |
| `api/purchase/outsourceAiConversation.js` | 能力迁移完成后删除 | 7 |
| `config/aiRoleProfiles.js` | 删除危险默认 fallback 和旧可执行 profile | 7 |
| `services/aiActionRouter.js` | 补齐稳定委外 action 跳转 | 3 |
| `services/aiNotificationRouter.js` | 委外执行/审批通知分流 | 3 |
| `tests/outsource-award-approval-mobile.test.mjs` | 从旧页面断言迁移到采购人员页 | 4 |
| `tests/purchase-manager-ai-page-contract.test.mjs` | 增加委外审批与权限边界断言 | 5～8 |
| `tests/procurement-ai-outsource-merge.test.mjs` | 新增整体合并契约测试 | 1～8 |

---

## 10. 推荐提交拆分

每个提交保持可运行、可测试：

```text
feat(procurement-ai): add ERP procurement role context adapter
feat(procurement-ai): show outsource scope in purchase user page
feat(procurement-ai): migrate outsource flow trace and read-only queries
feat(procurement-ai): migrate outsource todos and action routing
feat(procurement-ai): migrate outsource award approval launch
feat(purchase-manager-ai): support outsource ERP approval details
refactor(navigation): retire outsource AI menu with safe redirect
test(procurement-ai): cover outsource merge and role boundaries
chore(procurement-ai): remove legacy outsource AI page and API
```

不要将“能力迁移”和“删除旧页面”放进同一个提交。

---

## 11. 核心测试用例

| 编号 | 场景 | 预期 |
|---|---|---|
| PA-MERGE-001 | 普通采购人员进入采购 AI | 显示普通采购能力，不加载委外专属区块 |
| PA-MERGE-002 | 委外 scope 采购人员进入采购 AI | 显示委外采购人员文案和委外查询 |
| PA-MERGE-003 | 多 scope 采购人员进入采购 AI | 按后端能力显示，不误判为仅委外 |
| PA-MERGE-004 | URL 传 `outsource_manager` | 不改变真实角色和权限 |
| PA-MERGE-005 | 委外采购人员创建会话 | `roleContextKey=purchase_user` |
| PA-MERGE-006 | 委外流程追踪查询 | 结果与旧页/Web 数据一致 |
| PA-MERGE-007 | 委外采购人员发起下单审批 | ERP 创建正式审批流程 |
| PA-MERGE-008 | 发起审批重复点击 | 只产生一次有效提交 |
| PA-MERGE-009 | 采购人员打开审批待办 | 不显示通过/驳回 |
| PA-MERGE-010 | 采购主管有委外 task | 主管页显示相同 `taskId` |
| PA-MERGE-011 | 采购主管审批通过 | ERP 成功，Web/UniApp 刷新同步 |
| PA-MERGE-012 | 采购主管驳回缺少必填意见 | 前端阻止提交 |
| PA-MERGE-013 | task 已被其他人处理 | 提示状态变化并刷新 |
| PA-MERGE-014 | 主管无权限 | 不展示可操作按钮 |
| PA-MERGE-015 | 主管页面动作检查 | 不显示采购人员专属报价结果/中标接受 |
| PA-MERGE-016 | 首页菜单 | 仅显示采购人员 AI 和采购主管 AI |
| PA-MERGE-017 | 旧委外深链 | 安全跳转采购人员 AI 并重新鉴权 |
| PA-MERGE-018 | 历史会话 | 采购人员和主管会话互不可见 |
| PA-MERGE-019 | 旧委外历史 | 只读/归档，不以采购人员身份继续写 |
| PA-MERGE-020 | ERP Context 请求失败 | 不开放委外写操作，显示错误 |

---

## 12. 验收清单

### 12.1 产品验收

- [x] 首页只有“采购人员 AI 对话”和“采购主管 AI 页面”两个采购 AI 入口。
- [x] 采购人员和采购主管仍是两个独立页面。
- [x] 委外采购人员从采购人员 AI 进入。
- [x] 不再存在用户可见的“委外主管 AI”入口。
- [ ] 采购主管可以处理 ERP 分配的委外审批。

### 12.2 角色和权限验收

- [x] 委外采购人员角色键始终是 `purchase_user`。
- [x] 采购主管角色键始终是 `purchase_manager`。
- [x] 页面参数不能扩大 ERP 权限。
- [x] 写操作经过后端二次鉴权。
- [x] 主管没有被错误授予采购人员专属动作。
- [x] 采购人员不能通过主管 ERP 审批。

### 12.3 委外能力验收

- [x] 委外项目和流程追踪可查询。
- [x] 委外异常、发料、询价和项目入口可用。
- [ ] 委外下单审批可以由有权限的采购人员发起。
- [ ] 委外订单可以由有 task 的采购主管审批。
- [x] 原旧委外页面能力迁移表全部有归属，没有静默删除。

### 12.4 会话和数据验收

- [x] 新请求不再创建 `outsource_manager` 会话。
- [x] 采购人员和采购主管历史会话隔离。
- [x] 旧委外历史会话保持审计身份，不直接改写角色。
- [ ] Web 和 UniApp 的主管审批 task 集合一致。
- [x] 查询失败不伪装成空数据。

### 12.5 工程验收

- [x] `npm test` 全部通过。
- [x] H5 联调通过。
- [ ] App 真机回归通过。
- [ ] 旧入口命中可监控（代码已完成，待目标环境部署后确认日志入库）。
- [ ] 旧页面删除前完成引用扫描。
- [ ] 每阶段都有独立提交和回滚点。

---

## 13. 发布监控

建议记录：

- ERP Context 请求成功率。
- 委外 scope 判定人数和异常字段数。
- `purchase_user` 委外会话创建/消息发送成功率。
- `outsource_manager` 新会话创建次数，目标为 0。
- 委外流程追踪加载成功率。
- 委外下单审批发起成功率和幂等冲突数。
- 采购主管委外审批列表、详情和提交成功率。
- Web/UniApp task 集合差异。
- 旧委外页面深链命中次数。
- 403、401、task 已处理和版本冲突数量。

---

## 14. 回滚原则

1. 角色上下文异常：关闭委外扩展区，保留普通采购 AI，不默认放权。
2. 委外只读查询异常：隐藏委外流程区，不影响采购对话和主管审批。
3. 审批发起异常：关闭发起按钮，保留业务查询，不用本地状态代替 ERP。
4. 主管审批异常：显示明确不可用状态，不把审批伪装成 AI 待办。
5. 入口切换异常：可临时恢复兼容入口，但仍跳转到采购人员 AI。
6. 不允许回滚到新建 `outsource_manager` 会话或由采购人员直接审批的旧行为。

---

## 15. 最终完成定义

本任务只有同时满足以下条件才算完成：

```text
两个采购角色 = 两套独立页面
委外采购执行 = purchase_user + outsource scope
委外审批处理 = purchase_manager + ERP task
独立委外 AI 入口 = 已移除
新 outsource_manager 会话 = 0
Web 与 UniApp 权限和审批结果 = 一致
旧委外能力 = 已迁移、明确保留或明确归档
```

最终结构：

```text
采购人员 AI
├─ 普通采购
└─ 委外范围采购
   ├─ 委外查询
   ├─ 流程追踪
   ├─ 异常/发料/询价入口
   └─ 委外下单审批发起

采购主管 AI
├─ 主管采购工作台
├─ 主管订单中心
├─ AI 待办
└─ ERP 审批工具
   └─ 委外订单审批
```

---

## 16. 实施结果（2026-07-24）

### 16.1 已完成

- 保留采购人员、采购主管两套独立页面和独立角色会话。
- 采购人员页读取 `/api/auth/erp-context`，以 `purchase_user + procurementScopes=['outsource']` 判定委外范围采购人员。
- 委外查询、流程追踪、通知、待办、定标确认和排产交互已迁入采购人员页。
- 委外定标继续使用正式审批发起配置、候选审批人和 `approverOverrides`，未在移动端新建审批状态。
- 采购主管页继续使用 `purchase_manager`，审批列表、详情、通过和驳回均调用正式 ERP 审批接口。
- 首页已移除独立“委外AI对话”入口；旧页面缩减为兼容跳转页，旧委外 API 已删除。
- 旧页面访问会异步上报白名单事件 `legacy_outsource_ai_route_hit`；服务端复用委外操作日志，
  可通过 `/entrust/log/list?action=legacy_outsource_ai_route_hit` 统计灰度期命中。
- 历史 `outsource_manager` 路由映射只用于兼容并统一跳转采购人员页，不再创建该角色的新会话。
- 询价、供应商等内部旧委外入口已改为采购人员 AI 页面。

### 16.2 自动化验证

```text
UniApp Node 契约/回归测试：68 passed，0 failed
变更 Vue SFC 解析与模板编译：9 passed，0 failed
HBuilderX 5.15 production H5 构建：通过
git diff --check：通过
Web/Agent 相关回归：70 passed，0 failed，另有 17 个 subtests 通过
客户端迁移事件后端测试：2 passed，0 failed
```

Web/Agent 的采购主管待办测试已与当前正式实现对齐：采购主管读取当前登录人的
`/workflow/myTodo`，覆盖 `design_order`、`outsource_order` 和
`purchase_manual_dispatch`；审批详情和提交成功路径的测试夹具同时补齐
`PURCHASE_MANAGER_APPROVAL` 节点，保持后端节点二次鉴权有效。

### 16.3 真实环境只读验证

使用仓库明确声明的内部测试账号对 `192.168.3.99` 环境完成只读验证：

- 委外采购测试账号 `wangwu`：`/api/auth/erp-context` 返回
  `procurementScopes=['outsource']`、`isScopedMaterialBuyer=true`，且
  `purchase_user` 在可用常驻角色中。
- 同一账号读取 `/entrust/monitor/flow-traces?limit=5` 成功并返回 5 条记录；
  读取 `/api/sessions/role-queue/purchase_user` 成功。
- 采购主管测试账号 `zhaoliu`：Context 中包含 `purchase_manager`。
- 当前 19080 服务的 OpenAPI 已存在
  `/api/sessions/{session_id}/outsource/award/confirm` 和
  `/api/sessions/{session_id}/scheduling/actions`。
- 当前 19080 服务尚未部署本地 Web/Agent 源码已有的
  `/api/erp-approvals/*` 路由；调用
  `/api/erp-approvals/me?profile=purchase_manager` 实测返回 404。
- 使用当前本地 Agent 源码和同一主管测试身份，通过 FastAPI 测试客户端只读调用
  正式审批列表返回 200，`source=erp_workflow`、
  `profile=purchase_manager_approval`；当前该账号 `total=0`，没有可用于详情和写链路
  验收的真实 task。由此确认正式路由源码可运行，404 属于部署版本差异。

### 16.4 H5 运行验证

使用正在运行的 HBuilderX H5 服务和 390×844 移动端视口完成真实 DOM 验证：

- 委外采购账号进入采购人员页后正确显示委外采购模式，待办、订单中心和新对话可切换。
- 委外订单中心成功加载真实流程追踪数据；修复了 GET 查询参数未进入 URL 导致的 422。
- 旧委外深链会重新鉴权并跳转到采购人员页，同时保留供应商查询参数。
- 采购账号首页只显示一个“采购人员AI对话”；主管账号首页只显示一个
  “采购主管AI页面”；两者均不显示旧委外或模糊的“采购 AI 会话”入口。
- 两个采购 AI 页面初始化前均执行权限和角色双校验；主管直开采购人员页会回到首页。
- 失效 token 会进入 H5 默认登录路由，页面标题和内容均为登录页。
- 模拟 ERP Context 网络失败时，页面显示“委外采购操作已关闭”，不展示委外快捷能力。
- 上述页面均无横向溢出，运行过程未出现未捕获脚本异常。
- 使用 HBuilderX 5.15 内置 uni-app Vite 编译器执行 production H5 构建成功。

### 16.5 发布前仍需在目标环境执行

当前部署版本缺少正式采购主管审批路由，因此本轮未执行任何 ERP 审批写操作。
不能为了绕过部署差异而退回旧的会话审批接口。

- 部署包含 `/api/erp-approvals/*` 的当前 Web/Agent 版本。
- 同步部署 `/entrust/log/client-event`，验证旧深链命中写入操作日志，并纳入发布看板。
- 补充一个普通采购人员真实测试账号，完成普通采购、委外采购、采购主管三角色权限矩阵。
- 使用一条真实 `outsource_order` 审批任务验证发起、主管审批、重复提交、越权和 Web/UniApp 状态同步。
- 连接 Android/iOS 测试设备，完成输入法、安全区、长列表、审批弹层和弱网真机回归；当前 HBuilderX 未检测到设备。
- 灰度期保留旧深链兼容跳转并监控命中；确认无存量链接后再删除旧路由壳。
