import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('总经理审批工具、价格审批任务与对账任务按 Web 规则分流', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /function isApprovalWorkbenchCoveredTask/)
  assert.match(page, /domain === 'reconcile'\) return false/)
  assert.match(page, /taskType\.includes\('approval'\)/)
  assert.match(page, /\['purchase_price_approval', 'outsource_order', 'design_order'\]\.includes\(businessType\)/)
  assert.match(page, /function isErpPriceApprovalRoleTask/)
  assert.match(page, /activeTasks: directActive\.filter\(isActiveFinanceTask\)\.filter\(isGeneralManagerVisibleTask\)/)
  assert.match(page, /@click="openPriceApproval\(row\)"/)
  assert.match(page, /v-if="isErpPriceApprovalRoleTask\(item\)"/)
  assert.match(page, /@click="openPriceApproval\(item\)"/)
  assert.match(page, /@click\.stop="openStatement\(item\)"/)
})

test('总经理 ERP 审批详情消费通用流程与明细契约', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /approvalDetailWidget/)
  assert.match(page, /approvalWorkflowRows/)
  assert.match(page, /approvalBusinessDetailSections/)
  assert.match(page, /if \(payload\.task \|\| payload\.detailWidget \|\| payload\.interaction \|\| payload\.selected\) return payload/)
  assert.match(page, /normalizeApprovalDetailActions/)
  assert.match(page, /values\.rejectSupported === true/)
  assert.match(page, /normalizeList\(actionField\?\.options\)/)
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

test('总经理委外下单审批不会被强制路由成价格审批', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /function approvalBusinessTypeFromRow/)
  assert.match(page, /function approvalRequestId/)
  assert.match(page, /businessType === 'purchase_price_approval'\s*&& sourceMode === PRICE_APPROVAL_TODO_SOURCE_MODE/)
  assert.match(page, /requestId: approvalRequestId\(row\)/)
  assert.match(page, /sourceMode: sourceMode \|\| 'workflow'/)
  assert.match(page, /businessType,\s*processCode: approvalProcessCode\(row\)/)
  assert.match(page, /const selectedIdentity = buildPriceApprovalDetailPayload\(selectedPriceApproval\.value\)/)
  assert.match(page, /businessType: firstText\(detail\.businessType, selectedIdentity\.businessType\)/)
  assert.doesNotMatch(page, /profile: 'general_manager_price'/)
})
