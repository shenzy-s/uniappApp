# 手机端品质异常处理接口与映射

## 基准与边界

- 业务基准：Web `src/api/system/repair.js`、`views/abnormal/report/index.vue`、`views/abnormal/repair/index.vue`。
- 手机端统一封装：`pages/exception/api/quality/repair.js` 的 `qualityRepairApi`。
- 异常关联封装：`pages/exception/api/quality/exception.js` 的 `ensureQualityDispatch(exceptionId)`。
- 所有请求继续使用移动端公共 `http`，因此与现有页面共用 `BASE_URL`、Bearer Token、401 登录失效处理和超时规则。
- 本次没有修改 Web、后端、数据库或普通整修单流程。

## 接口清单

| 能力 | Method | URL | 请求 | 成功数据（`data` 解包后） |
|---|---|---|---|---|
| 生成/复用品质处理单 | POST | `/production/exception/{exceptionId}/quality-dispatch` | 无请求体 | `{ created, repairOrderId, repairOrderNo }` |
| 品质流程详情 | GET | `/system/repair/{repairId}/flow` | 无 | `{ repairOrder, actions, availableActions, ... }` |
| 品质上下文 | GET | `/system/repair/{repairId}/quality/context` | 无 | 上报人、异常原因、附件、分发人员、供应商候选单等 |
| 品质待办 | GET | `/system/repair/quality/pending` | `limit`, `includeArchived` | `{ rows, total }` |
| 部门人员 | GET | `/system/repair/quality/dept-users` | `dispatchDeptKey`, `repairOrderId` | `{ rows, total }` |
| 品质分发 | POST | `/system/repair/{repairId}/quality/dispatch` | 见下文 | 操作结果 |
| 解决方法 | POST | `/system/repair/{repairId}/quality/solution` | `{ solutionContent, comment?, attachments? }` | 操作结果 |
| 上报方确认 | POST | `/system/repair/{repairId}/quality/confirm` | `{ usable, comment?, attachments? }` | 操作结果 |
| 提醒上报方 | POST | `/system/repair/{repairId}/quality/remind-confirm` | 无请求体 | 提醒结果 |
| 品质归档 | POST | `/system/repair/{repairId}/quality/archive` | 见下文 | 操作结果 |
| 品质关单 | POST | `/system/repair/{repairId}/quality/close` | 归档字段 + `reason` | 操作结果 |

服务端标准成功响应为 `{ code: 200, msg, data }`。封装会拒绝非 200 业务码，并统一读取 `msg/message`；网络、401/403 和 HTTP 错误继续由公共请求层处理。

## 分发 payload

```js
{
  executionMode: 'internal_only' | 'supplier_only' | 'internal_then_supplier',
  comment,
  assignees: [
    { dispatchDeptKey, responsibleUserId }
  ],
  supplierCollaborations: [
    {
      orderType: 'purchase_order' | 'outsource_order',
      supplierId,
      purchaseOrderId,
      purchaseOrderDetailId,
      purchaseOrderDetailIds
    }
  ]
}
```

移动端根据是否存在内部节点和外部节点自动计算 `executionMode`，不允许手填。内部节点必须选择部门及该部门人员；外部节点必须选择服务端上下文返回的业务单和至少一条异常物料明细。

## 归档/关单 payload

```js
{
  comment,
  reason,
  handlingResult,
  impactAmount,
  deductionRequired: 0 | 1,
  deductionAmount,
  attachments,
  idempotencyKey
}
```

- `handlingResult` 和归档说明/关闭原因必填。
- 影响金额不得小于 0。
- 扣款时扣款金额必须大于 0，且不能大于已填写的影响金额；该校验与当前 Web 表单一致。
- 每次打开归档或关单表单都会生成新的 UUID；提交期间按钮锁定，成功后重新拉取流程详情。
- 附件先走移动端既有 `/common/upload`，操作接口接收上传后的附件对象数组。

## 字段归一化

`normalizeQualityOrder/normalizeQualityFlow/normalizeQualityContext` 同时兼容 camelCase 与 snake_case，覆盖：

- `repairOrderId / repair_order_id`
- `repairNo / repair_no`
- `currentNode / current_node`
- `solutionContent / solution_content`
- `reporterUserId / reporter_user_id`
- `availableActions / available_actions / allowedActions / allowed_actions`
- 分发人员、分发计划、附件 JSON 或逗号分隔旧格式

状态原值保存在 `currentNode`，UI 只做中文标签映射。已知状态包括：

| 原值 | UI 标签 |
|---|---|
| `pending_quality_dispatch` | 待品质分发 |
| `pending_solution` | 待填写解决方法 |
| `pending_parallel_processing` | 并行处理中 |
| `pending_supplier_collaboration` | 供应商协同中 |
| `pending_reporter_confirm` | 待上报方确认 |
| `pending_quality_archive` | 待品质归档 |
| `archive / archived` | 已归档 |
| `closed` | 已关闭 |

未知状态显示原始值并强制只读。

## 按钮与身份门禁

按钮必须先存在于流程接口返回的 `availableActions`；接口未返回该字段时页面只读。随后再按服务端身份规则收窄：

| 操作 | 身份辅助校验 |
|---|---|
| 分发、提醒、归档、直接关单 | 当前用户为品质角色或管理员 |
| 提交解决方法 | 当前用户 ID 在 `dispatchAssignees` 中 |
| 确认/退回方案 | 当前用户 ID 等于 `reporterUserId` |

服务端仍是最终权限裁决者。操作失败不会跳转 Web 或普通整修单；若错误提示状态/节点已变化，页面会立即重新拉取详情。

## 路由与入口

- 统一详情路由：`/pages/exception/quality-repair/index?repairId={id}&exceptionId={id}`。
- 只在 URL 传 ID，不传完整对象。
- 无 `repairId` 时，该页面使用 `/system/repair/quality/pending` 展示可见待办。
- 异常列表和异常中心均复用该路由；普通 `repair-order/index.vue` 未加入品质分支。

