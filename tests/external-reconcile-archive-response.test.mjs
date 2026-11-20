import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

function source(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8')
}

const processorApis = [
  source('../api/processor/aiConversation.js'),
  source('../pages/processor/api/processor/aiConversation.js')
]
const supplierApis = [
  source('../api/supplier/residentAiConversation.js'),
  source('../pages/supplier/api/supplier/residentAiConversation.js')
]
const processorPanel = source('../pages/processor/components/external-reconcile-task-panel/external-reconcile-task-panel.vue')
const processorPage = source('../pages/processor/aiConversation/index.vue')
const supplierPage = source('../pages/supplier/residentAiConversation/index.vue')

test('external archive queries use the same formal Agent contract as web', () => {
  for (const api of [...processorApis, ...supplierApis]) {
    assert.match(api, /\/api\/reconcile\/statements\$\{buildQuery\(\{[\s\S]*?archiveStatus:\s*'archived'[\s\S]*?pageNum:\s*1[\s\S]*?pageSize:\s*200/)
    assert.match(api, /data\.code !== undefined && Number\(data\.code\) !== 200/)
  }
})

test('external archive parsers accept every response envelope supported by web', () => {
  for (const api of [...processorApis, ...supplierApis]) {
    assert.match(api, /Array\.isArray\(response\?\.data\?\.rows\)/)
    assert.match(api, /Array\.isArray\(response\?\.data\?\.list\)/)
    assert.match(api, /Array\.isArray\(response\?\.rows\)/)
    assert.match(api, /Array\.isArray\(response\?\.list\)/)
    assert.match(api, /const rows = normalizeList\(data\)/)
    assert.match(api, /data:\s*\{ rows:\s*\[\], total:\s*0 \}/)
  }
  assert.match(processorPanel, /Array\.isArray\(value\?\.data\?\.rows\)/)
  assert.match(processorPanel, /Array\.isArray\(value\?\.data\?\.list\)/)
  assert.match(supplierPage, /Array\.isArray\(response\?\.data\?\.list\)/)
})

test('processor todo refresh also refreshes the archived statement source', () => {
  assert.match(processorPanel, /defineExpose\(\{[\s\S]*?refreshArchivedReconcileRecords:\s*loadArchivedReconcileRecords/)
  assert.match(processorPage, /<external-reconcile-task-panel[\s\S]*?ref="externalReconcilePanel"/)
  const loader = processorPage.match(/async function loadTodoPage\(\) \{[\s\S]*?\n\}/)?.[0] || ''
  assert.match(loader, /externalReconcilePanel\.value\?\.refreshArchivedReconcileRecords\?\.\(\)/)
})

test('archived reconciliation cards display the authoritative final amount', () => {
  assert.match(supplierPage, /moneyText\(reconcileStatementSettlementAmount\(item\)\)/)
  assert.doesNotMatch(supplierPage, /moneyText\(item\.amountWithTax\)/)
  assert.match(processorPanel, /money\(statementSettlementAmount\(recordItem\)\)/)
  assert.match(processorPanel, /invoiceAmount:\s*statement\.invoiceAmount\s*\?\?\s*statement\.invoice_amount/)
  assert.match(processorPanel, /function statementSettlementAmount[\s\S]*?hasNumericValue\(invoice\)[\s\S]*?return Number\(invoice\)/)
})
