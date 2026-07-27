import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('总经理审批待办与对账任务分流', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /function isApprovalWorkbenchCoveredTask/)
  assert.match(page, /domain === 'reconcile'\) return false/)
  assert.match(page, /taskType\.includes\('approval'\)/)
  assert.match(page, /\['purchase_price_approval', 'outsource_order', 'design_order'\]\.includes\(businessType\)/)
  assert.match(page, /activeTasks: directActive\.filter\(isActiveFinanceTask\)\.filter\(\(task\) => !isApprovalWorkbenchCoveredTask\(task\)\)/)
  assert.match(page, /@click="openPriceApproval\(row\)"/)
  assert.match(page, /@click\.stop="openStatement\(item\)"/)
})

test('总经理 ERP 审批详情消费通用流程与明细契约', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /approvalDetailWidget/)
  assert.match(page, /approvalWorkflowRows/)
  assert.match(page, /approvalBusinessDetailSections/)
  assert.match(page, />流程名称</)
  assert.match(page, />当前节点</)
  assert.match(page, />发起人</)
  assert.match(page, />发起时间</)
  assert.match(page, />审批流程</)
  assert.match(page, /v-for="\(section, sectionIndex\) in erpApprovalDetailSections"/)
  assert.match(page, /v-if="canRejectErpApproval"/)
  assert.match(page, /v-if="canApproveErpApproval"/)
  assert.match(page, /Promise\.allSettled\(\[loadPriceApprovalInbox\(\), loadRoleQueueTodo\(\)\]\)/)
})
