import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const pageSource = readFileSync(new URL('../pages/design/managerAiConversation/index.vue', import.meta.url), 'utf8')
const apiSources = [
  readFileSync(new URL('../api/design/managerAiConversation.js', import.meta.url), 'utf8'),
  readFileSync(new URL('../pages/design/api/design/managerAiConversation.js', import.meta.url), 'utf8')
]

test('design manager exposes stock prepare upload in both composers', () => {
  assert.equal((pageSource.match(/changeDesignSheetType\('stock_prepare'\)/g) || []).length, 2)
  assert.match(pageSource, /:disabled="isStockPrepareSheetType\(designSheetType\)"/)
  assert.match(pageSource, /const sheetTypeLabel = computed\(\(\) => \{[\s\S]*stock_prepare: '备料'/)
})

test('design manager treats stock prepare as a steel-like preview without drawings or idle columns', () => {
  assert.match(pageSource, /function isStockPrepareSheetType\(value = ''\)/)
  assert.match(pageSource, /function isSteelLikeSheetType\(value = ''\)/)
  assert.match(pageSource, /isSteelLikeSheetType\(designImportSheetType\(message\.interaction\)\)/)
  assert.match(pageSource, /!isStockPrepareSheetType\(designImportSheetType\(message\.interaction\)\)[\s\S]*查看图纸/)
  assert.match(pageSource, /const idleColumns = stockPrepare\s*\n\s*\? \[\]/)
})

test('design manager sends stock prepare reprice and approval contracts', () => {
  assert.match(pageSource, /const sheetType = isStockPrepareSheetType\(designImportSheetType\(targetInteraction\)\) \? 'stock_prepare' : 'steel'/)
  assert.match(pageSource, /moldCode: sheetType === 'stock_prepare' \? null/)
  assert.match(pageSource, /sheetType: stockPrepare \? 'stock_prepare'/)
  assert.match(pageSource, /moldCode: stockPrepare \? ''/)
  assert.match(pageSource, /resolveDesignApprovalProcessCode\(designOrderType, 'stock_prepare'\)/)
  assert.match(pageSource, /design_stock_prepare_approval/)
})

test('both design manager API bundles force stock prepare to the repair contract', () => {
  for (const source of apiSources) {
    assert.match(source, /const businessType = \['mold_repair', 'stock_prepare'\]\.includes\(sheetType\) \? 'repair_other' : requestedBusinessType/)
  }
})
