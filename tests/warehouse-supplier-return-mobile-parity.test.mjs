import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/warehouse/aiConversation/index.vue', import.meta.url), 'utf8')

test('仓库供应商退货待办按 Web 的专用任务类型展示', () => {
  assert.match(page, /function isWarehouseSupplierReturnTask/)
  assert.match(page, /warehouse_supplier_return_pending/)
  assert.match(page, /供应商异常待退货：/)
  assert.match(page, /return '待办理退货'/)
  for (const label of ['入库单', '模具号', '供应商', '待退数量']) {
    assert.match(page, new RegExp(`label: '${label}'`), `缺少 ${label} 字段`)
  }
})

test('仓库供应商退货待办在当前工作台办理，且不走入库确认', () => {
  assert.match(page, /function openSupplierReturnTask/)
  assert.match(page, /办理退货/)
  assert.match(page, /materialIOApi\.getSupplierReturnSummary\(inboundId\)/)
  assert.match(page, /materialIOApi\.createSupplierReturn\(inboundId/)
  assert.match(page, /确认供应商实物退货/)
  assert.match(page, /确认实物退货/)
  assert.match(page, /const supplierReturnCanSubmit = computed/)
  assert.match(page, /supplierReturnInventoryVerified\.value = true/)
  assert.match(page, /:disabled="!supplierReturnCanSubmit"/)
  const submitGuard = page.slice(page.indexOf('function canSubmitWarehouseTask'), page.indexOf('\nfunction toggleWarehouseOutsourceGroup'))
  assert.match(submitGuard, /if \(kind === 'supplierReturn'\) return false/)
})

test('实物退货提交受可退库存与件数约束', () => {
  assert.match(page, /const maxQty = pendingQty > 0 && returnableQty > 0 \? Math\.min\(pendingQty, returnableQty\)/)
  assert.match(page, /row\.quantity > row\.maxQty/)
  assert.match(page, /row\.unit === '件' && !Number\.isInteger\(row\.quantity\)/)
  assert.match(page, /reason, remark: compactText\(supplierReturnRemark\.value\)/)
})
