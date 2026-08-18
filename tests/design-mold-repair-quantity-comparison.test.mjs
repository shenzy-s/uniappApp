import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const uploadPage = readFileSync(resolve('pages/design/upload/index.vue'), 'utf8')

test('修图改图结果展示图纸、核算清单和实际采购订单三类数量', () => {
  for (const label of ['数量对比', '图纸数量', '核算清单数量', '实际采购订单']) {
    assert.match(uploadPage, new RegExp(label), `缺少数量对比字段：${label}`)
  }
  assert.match(uploadPage, /repairQuantityComparisonStatus\(item\)/)
  assert.match(uploadPage, /repairCostSheetQuantityText\(item\)/)
})

test('核算清单数量只读取明确字段，缺失时显示待同步', () => {
  for (const field of ['costSheetQty', 'cost_sheet_qty', 'costSheetQuantity', 'cost_sheet_quantity']) {
    assert.match(uploadPage, new RegExp(`['"]${field}['"]`), `未兼容核算清单数量字段：${field}`)
  }
  assert.match(uploadPage, /return value === '' \? '待同步' : numberText\(value\)/)
  assert.doesNotMatch(uploadPage, /requiredQty/, '不能把后端 requiredQty 当作核算清单数量')
})

test('数量确认后继续合并后端返回的数量对比结果', () => {
  assert.match(uploadPage, /const comparison = repairSection\(payload, 'quantityComparison', 'quantity_comparison'\)/)
  assert.match(uploadPage, /item\.quantityComparison = \{ \.\.\.repairSection\(item, 'quantityComparison', 'quantity_comparison'\), \.\.\.comparison \}/)
})
