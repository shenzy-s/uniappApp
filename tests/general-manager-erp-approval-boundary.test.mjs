import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('总经理 ERP 审批与 AI 待办使用独立权威接口', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')
  const api = read('api/generalManager/aiConversation.js')

  assert.match(api, /\/api\/erp-approvals\/me\?profile=general_manager/)
  assert.match(api, /\/api\/ai-todos\/me\?roleKey=/)
  assert.match(api, /\/api\/erp-approvals\/tasks\/\$\{encodeURIComponent\(String\(taskId\)\)\}\?profile=general_manager/)
  assert.match(api, /submitErpApprovalAction/)
  assert.match(page, /<text class="panel-title">ERP审批<\/text>/)
  assert.match(page, /generalManagerAiConversationApi\.listErpApprovals\(\)/)
  assert.match(page, /generalManagerAiConversationApi\.listAiTodos\(\)/)
  assert.match(page, /generalManagerAiConversationApi\.getErpApprovalDetail\(taskId\)/)
  assert.match(page, /generalManagerAiConversationApi\.submitErpApprovalAction\(todoId, action, payload\)/)
})

test('总经理审批区允许委外流程任务且不再按价格审批过滤', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /outsource_order: '委外下单审批'/)
  assert.match(page, /rows: normalizeList\(summary\.items \|\| summary\.rows \|\| summary\.activeTasks\)/)
  assert.doesNotMatch(
    page,
    /return normalizeList\(source\.rows \|\| source\.items \|\| source\.tasks \|\| inbox\.rows\)\s*\.filter\(isGeneralManagerPriceApprovalTodo\)/,
  )
})
