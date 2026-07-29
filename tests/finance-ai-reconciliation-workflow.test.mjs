import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('finance mobile separates reconciliation tasks like the web role queue', () => {
  const page = read('pages/finance/aiConversation/index.vue')

  assert.match(page, /const financeReconcileTasks = computed/)
  assert.match(page, /<text>对账待处理<\/text>/)
  assert.match(page, /financeReconcileTasks\.length \}\} 项对账任务，展开后处理/)
  assert.match(page, /财务逐行核对金额及扣款\/调整/)
  assert.match(page, /function toggleFinanceReconcileGroup\(\)/)
  assert.match(page, /Promise\.allSettled\(financeReconcileTasks\.value\.map/)
  assert.match(page, /function openFinanceReconcilePreview\(task = \{\}\)/)
  assert.match(page, /function financeReconcileTaskStatusLabel/)
  assert.match(page, /function financeReconcileTaskSummary/)
  assert.doesNotMatch(page, /todoStatus\(task\)/)
  assert.doesNotMatch(page, /todoSubtitle\(task\)/)
  assert.match(page, /financeOtherTasks/)
})

test('finance reconciliation uses the same role-scoped workflow endpoints as web', () => {
  const api = read('api/finance/aiConversation.js')
  const page = read('pages/finance/aiConversation/index.vue')

  assert.match(api, /role-queue\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}\?itemLimit=200/)
  assert.match(api, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(String\(statementId\)\)\}\$\{buildQuery\(\{ roleKey: ROLE_CONTEXT\.key \}\)\}/)
  assert.match(api, /\/details\/\$\{encodeURIComponent\(String\(detailId\)\)\}\/document-chain/)
  assert.match(api, /\/details\/\$\{encodeURIComponent\(String\(detailId\)\)\}\/review\$\{buildQuery\(\{ roleKey: ROLE_CONTEXT\.key \}\)\}/)
  assert.match(api, /reviewRole: 'finance'/)
  assert.match(api, /\/api\/reconcile\/workflow\/tasks\/\$\{encodeURIComponent\(String\(taskId\)\)\}\/\$\{encodeURIComponent\(action\)\}/)
  assert.match(page, /businessRevision/)
  assert.match(page, /Boolean\(financeReconcileSubmitting\)/)
})

test('finance reconciliation performs complete row review before approval', () => {
  const page = read('pages/finance/aiConversation/index.vue')

  assert.match(page, /财务对账明细复核/)
  assert.match(page, /全部无异议确认/)
  assert.match(page, /无异议可留空；驳回必填原因/)
  assert.match(page, /function saveFinanceReconcileRow\(row, confirmed\)/)
  assert.match(page, /saveReconcileStatementDetailReview/)
  assert.match(page, /activeFinanceReconcileMissingRows\.value\.length/)
  assert.match(page, /请先完成财务对账明细逐条复核/)
  assert.match(page, /function approveActiveFinanceReconcile\(\)/)
  assert.match(page, /function rejectActiveFinanceReconcile\(\)/)
  assert.match(page, /确认通过/)
  assert.match(page, /整单退回/)
})

test('finance reconciliation preview follows web detail columns and formal document chain', () => {
  const page = read('pages/finance/aiConversation/index.vue')

  assert.match(page, /零件号/)
  assert.match(page, /零件名称/)
  assert.match(page, /物料/)
  assert.match(page, /含税金额/)
  assert.match(page, /扣款\/调整/)
  assert.match(page, /单价/)
  assert.match(page, /税率/)
  assert.match(page, /查看单据链/)
  assert.match(page, /getReconcileStatementDetailDocumentChain/)
  assert.match(page, /activeFinanceReconcileApprovalSteps/)
})
