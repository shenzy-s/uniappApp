import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/purchase/managerAiConversation/index.vue', import.meta.url), 'utf8')

test('purchase manager archived cards display the authoritative final amount', () => {
  assert.match(page, /formatReconcileAmount\(reconcileStatusDisplayAmount\(item\), 'CNY'\)/)
  assert.doesNotMatch(page, /formatReconcileAmount\(item\.amountWithTax, 'CNY'\)/)
  assert.match(page, /invoiceAmount:\s*statement\.invoiceAmount\s*\?\?\s*statement\.invoice_amount/)
  assert.match(page, /function reconcileStatusDisplayAmount[\s\S]*?statement\.archived\s*\?\s*reconcileStatementSettlementAmount\(statement\)\s*:\s*statement\.amountWithTax/)
})

test('purchase manager final amount keeps zero invoices and falls back to the ERP formula', () => {
  const resolverSource = page.match(/function reconcileStatementSettlementAmount\(statement = \{\}\) \{[\s\S]*?\n\}/)?.[0] || ''
  assert.match(resolverSource, /invoiceAmount !== undefined && invoiceAmount !== null && invoiceAmount !== ''/)
  const settlementAmount = Function(`${resolverSource}; return reconcileStatementSettlementAmount`)()
  assert.equal(settlementAmount({ amountWithTax: 100, adjustmentAmount: 5, roundingAmount: 1, invoiceAmount: 0 }), 0)
  assert.equal(settlementAmount({ amountWithTax: 100, adjustmentAmount: 5, roundingAmount: 1 }), 94)
  assert.equal(settlementAmount({ amount_with_tax: 80, adjustment_amount: 2, rounding_amount: 0 }), 78)
})
