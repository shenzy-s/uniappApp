import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const apiSource = readFileSync(resolve(root, 'pages/supplier/api/supplier/supplier.js'), 'utf8')
const listSource = readFileSync(resolve(root, 'pages/supplier/order/index.vue'), 'utf8')
const detailSource = readFileSync(resolve(root, 'pages/supplier/order/detail.vue'), 'utf8')
const itemDetailSource = readFileSync(resolve(root, 'pages/supplier/order/item-detail.vue'), 'utf8')

function loadOrderIdNormalizer() {
  const source = apiSource.match(/export function normalizeSupplierPurchaseOrderId\(value\) \{[\s\S]*?\n\}/)?.[0]
  assert.ok(source, 'supplier API should export an order ID normalizer')
  return Function(`${source.replace('export ', '')}; return normalizeSupplierPurchaseOrderId`)()
}

test('供应商复合任务标识转换为真实 ERP 采购订单 ID', () => {
  const normalize = loadOrderIdNormalizer()

  assert.equal(normalize('erp-order-supplier:687:920217'), '687')
  assert.equal(normalize('purchase-order:688'), '688')
  assert.equal(normalize('689'), '689')
  assert.equal(normalize('dispatch:77:920217'), '')
})

test('供应商订单列表、详情和操作统一使用真实订单 ID', () => {
  assert.match(apiSource, /supplierPurchaseOrderPath\(id/)
  assert.match(apiSource, /supplierPurchaseOrderPath\(id, '\/accept'\)/)
  assert.match(apiSource, /supplierPurchaseOrderPath\(id, '\/reject'\)/)
  assert.match(listSource, /const erpOrderId = \[/)
  assert.match(listSource, /normalizeSupplierPurchaseOrderId\(item\?\.erpOrderId \|\| item\?\.id\)/)
  assert.match(detailSource, /orderId\.value = normalizeSupplierPurchaseOrderId\(id\)/)
  assert.match(itemDetailSource, /orderId\.value = normalizeSupplierPurchaseOrderId\(options\.orderId\)/)
})
