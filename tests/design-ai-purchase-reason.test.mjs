import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const pages = [
  readFileSync(new URL('../pages/design/aiConversation/index.vue', import.meta.url), 'utf8'),
  readFileSync(new URL('../pages/design/managerAiConversation/index.vue', import.meta.url), 'utf8')
]

const purchaseReasonValues = [
  'customer_change',
  'design_abnormal',
  'machining_abnormal',
  'assembly_abnormal',
  'trial_mold_abnormal',
  'outsourcing_abnormal',
  'process_improvement',
  'other_abnormal'
]

test('AI design import requires and submits a purchase reason for repair flows', () => {
  for (const page of pages) {
    assert.match(page, /designImportPurchaseReasonOptions/, 'AI approval popup should expose purchase reason options')
    assert.match(page, /activeDesignApprovalType !== 'new_model'[\s\S]*请购原因/, 'repair approval should show the required reason field')
    for (const value of purchaseReasonValues) {
      assert.match(page, new RegExp(value), `missing purchase reason option: ${value}`)
    }
    assert.match(
      page,
      /purchaseReason:\s*(?:stockPrepare \|\| )?designOrderType === 'new_model' \? '' : designImportPurchaseReason\.value\.trim\(\)/,
      'AI confirmation should send the canonical purchaseReason field'
    )
    assert.match(
      page,
      /effectiveDesignImportErpType\(interaction\) === 'repair_other'[\s\S]*请先选择请购原因/,
      'repair approval should block submission without a purchase reason'
    )
  }
})
