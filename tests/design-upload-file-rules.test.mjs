import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const rulesSource = readFileSync(new URL('../pages/design/utils/designUploadFileRules.js', import.meta.url), 'utf8')
const rules = await import(`data:text/javascript;base64,${Buffer.from(rulesSource).toString('base64')}`)
const standalonePage = readFileSync(new URL('../pages/design/upload/index.vue', import.meta.url), 'utf8')
const designerPage = readFileSync(new URL('../pages/design/aiConversation/index.vue', import.meta.url), 'utf8')
const managerPage = readFileSync(new URL('../pages/design/managerAiConversation/index.vue', import.meta.url), 'utf8')
const managerApis = [
  readFileSync(new URL('../api/design/managerAiConversation.js', import.meta.url), 'utf8'),
  readFileSync(new URL('../pages/design/api/design/managerAiConversation.js', import.meta.url), 'utf8')
]

test('design upload file rules cover the four backend-supported file categories', () => {
  for (const sheetType of ['hardware', 'steel']) {
    assert.equal(rules.designUploadFileValidationReason(sheetType, 'M250238-P4-五金料单.xlsx'), '')
    assert.equal(rules.designUploadFileValidationReason(sheetType, 'M250238-P4-钢料单.CSV'), '')
    assert.equal(rules.designUploadFileValidationReason(sheetType, 'M250238-P4-料单.pdf'), 'extension')
    assert.equal(rules.designUploadFileValidationReason(sheetType, '料单.xlsx'), 'filename')
  }
  assert.equal(rules.designUploadFileValidationReason('stock_prepare', '备料清单.xlsx'), '')
  assert.equal(rules.designUploadFileValidationReason('stock_prepare', '任意名称.csv'), '')
  assert.equal(rules.designUploadFileValidationReason('stock_prepare', '备料清单.pdf'), 'extension')
  assert.equal(rules.designUploadFileValidationReason('mold_repair', 'M250238-P4-修改.dxf'), '')
  assert.equal(rules.designUploadFileValidationReason('mold_repair', 'E26-0010-P1.dxf'), '')
  assert.equal(rules.designUploadFileValidationReason('mold_repair', '修改图纸.dxf'), '')
  assert.equal(rules.designUploadFileValidationReason('mold_repair', 'M250238-P4-修改.xlsx'), 'extension')
  assert.equal(rules.isDesignUploadFileNameValid('hardware', 'M250238-P4-五金料单.xlsx'), true)
  assert.equal(rules.isDesignUploadFileNameValid('stock_prepare', '备料.xlsx'), true)
})

test('mobile pages expose four standalone categories and three workbench table categories', () => {
  const optionBlock = standalonePage.match(/const sheetTypeOptions = \[([\s\S]*?)\n\]/)?.[1] || ''
  assert.deepEqual(
    [...optionBlock.matchAll(/value: '([^']+)'/g)].map((match) => match[1]),
    ['hardware', 'steel', 'stock_prepare', 'mold_repair']
  )
  assert.doesNotMatch(optionBlock, /other/)

  for (const page of [designerPage, managerPage]) {
    assert.match(page, /designUploadFileValidationReason\(sheetType, file\.name\)/)
    assert.match(page, /extensions: sheetType === 'mold_repair' \? \['\.dxf'\] : \['\.xls', '\.xlsx', '\.csv'\]/)
    assert.doesNotMatch(page, /value: 'other'/)
  }
  assert.match(designerPage, /stock_prepare/)
  assert.match(standalonePage, /stock_prepare/)
})

test('stock prepare keeps the repair contract and dedicated approval process', () => {
  assert.match(designerPage, /design_stock_prepare_approval/)
  assert.match(designerPage, /const stockPrepare = isStockPrepareSheetType\(/)
  assert.match(designerPage, /moldCode: stockPrepare \? ''/)
  assert.match(designerPage, /purchaseReason: stockPrepare \|\|/)
  assert.match(designerPage, /designOrderType = stockPrepare\s*\? 'repair_other'/)

  assert.match(standalonePage, /design_stock_prepare_approval/)
  assert.match(standalonePage, /const isStockPrepare = isStockPrepareSheetType\(/)
  assert.match(standalonePage, /moldCode: isStockPrepare \? ''/)
  assert.match(standalonePage, /designOrderType: isStockPrepare \? 'repair_other'/)
  assert.match(standalonePage, /purchaseReason: isStockPrepare \? ''/)
})

test('manager repair uploads force the repair business contract in both API bundles', () => {
  for (const source of managerApis) {
    assert.match(source, /const requestedBusinessType = hasText\(options\.businessType\)/)
    assert.match(source, /const businessType = \['mold_repair', 'stock_prepare'\]\.includes\(sheetType\) \? 'repair_other' : requestedBusinessType/)
    assert.match(source, /return \{\s*\.\.\.options,\s*sheetType,\s*businessType,\s*designOrderType,\s*designOrderSubType\s*\}/)
  }
  assert.match(managerPage, /function prepareRepairUpload\(\)\s*\{\s*designBusinessType\.value = 'repair_other'/)
})
