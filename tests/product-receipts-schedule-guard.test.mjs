import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../agent/pages/product-receipts/product-receipts.vue', import.meta.url), 'utf8')

test('product receipt upload blocks real scans without a complete dispatch schedule', () => {
  assert.match(source, /function hasDispatchSchedule\(item\)/)
  assert.match(source, /if \(!item\.isTestData && !hasDispatchSchedule\(item\)\)/)
  assert.match(source, /请先补填并下达计划编号、订单编号和计划数量/)
  assert.match(source, /plannedQuantity: hasSchedule \? plannedQuantity : null/)
})

test('product receipt RK stays in its ordered field and only appears after upload', () => {
  assert.match(source, /生产订单号：\{\{ item\.orderNo/)
  assert.match(source, /生产计划单号：\{\{ item\.dispatchPlanNo/)
  assert.match(source, /入库编号：\{\{ item\.u9ReceiptNo \}\}/)
  assert.match(source, /<view>入库编号：<\/view>/)
  assert.doesNotMatch(source, /class="row-title">\{\{ item\.u9ReceiptNo/)
  assert.doesNotMatch(source, /item\.dispatchPlanNo \|\| item\.receiptNo/)
  assert.doesNotMatch(source, /U9入库单号未匹配/)
  assert.match(source, /u9MatchOrderNo: orderNo/)
  assert.match(source, /\^RK\/i\.test\(number\)/)
  assert.match(source, /\[row\.specs, row\.item_code\]/)
  assert.match(source, /plannedReceipts\.value = applyU9ReceiptData\(planned,/)
})
