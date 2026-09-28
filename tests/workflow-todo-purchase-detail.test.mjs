import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pageSource = readFileSync(new URL('../pages/workflow/todo/index.vue', import.meta.url), 'utf8')

test('workflow todo exposes ERP purchase details for attached-square approvals', () => {
  assert.match(pageSource, /processCode[\s\S]*design_new_model_attached_square_approval/, 'attached-square approvals should be recognized from the workflow process code')
  assert.match(pageSource, /purchaseDetailSource\.requestNo[\s\S]*purchaseDetailSource\.designExpectedDate/, 'attached-square order information should be rendered')
  assert.match(pageSource, /ERP 当前明细共 \{\{ purchaseDetailRows\.length \}\} 条/, 'the workflow detail should show the ERP material count')
  assert.match(pageSource, /@click="openPurchaseDetail"/, 'the workflow detail should provide a purchase detail entry')
  assert.match(pageSource, /<uni-popup ref="purchaseDetailPopup"/, 'purchase details should open in a mobile-friendly popup')
  assert.match(pageSource, /source\.items[\s\S]*source\.details[\s\S]*source\.materialDetails/, 'purchase detail rows should support the ERP response shapes')
})

test('workflow todo loads standard design-order material approvals from the ERP detail API', () => {
  assert.match(pageSource, /import \{ designOrderApi \} from '@\/api\/design\/order'/)
  assert.match(pageSource, /isDesignOrderMaterialApproval[\s\S]*designOrderTodoContext\.value\.isDedicatedApproval/)
  assert.match(pageSource, /await designOrderApi\.detail\(businessId\)/)
  assert.match(pageSource, /await loadPurchaseApprovalDetail\(\)/)
  assert.match(pageSource, /purchaseDetailError\.value = error\?\.message \|\| 'ERP 权威采购明细读取失败，请重试'/)
})
