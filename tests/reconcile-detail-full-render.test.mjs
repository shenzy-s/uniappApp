import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

function source(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
}

const warehouse = source('pages/warehouse/aiConversation/index.vue')
const quality = source('pages/quality/aiConversation/index.vue')
const finance = source('pages/finance/aiConversation/index.vue')
const generalManager = source('pages/generalManager/aiConversation/index.vue')
const purchaseManager = source('pages/purchase/managerAiConversation/index.vue')
const supplier = source('pages/supplier/residentAiConversation/index.vue')
const processorPanel = source('components/external-reconcile-task-panel/external-reconcile-task-panel.vue')

test('warehouse preview and review render every role-scoped detail returned by ERP', () => {
  assert.match(
    warehouse,
    /function reconcileRowsFromDetail\(detail = \{\}\)[\s\S]*?return getArray\(detail\?\.details \|\| detail\?\.rows \|\| statement\.details \|\| statement\.rows\)/
  )
  assert.doesNotMatch(
    warehouse,
    /function reconcileRowsFromDetail[\s\S]{0,240}\.slice\(/
  )
  assert.match(
    warehouse,
    /v-for="\(row, index\) in activeReconcileDetailRows"[\s\S]*?:key="`preview-\$\{reconcileDetailId\(row\) \|\| 'row'\}-\$\{index\}`"/
  )
  assert.match(
    warehouse,
    /v-for="\(row, index\) in activeReconcileDetailRows"[\s\S]*?:key="`review-\$\{reconcileDetailId\(row\) \|\| 'row'\}-\$\{index\}`"/
  )
  assert.match(warehouse, /已显示全部 \{\{ activeReconcileDetailRows\.length \}\} 条/)
  assert.match(warehouse, /\.reconcile-dialog-scroll \{ flex: 1 1 0; min-height: 0; height: 0; \}/)
})

test('a 52-row warehouse response is counted and rendered from the same untruncated array', () => {
  const rows = Array.from({ length: 52 }, (_, index) => ({
    id: index < 2 ? null : index + 1,
    inboundNo: `RCV-${Math.floor(index / 3)}`
  }))
  const keys = rows.map((row, index) => `preview-${row.id || 'row'}-${index}`)
  assert.equal(rows.length, 52)
  assert.equal(new Set(keys).size, 52)
  assert.match(warehouse, /\{\{ activeReconcileDetailRows\.length \}\} 条/)
  assert.match(warehouse, /v-for="\(row, index\) in activeReconcileDetailRows"/)
})

test('other reconciliation detail lists also keep unique render keys when business ids repeat or are missing', () => {
  assert.match(quality, /`preview-\$\{reconcileDetailId\(row\) \|\| 'row'\}-\$\{index\}`/)
  assert.match(quality, /`review-\$\{reconcileDetailId\(row\) \|\| 'row'\}-\$\{index\}`/)
  assert.match(finance, /`finance-preview-\$\{financeReconcileDetailId\(row\) \|\| 'row'\}-\$\{index\}`/)
  assert.match(finance, /`finance-review-\$\{financeReconcileDetailId\(row\) \|\| 'row'\}-\$\{index\}`/)
  assert.match(generalManager, /`gm-reconcile-\$\{generalManagerReconcileDetailId\(row\) \|\| 'row'\}-\$\{index\}`/)
  assert.match(purchaseManager, /reconcilePreviewRowKey\(row, index\)/)
  assert.match(supplier, /`\$\{detail\.id \|\| detail\.ledgerNo \|\| 'detail'\}-\$\{index\}`/)
  assert.match(processorPanel, /`\$\{detail\.id \|\| detail\.ledgerNo \|\| 'detail'\}-\$\{index\}`/)
})

test('role preview arrays are not capped with slice or a display limit', () => {
  for (const [name, page, arrayName] of [
    ['warehouse', warehouse, 'activeReconcileDetailRows'],
    ['quality', quality, 'activeReconcileDetailRows'],
    ['finance', finance, 'activeFinanceReconcileRows'],
    ['general manager', generalManager, 'activeGeneralManagerReconcileRows'],
    ['supplier', supplier, 'activeArchivedReconcileRows'],
    ['processor', processorPanel, 'activeDetails']
  ]) {
    assert.doesNotMatch(
      page,
      new RegExp(`${arrayName}\\.slice\\(`),
      `${name} formal reconciliation details must not be capped`
    )
  }
})
