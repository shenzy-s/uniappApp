import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../pages/purchase/utils/reconcileRoleTask.js', import.meta.url), 'utf8')
const roleTask = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

const reconcileRoleTaskCopies = [
  '../pages/finance/utils/reconcileRoleTask.js',
  '../pages/generalManager/utils/reconcileRoleTask.js',
  '../pages/quality/utils/reconcileRoleTask.js',
  '../pages/warehouse/utils/reconcileRoleTask.js'
]

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
}

const nodeMappings = [
  ['QUALITY_CONFIRM', 'reconcile_statement_quality_confirm'],
  ['WAREHOUSE_CONFIRM', 'reconcile_statement_warehouse_confirm'],
  ['PURCHASE_MANAGER_CONFIRM', 'reconcile_statement_purchase_confirm'],
  ['DISPUTE_PURCHASE_MANAGER_REVIEW', 'reconcile_statement_purchase_dispute_review'],
  ['FINANCE_CONFIRM', 'reconcile_statement_finance_confirm'],
  ['GENERAL_MANAGER_CONFIRM', 'reconcile_statement_general_confirm']
]

test('各分包使用相同的对账任务归类规则', () => {
  for (const path of reconcileRoleTaskCopies) {
    const copy = readFileSync(new URL(path, import.meta.url), 'utf8')
    assert.equal(copy, source, path)
  }
})

test('对账工作流全部节点映射到正式专用任务类型', () => {
  for (const [nodeCode, expectedType] of nodeMappings) {
    const task = {
      task_type: 'approval_todo',
      payload: {
        business_type: 'purchase_reconcile_statement',
        workflow: { step_code: nodeCode, task_id: `${nodeCode}-task` }
      }
    }
    assert.equal(roleTask.reconcileRoleTaskType(task), expectedType)
    assert.equal(roleTask.normalizeReconcileRoleTask(task).task_type, expectedType)
  }
})

test('ERP 缺少节点码时按内部角色回退且不丢弃任务', () => {
  const roleMappings = [
    ['quality_user', 'reconcile_statement_quality_confirm'],
    ['warehouse_user', 'reconcile_statement_warehouse_confirm'],
    ['purchase_manager', 'reconcile_statement_purchase_confirm'],
    ['finance_user', 'reconcile_statement_finance_confirm'],
    ['general_manager', 'reconcile_statement_general_confirm']
  ]
  for (const [roleKey, expectedType] of roleMappings) {
    const normalized = roleTask.normalizeReconcileRoleTask({
      taskType: '',
      sourceBizType: 'purchase_reconcile_statement',
      payload: {
        task_id: '901',
        business_id: '681',
        business_no: 'PRS2026080001'
      }
    }, roleKey)
    assert.equal(normalized.task_type, expectedType)
    assert.equal(normalized.domain, 'reconcile')
    assert.equal(normalized.payload.workflow.taskId, '901')
    assert.equal(normalized.payload.statement.statementId, '681')
  }
})

test('嵌套 camelCase 和 snake_case 字段都进入对账专用路由', () => {
  const camelTask = {
    payload: {
      sourceBizType: 'purchase_reconcile_statement',
      nodeCode: 'FINANCE_CONFIRM',
      taskId: 42,
      businessId: 7,
      businessNo: 'PRS-CAMEL'
    }
  }
  const snakeTask = {
    payload: {
      source_biz_type: 'purchase_reconcile_statement',
      node_code: 'GENERAL_MANAGER_CONFIRM',
      task_id: 43,
      business_id: 8,
      business_no: 'PRS-SNAKE'
    }
  }

  assert.equal(roleTask.isReconcileRoleTask(camelTask, 'finance_user'), true)
  assert.equal(roleTask.reconcileRoleTaskWorkflowTaskId(camelTask), '42')
  assert.equal(roleTask.reconcileRoleTaskBusinessIdentity(camelTask), 'statement-id:7')
  assert.equal(roleTask.reconcileRoleTaskType(snakeTask, 'general_manager'), 'reconcile_statement_general_confirm')
})

test('顶层 workflow 和 routeQuery 同时兼容 camelCase 与 snake_case', () => {
  const camelTask = {
    workflow: {
      sourceBizType: 'purchase_reconcile_statement',
      nodeCode: 'FINANCE_CONFIRM',
      taskId: 51
    },
    routeQuery: { businessId: 81, businessNo: 'PRS-WORKFLOW-CAMEL' }
  }
  const snakeTask = {
    workflow: {
      source_biz_type: 'purchase_reconcile_statement',
      node_code: 'GENERAL_MANAGER_CONFIRM',
      task_id: 52
    },
    route_query: { business_id: 82, business_no: 'PRS-WORKFLOW-SNAKE' }
  }

  assert.equal(roleTask.reconcileRoleTaskType(camelTask), 'reconcile_statement_finance_confirm')
  assert.equal(roleTask.reconcileRoleTaskWorkflowTaskId(camelTask), '51')
  assert.equal(roleTask.reconcileRoleTaskBusinessIdentity(camelTask), 'statement-id:81')
  assert.equal(roleTask.reconcileRoleTaskType(snakeTask), 'reconcile_statement_general_confirm')
  assert.equal(roleTask.reconcileRoleTaskWorkflowTaskId(snakeTask), '52')
  assert.equal(roleTask.reconcileRoleTaskBusinessIdentity(snakeTask), 'statement-id:82')
})

test('payload 空字段不会遮住顶层有效对账定位字段', () => {
  const task = {
    workflow: { taskId: 61, nodeCode: 'FINANCE_CONFIRM' },
    statement: { statementId: 91, statementNo: 'PRS-TOP-VALUES' },
    route_query: { tab: 'detail' },
    routeQuery: { statement_id: 91 },
    businessData: { sourceBizType: 'purchase_reconcile_statement' },
    payload: {
      workflow: { taskId: '', nodeCode: null },
      statement: { statementId: '' },
      routeQuery: { tab: '' }
    }
  }

  assert.equal(roleTask.reconcileRoleTaskType(task), 'reconcile_statement_finance_confirm')
  assert.equal(roleTask.reconcileRoleTaskWorkflowTaskId(task), '61')
  assert.equal(roleTask.reconcileRoleTaskBusinessIdentity(task), 'statement-id:91')
  const normalized = roleTask.normalizeReconcileRoleTask(task)
  assert.equal(normalized.payload.routeQuery.tab, 'detail')
  assert.equal(normalized.payload.routeQuery.statement_id, 91)
})

test('payload sourceBizId aliases can identify a reconciliation statement', () => {
  assert.equal(roleTask.reconcileRoleTaskBusinessIdentity({
    source_biz_type: 'purchase_reconcile_statement',
    payload: { source_biz_id: 92 }
  }), 'statement-id:92')
})

test('采购主管显式识别供应商异议复核任务', () => {
  const task = {
    task_type: 'approval_todo',
    source_biz_type: 'purchase_reconcile_statement',
    payload: { node_code: 'DISPUTE_PURCHASE_MANAGER_REVIEW' }
  }
  assert.equal(roleTask.isPurchaseManagerReconcileTask(task), true)
  assert.equal(roleTask.isPurchaseManagerDisputeReviewTask(task), true)
})

test('通用审批卡和对账卡按 workflow task ID 去重并保留专用卡', () => {
  const generic = {
    id: 'approval-card',
    task_type: 'approval_todo',
    source_biz_type: 'purchase_reconcile_statement',
    payload: { taskId: 1068, businessId: 681, businessNo: 'PRS2026080001' }
  }
  const dedicated = {
    id: 'reconcile-card',
    task_type: 'reconcile_statement_purchase_dispute_review',
    source_biz_type: 'purchase_reconcile_statement',
    payload: {
      workflow: { task_id: 1068 },
      statement: { statement_id: 681, statement_no: 'PRS2026080001' }
    }
  }
  const unrelated = { id: 'other', task_type: 'quality_issue' }

  const rows = roleTask.dedupeReconcileRoleTasks([generic, unrelated, dedicated], 'purchase_manager')
  assert.equal(rows.length, 2)
  assert.equal(rows[0].id, 'reconcile-card')
  assert.equal(rows[0].task_type, 'reconcile_statement_purchase_dispute_review')
  assert.equal(rows[1], unrelated)
})

test('专用卡替换通用卡时补齐通用卡独有的对账定位字段', () => {
  const generic = {
    id: 'approval-card',
    task_type: 'approval_todo',
    source_biz_type: 'purchase_reconcile_statement',
    workflow: { task_id: 2068, business_revision: 7 },
    statement: { statement_id: 1681, statement_no: 'PRS2026080011', supplier_name: '供应商甲' },
    route_query: { statement_id: 1681, tab: 'dispute' },
    payload: { routeQuery: { from: 'approval-card' } }
  }
  const dedicated = {
    id: 'reconcile-card',
    task_type: 'reconcile_statement_purchase_dispute_review',
    source_biz_type: 'purchase_reconcile_statement',
    payload: { workflow: { taskId: 2068 } }
  }

  for (const input of [[generic, dedicated], [dedicated, generic]]) {
    const [row] = roleTask.dedupeReconcileRoleTasks(input, 'purchase_manager')
    assert.equal(row.id, 'reconcile-card')
    assert.equal(row.task_type, 'reconcile_statement_purchase_dispute_review')
    assert.equal(row.payload.workflow.business_revision, 7)
    assert.equal(row.payload.statement.statementId, '1681')
    assert.equal(row.payload.statement.statement_no, 'PRS2026080011')
    assert.equal(row.payload.statement.supplier_name, '供应商甲')
    assert.equal(row.payload.routeQuery.tab, 'dispute')
    assert.equal(row.payload.routeQuery.from, 'approval-card')
  }
})

test('对账任务在 task ID 缺失时按对账单业务身份去重', () => {
  const rows = roleTask.dedupeReconcileRoleTasks([
    {
      task_type: 'approval_todo',
      source_biz_type: 'purchase_reconcile_statement',
      payload: { business_no: 'PRS2026080002' }
    },
    {
      task_type: 'reconcile_statement_finance_confirm',
      payload: { statement: { statementNo: 'PRS2026080002' } }
    }
  ], 'finance_user')

  assert.equal(rows.length, 1)
  assert.equal(rows[0].task_type, 'reconcile_statement_finance_confirm')
})

test('同一对账单的不同 workflow task ID 保留为独立节点任务', () => {
  const rows = roleTask.dedupeReconcileRoleTasks([
    {
      task_type: 'reconcile_statement_purchase_confirm',
      payload: { taskId: 301, businessId: 7001 }
    },
    {
      task_type: 'reconcile_statement_purchase_dispute_review',
      payload: { taskId: 302, businessId: 7001 }
    }
  ], 'purchase_manager')

  assert.equal(rows.length, 2)
  assert.deepEqual(rows.map((row) => row.payload.workflow.taskId), ['301', '302'])
})

test('仅一方缺少 workflow task ID 时仍按对账单身份去重', () => {
  const rows = roleTask.dedupeReconcileRoleTasks([
    {
      task_type: 'approval_todo',
      source_biz_type: 'purchase_reconcile_statement',
      payload: { businessId: 7002 }
    },
    {
      task_type: 'reconcile_statement_finance_confirm',
      payload: { taskId: 303, businessId: 7002 }
    }
  ], 'finance_user')

  assert.equal(rows.length, 1)
  assert.equal(rows[0].payload.workflow.taskId, '303')
})

test('全部内部角色页面使用共享对账分类和去重后进入专用卡片', () => {
  const pages = [
    ['pages/quality/aiConversation/index.vue', 'quality_user'],
    ['pages/warehouse/aiConversation/index.vue', 'warehouse_user'],
    ['pages/finance/aiConversation/index.vue', 'finance_user'],
    ['pages/generalManager/aiConversation/index.vue', 'general_manager']
  ]

  for (const [path, roleKey] of pages) {
    const page = read(path)
    assert.match(page, /from '\.\.\/utils\/reconcileRoleTask(?:\.js)?'/, path)
    assert.match(page, /dedupeReconcileRoleTasks\(/, path)
    assert.match(page, new RegExp(`isReconcileRoleTask\\(task, '${roleKey}'\\)`), path)
  }

  const purchasePage = read('pages/purchase/managerAiConversation/index.vue')
  assert.match(purchasePage, /from '\.\.\/utils\/reconcileRoleTask(?:\.js)?'/)
  assert.match(purchasePage, /dedupeReconcileRoleTasks\(/)
  assert.match(purchasePage, /activeRoleTasks\.value\.filter\(isErpPurchaseManagerReconcileTask\)/)
  assert.match(purchasePage, /isPurchaseManagerReconcileTask\(row\)/)
})

test('采购主管异议提交保留正式字段并在任务失效时清缓存刷新', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const api = read('pages/purchase/api/purchase/managerAiConversation.js')

  assert.match(page, /isPurchaseManagerDisputeReviewTask\(task\)/)
  assert.match(page, /authoritativeApprovalRows\(state\)\.filter\(\(row\) => \([\s\S]*?!isReconcileStatementRoleTask\(row, 'purchase_manager'\)/)
  assert.match(page, /const disputeAction = action === 'approve' \? 'accept' : 'reject'/)
  assert.match(page, /taskId,[\s\S]*?businessRevision,[\s\S]*?disputeId,[\s\S]*?idempotencyKey:[\s\S]*?comment/)
  assert.match(page, /if \(isStaleReconcileWorkflowError\(error\)\) await refreshStaleReconcileWorkflowTask\(task\)/)
  assert.match(page, /clearReconcileWorkflowTaskDetail\(task\)[\s\S]*?await loadRoleTasks\(\)/)
  assert.match(api, /action,[\s\S]*?taskId: Number\(input\.taskId\),[\s\S]*?businessRevision: Number\(input\.businessRevision\),[\s\S]*?disputeId: Number\(input\.disputeId\),[\s\S]*?idempotencyKey:[\s\S]*?comment:/)
})
