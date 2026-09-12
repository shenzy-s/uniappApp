import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')

test('采购工作台优先使用批次模具号，并隐藏重复的基础模具父级', () => {
  assert.match(page, /function workbenchIsBatchMoldLabel\(value\)/)
  assert.match(page, /function workbenchMoldBaseLabel\(value\)/)
  assert.match(page, /const candidates = workbenchMoldCandidates\(row\)/)
  assert.match(page, /candidates\.find\(workbenchIsBatchMoldLabel\)/)
  assert.match(page, /const batchLabelsByBase = new Map\(\)/)
  assert.match(page, /if \(batchLabels\?\.size === 1\) \{\s*groupLabel = Array\.from\(batchLabels\)\[0\]/)
  assert.match(page, /else if \(batchBases\.has\(base\)\) \{\s*return/)
})

test('普通采购第二层和第三层展示类型交期并把状态放在右侧', () => {
  assert.match(page, /class="workbench-level-main"/)
  assert.match(page, /采购类型 \{\{ row\.workbenchTypeLabel \|\| workbenchRowType\(row\) \}\}/)
  assert.match(page, /交期 \{\{ workbenchRowDeliveryDate\(row\) \}\}/)
  assert.match(page, /class="workbench-execution-title"/)
  assert.match(page, /@click="openNormalPurchaseOrder\(purchaseOrder, row\)"/)
  assert.match(page, /采购类型 \{\{ workbenchRowType\(purchaseOrder\) \}\}/)
  assert.match(page, /交期 \{\{ workbenchRowDeliveryDate\(purchaseOrder\) \}\}/)
  assert.doesNotMatch(page, /@click="toggleTodoDetails\(purchaseOrder\)"/)
  assert.match(page, /<normal-purchase-order-status-sheet/)
  assert.match(page, /function workbenchRowDeliveryDate\(row = \{\}\)/)
  assert.match(page, /\.workbench-row > \.status-pill,[\s\S]*?\.workbench-execution-row > \.status-pill/)
})
