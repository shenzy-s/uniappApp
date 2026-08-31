import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/purchase/managerAiConversation/index.vue', import.meta.url), 'utf8')

test('purchase manager active and archived cards display the authoritative final amount', () => {
  assert.match(page, /formatReconcileAmount\(reconcileStatusDisplayAmount\(item\), 'CNY'\)/)
  assert.doesNotMatch(page, /formatReconcileAmount\(item\.amountWithTax, 'CNY'\)/)
  assert.match(page, /finalInvoiceAmount:\s*statement\.finalInvoiceAmount\s*\?\?\s*statement\.final_invoice_amount/)
  assert.match(page, /invoiceAmount:\s*statement\.invoiceAmount\s*\?\?\s*statement\.invoice_amount/)
  assert.match(page, /function reconcileStatusDisplayAmount[\s\S]*?return reconcileStatementSettlementAmount\(statement\)/)
  assert.doesNotMatch(page, /statement\.archived\s*\?\s*reconcileStatementSettlementAmount/)
})

test('purchase manager final amount keeps zero invoices and falls back to the ERP formula', () => {
  const resolverSource = page.match(/function reconcileStatementSettlementAmount\(statement = \{\}\) \{[\s\S]*?\n\}/)?.[0] || ''
  assert.match(resolverSource, /invoiceAmount !== undefined && invoiceAmount !== null && invoiceAmount !== ''/)
  const settlementAmount = Function(`${resolverSource}; return reconcileStatementSettlementAmount`)()
  assert.equal(settlementAmount({ amountWithTax: 100, finalInvoiceAmount: 91, invoiceAmount: 92 }), 91)
  assert.equal(settlementAmount({ amountWithTax: 100, adjustmentAmount: 5, roundingAmount: 1, invoiceAmount: 0 }), 0)
  assert.equal(settlementAmount({ amountWithTax: 100, adjustmentAmount: 5, roundingAmount: 1 }), 94)
  assert.equal(settlementAmount({ amount_with_tax: 80, adjustment_amount: 2, rounding_amount: 0 }), 78)
})
