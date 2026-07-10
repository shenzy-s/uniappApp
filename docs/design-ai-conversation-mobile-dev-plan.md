# 设计人员 AI 对话手机端改造开发方案

日期：2026-07-09

## 1. 背景

手机端页面：

- `pages/design/aiConversation/index.vue`
- 访问路径：`/#/pages/design/aiConversation/index`

管理端参考项目：

- `D:\工作\1\management-system`

本次分析对象为设计人员 AI 对话里的 3 个业务：

- 待办事项
- 订单中心
- 新对话

结论：手机端不需要照搬管理端的 `AgentTask` 本地投影等内部实现。手机端主要需要对齐页面展示、接口参数、业务闭环。

## 2. 改造目标

1. 让手机端设计人员待办不再依赖旧版空转的角色队列。
2. 让手机端新对话上传设计清单、修改图纸、提交审批形成完整闭环。
3. 保持订单中心现有可用接口不变，在手机端按需补齐关键展示和操作。
4. 不引入管理端内部状态模型，只复用已经稳定的后端接口。

## 3. 非目标

以下内容不建议在手机端实现：

- `AgentTask` 本地投影。
- 管理端 React 状态管理、hook、抽屉组件的直接移植。
- 管理端桌面布局的逐项复刻。
- 为了对齐 web 而重写手机端订单中心。

## 4. 当前问题摘要

### 4.1 待办事项

当前手机端使用了两类待办：

- `ERP 业务待办`
- `当前待办任务`

现状问题：

- `当前待办任务` 调用 `/api/sessions/role-queue/design_user`，偏旧版角色队列。
- 当前管理端设计人员主要依赖通知和业务数据驱动，不是依赖 `design_user` role queue。
- 手机端全局 `workbenchReminder` 主要是采购审批和工单提醒，不是设计 Agent 通知。
- 手机端暂未接入管理端使用的 `agent-notification` 通知列表。

建议方向：

- 保留 ERP 业务待办能力，但需要确认 `/api/procurement/role-todos?role_key=design_user` 在当前部署中是否仍有效。
- 新增设计人员 Agent 通知列表，来源参考管理端 `agentNotificationApi.ts`。
- `当前待办任务` 仅在接口确实返回数据时展示，或改成通知列表。

### 4.2 订单中心

当前手机端订单中心使用：

- `/design/order/list`
- `/design/order/{id}`

管理端订单中心也使用这组接口，所以订单中心不是旧接口问题。

现状问题：

- 手机端展示比 web 简化。
- 未展示或未处理部分 web 端已有信息，例如图纸预览、材料类型、审批节点、闲置/报废判断。
- 如果手机端只做查看，当前结构基本可接受。
- 如果手机端要处理设计人员动作，需要补操作能力。

建议方向：

- 第一阶段不重构订单中心。
- 只补移动端必要字段展示。
- 后续按业务需要再补图纸预览、闲置/报废判断等操作。

### 4.3 新对话

当前手机端新对话支持：

- 上传设计清单。
- 选择 `hardware` / `steel`。
- 选择 `new_model` / `repair_other`。
- 解析后展示部分预览。

现状问题：

- 上传接口参数仍传 `businessType`，管理端当前传的是 `designOrderType` 和 `designOrderSubType`。
- 手机端已经定义 `confirmDesignImport`，但页面没有调用，导致上传解析后缺少“提交审批”闭环。
- “修改图纸”手机端没有使用 `sheetType = mold_repair`，也没有限制 `.dxf` 文件。
- 解析预览卡片只有查看/收起，没有审批流程选择、确认提交、提交结果刷新。

建议方向：

- 优先改新对话接口参数。
- 补“解析后提交审批”动作。
- 补修改图纸专用上传流程。

## 5. 涉及文件

手机端：

- `pages/design/aiConversation/index.vue`
- `api/design/aiConversation.js`
- `api/design/order.js`
- `store/workbenchReminder.js`
- `components/workbench-reminder/workbench-reminder.vue`

管理端参考：

- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\app\todo\page.tsx`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\app\chat\page.tsx`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\lib\api.ts`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\lib\agentNotificationApi.ts`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\modules\procurement\designUpload\DesignApprovalLaunchDrawer.tsx`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\components\DesignManagerOrderCenter.tsx`
- `D:\工作\1\management-system\ruoyi-fastapi-backend\agent\frontend\src\modules\procurement\trace\api.ts`

## 6. 接口对齐方案

### 6.1 Agent 会话接口

保持手机端当前 CAIGOU/Agent base 逻辑：

- `CAIGOU_API_URL`
- `x-procurement-token`
- `x-erp-token`
- `x-erp-authorization`

保留：

- `POST /api/sessions`
- `GET /api/sessions/{sessionId}`
- `POST /api/sessions/{sessionId}/messages`

### 6.2 设计上传解析接口

当前手机端：

```js
parseDesignUpload(sessionId, filePath, sheetType, businessType)
```

建议改成：

```js
parseDesignUpload(sessionId, filePath, options)
```

`options` 结构：

```js
{
  sheetType: 'hardware' | 'steel' | 'mold_repair',
  businessType: 'new_model' | 'repair_other' | 'repair_model' | 'change_model'
}
```

实际 formData：

```js
{
  file,
  sheetType,
  designOrderType: businessType === 'new_model' ? 'new_model' : 'repair_other',
  designOrderSubType: businessType === 'repair_model' || businessType === 'change_model' ? businessType : ''
}
```

对应管理端参考：

- `parseProcurementDesignUpload`
- `POST /api/sessions/{sessionId}/procurement/design-upload/parse`

### 6.3 设计导入确认接口

手机端已有：

```js
confirmDesignImport(sessionId, payload)
```

需要在页面交互中真正调用：

```http
POST /api/sessions/{sessionId}/procurement/design-import/confirm
```

建议 payload 以管理端提交值为准，至少包含：

```js
{
  designOrderType,
  designOrderSubType,
  processCode,
  approvers,
  remark
}
```

如果后端允许简化审批配置，手机端可以先采用默认审批流；如果不允许，需要增加审批人选择弹层。

### 6.4 设计人员通知接口

管理端参考路径：

```http
GET /ai/agent-notification/list?since_id=0&limit=20&role_resident=design_user
POST /ai/agent-notification/{notificationId}/read
POST /ai/agent-notification/read-all
```

手机端需要按现有 base 封装落地。建议新增 API 方法：

```js
listAgentNotifications({ limit = 20, roleResident = 'design_user' })
markAgentNotificationRead(notificationId)
markAllAgentNotificationsRead()
```

注意：

- 如果通过 CAIGOU/Agent 代理访问，路径可能是 `/ai/agent-notification/...`。
- 如果直连 ERP 后端，路径可能是 `/api/ai/agent-notification/...`。
- 最终以当前手机端部署网关为准。

### 6.5 订单中心接口

保持现有接口：

```http
GET /design/order/list
GET /design/order/{requestId}
```

暂不建议为了 web 展示重写接口。

后续如果补操作能力，再评估以下接口：

- 图纸预览/下载接口。
- 闲置/报废判断保存接口。
- 设计订单释放/提交接口。

## 7. 分步骤开发计划

### 阶段 1：新对话上传参数对齐

目标：保证手机端上传清单时，后端能正确识别新模、返修、改模、修改图纸。

开发步骤：

1. 修改 `api/design/aiConversation.js` 的 `parseDesignUpload` 入参。
2. 将旧的 `businessType` formData 替换为 `designOrderType` 和 `designOrderSubType`。
3. 保留向后兼容：如果调用方仍传字符串，则默认按旧逻辑转成新字段。
4. 修改 `pages/design/aiConversation/index.vue` 中调用 `parseDesignUpload` 的位置。
5. 增加前端枚举映射函数，避免页面里散落判断。

验收点：

- 上传五金清单，新模单据进入 `new_model`。
- 上传钢材清单，新模单据进入 `new_model`。
- 上传返修/其他清单，进入 `repair_other`。
- 上传改模清单时，`designOrderSubType = change_model`。
- 上传返修清单时，`designOrderSubType = repair_model`。

### 阶段 2：补修改图纸专用流程

目标：让手机端“修改图纸”对齐管理端逻辑。

开发步骤：

1. 将“修改图纸”按钮改成专用入口。
2. 点击后设置：

```js
sheetType = 'mold_repair'
businessType = 'repair_other'
```

3. 文件选择限制为 `.dxf`。
4. 上传时调用同一个 `parseDesignUpload`，但传入 `sheetType = mold_repair`。
5. 上传成功后刷新会话消息。
6. 失败时给出明确提示：仅支持 DXF 图纸文件。

验收点：

- 点击“修改图纸”不会沿用 `hardware` 或 `steel`。
- 非 `.dxf` 文件不能提交。
- `.dxf` 文件上传后，后端收到 `sheetType = mold_repair`。
- 上传成功后能看到 AI 返回的解析结果或业务提示。

### 阶段 3：补设计导入确认提交

目标：让手机端从“上传解析”走到“提交审批”。

开发步骤：

1. 在设计导入预览卡片中增加“提交审批”按钮。
2. 点击后打开移动端确认弹层。
3. 弹层展示：

- 业务类型。
- 单据摘要。
- 物料数量。
- 可选备注。
- 审批流程/审批人信息。

4. 如果后端需要审批配置，新增流程配置加载：

```http
GET /workflow/process/{processCode}/launchConfig
```

5. 如果可以使用默认审批流，第一版只展示默认流程并允许填写备注。
6. 点击确认后调用：

```js
confirmDesignImport(sessionId, payload)
```

7. 提交成功后刷新会话消息和订单中心。
8. 提交失败时保留预览结果，允许用户重试。

验收点：

- 上传解析后能看到“提交审批”。
- 未选择必要审批人时不能提交。
- 提交成功后 AI 会话出现成功消息。
- 订单中心能看到新产生或更新的设计订单。
- 后端失败时页面不丢失已解析结果。

### 阶段 4：待办事项来源调整

目标：去掉旧版待办的误导感，让手机端展示当前设计人员真正需要处理的事情。

开发步骤：

1. 新增通知 API 方法：

```js
listAgentNotifications()
markAgentNotificationRead()
markAllAgentNotificationsRead()
```

2. 在待办页签加载时，并行加载：

- ERP 业务待办。
- Agent 通知。
- 订单中心异常/驳回类数据。

3. 将 `当前待办任务` 改为以下策略之一：

- 方案 A：替换成 `AI 通知`。
- 方案 B：仅在 role queue 返回非空时显示。

4. 点击通知时：

- 有 `sessionId`：打开对应会话。
- 有订单号/模号：跳转订单中心并定位。
- 无跳转信息：只展开详情。

5. 增加单条已读和全部已读。

验收点：

- 待办页不再长期展示空的旧版角色队列。
- 设计驳回、删除、跟进类通知能在手机端出现。
- 点击通知能跳到正确业务位置。
- 已读后不会重复出现。

### 阶段 5：订单中心展示增强

目标：在不重写订单中心的前提下，补齐手机端最有价值的信息。

开发步骤：

1. 保持 `/design/order/list` 和 `/design/order/{id}` 不变。
2. 列表卡片增加：

- 审批节点。
- 当前阶段。
- 物料数量。
- 驳回/异常标记。

3. 详情物料表增加：

- 材料类型。
- 图纸状态。
- 闲置/报废判断结果。
- 修改原因。

4. 如果手机端需要操作，再补：

- 图纸预览。
- 闲置/报废判断编辑。
- 保存/提交动作。

验收点：

- 搜索订单正常。
- 订单分组正常。
- 详情字段不为空时能展示。
- 字段缺失时页面不报错。
- 手机窄屏不横向溢出。

### 阶段 6：回归与联调

目标：确保 3 个业务互相不打架。

回归清单：

1. 打开页面默认进入待办事项。
2. 待办事项加载成功。
3. 待办为空时文案正确。
4. 通知已读正常。
5. 订单中心搜索正常。
6. 订单详情打开正常。
7. 新对话创建会话正常。
8. 上传五金清单正常。
9. 上传钢材清单正常。
10. 上传修改图纸 DXF 正常。
11. 非 DXF 修改图纸被拦截。
12. 解析结果能预览。
13. 解析后能提交审批。
14. 提交审批后会话刷新。
15. 提交审批后订单中心能查到对应订单。

## 8. 推荐排期

### 第 1 天

- 完成上传参数对齐。
- 完成修改图纸 `mold_repair` 流程。
- 完成基础自测。

### 第 2 天

- 完成设计导入确认提交。
- 完成审批配置弹层第一版。
- 和后端联调提交审批。

### 第 3 天

- 完成待办通知接口接入。
- 调整待办页展示。
- 完成通知跳转和已读。

### 第 4 天

- 补订单中心关键字段展示。
- 做移动端样式适配。
- 完成三业务回归。

## 9. 风险与确认点

### 风险 1：通知接口 base 不一致

管理端在不同嵌入环境下会走：

- `/dev-api/api/ai/agent-notification/...`
- `/api/procurement-agent/ai/agent-notification/...`

手机端需要确认当前部署网关实际路径。

处理建议：

- 先在 `api/design/aiConversation.js` 内封装，不散落到页面。
- 接口失败时不阻塞待办页其他数据。

### 风险 2：审批流配置是否必须手选

管理端有完整审批流抽屉，手机端是否必须选审批人需要后端确认。

处理建议：

- 第一版支持默认审批流。
- 如果接口返回必须选择审批人，再补审批人选择 UI。

### 风险 3：旧 `/api/procurement/role-todos` 是否仍在生产存在

当前管理端源码中没有把它作为设计人员主链路。

处理建议：

- 保留兼容一版。
- 页面展示优先级降低。
- 有新通知数据时，以新通知为主。

### 风险 4：手机端文件选择能力差异

H5、小程序、App 的 `uni.chooseFile` / `uni.chooseMessageFile` 支持不同。

处理建议：

- H5 优先使用 `uni.chooseFile`。
- 微信环境使用 `uni.chooseMessageFile`。
- 文件类型校验在前端和后端都做。

## 10. 最小可交付版本

如果只做最小闭环，建议先完成：

1. 新对话上传参数对齐。
2. 修改图纸 `mold_repair`。
3. 解析后提交审批。
4. 待办隐藏空的旧 role queue。

订单中心增强可以后置。

## 11. 最终验收标准

满足以下条件即可认为本次改造完成：

- 设计人员手机端能看到有效待办或通知。
- 旧版空待办不再作为主要入口展示。
- 新对话能上传五金、钢材、修改图纸。
- 上传参数和管理端一致。
- 解析结果能提交审批。
- 提交后能在订单中心查到结果。
- 订单中心列表和详情接口保持稳定。
- 3 个页签在手机窄屏下无明显错位、遮挡、溢出。
