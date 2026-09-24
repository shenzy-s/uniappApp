import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const page = readFileSync(resolve(root, 'pages/purchase/decision/index.vue'), 'utf8')
const api = readFileSync(resolve(root, 'pages/purchase/api/purchase/decision.js'), 'utf8')

test('mobile purchase decision exposes the Web inquiry and quote approval actions', () => {
  assert.match(page, /canSendGroupInquiry\(detail\)/)
  assert.match(page, /canSubmitHardwareQuote\(detail\)/)
  assert.match(page, /purchaseDecisionApi\.sendGroupInquiry\(detail\.groupId/)
  assert.match(page, /purchaseDecisionApi\.submitHardwareQuoteApproval\(detail\.groupId/)
  assert.match(page, /purchaseDecisionApi\.getQuoteApprovalPreview\(row\.groupId\)/)
  assert.match(page, /isPriceApprovalPending\(\)/)
  assert.match(page, /\.detail-panel \{[^}]*display:flex;[^}]*flex-direction:column;/)
  assert.match(page, /\.detail-scroll \{[^}]*flex:1;[^}]*min-height:0;[^}]*height:auto;/)
  assert.match(page, /\.detail-actions \{[^}]*display:flex;/)
})

test('mobile purchase decision uses the same Web API paths', () => {
  assert.match(api, /\/purchase\/decision\/\$\{encodeURIComponent\(groupId\)\}\/quote-approval-preview/)
  assert.match(api, /\/purchase\/decision\/\$\{encodeURIComponent\(groupId\)\}\/hardware-quote/)
  assert.match(api, /\/purchase\/decision\/\$\{encodeURIComponent\(groupId\)\}\/inquiry/)
  assert.doesNotMatch(api, /getQuoteApprovalPreview\(groupId\)[\s\S]*?function success/)
})

test('mobile purchase decision accepts nested user permissions and snake-case candidates', () => {
  assert.match(page, /resolveUserPermissionKeys\(user\)/)
  assert.match(page, /item\.quote_status/)
  assert.match(page, /item\.supplier_id/)
})
