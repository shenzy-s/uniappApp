import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')

test('mobile purchase quote statuses follow Web without rendering compare buttons', () => {
  assert.match(page, /return \{ label: '已报价\/待比价', tone: 'active' \}/)
  assert.match(page, /\['pending_pricing_confirm', 'pending_internal_costing'\][\s\S]*?return \{ label: '待报价', tone: 'active' \}/)
  assert.match(page, /hasAssignmentStatus\(\['published', 'quote_pending'\]\)[\s\S]*?return \{ label: '待报价', tone: 'active' \}/)
  assert.match(page, /return \{ label: '待审批', tone: 'active' \}/)
  assert.match(page, /function workbenchDisplayStatus\(row = \{\}\)[\s\S]*?appendPendingCompareStatus\(status\)/)
  assert.match(page, /return compareState\.visible && compareState\.label === '比价'/)
  assert.doesNotMatch(page, /:compare-visible=/)
  assert.doesNotMatch(page, /@compare="open(?:PriceApprovalPopup|NormalPurchaseOrderPriceApproval)/)
})
