import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/warehouse/aiConversation/index.vue', import.meta.url), 'utf8')
const rootApi = readFileSync(new URL('../api/warehouse/aiConversation.js', import.meta.url), 'utf8')
const packageApi = readFileSync(new URL('../pages/warehouse/api/warehouse/aiConversation.js', import.meta.url), 'utf8')

test('原材料入库合并嵌套仓库载荷且保留采购单和明细', () => {
  assert.match(page, /const \{ warehouse, \.\.\.rootPayload \} = payload/)
  assert.match(page, /return \{ \.\.\.rootPayload, \.\.\.warehousePayload \}/)
  assert.match(page, /Role-queue records may keep warehouse fields/)
})

test('原材料供应商发货任务沿用标准入库识别和五列入库明细', () => {
  assert.match(page, /\['purchase_supplier_delivery', 'supplier_delivery', 'purchase_delivery'\]\.includes\(sourceType\)/)
  assert.match(page, /\['raw_material', 'hardware', 'finished_product'\]\.includes\(inboundType\)/)
  assert.match(page, /if \(isPurchaseSupplierInboundTask\(task\)\) return 'supplierInbound'/)
  assert.match(page, /<text>剩余可入库<\/text>/)
  assert.match(page, /<text>入库状态<\/text>/)
})

test('原材料入库弹窗不展示入库目标和仓库选择，但仍由 ERP 自动匹配仓库', () => {
  assert.match(page, /needsInboundWarehouseSelection\(activeWarehouseTask\) && !isRawMaterialInboundTask\(activeWarehouseTask\)/)
  assert.match(page, /options\.find\(\(row\) => row\.warehouseName === '物料库'\)/)
})

test('原材料入库明细与 Web 一样支持重量确认和公差判断', () => {
  for (const label of ['理论总重量', '实际总重量', '总重量(KG)', '实际入库重量(KG)', '公差范围', '重量判断']) {
    assert.ok(page.includes(label), `缺少 ${label}`)
  }
  assert.match(page, /function rawInboundWeightMismatch/)
  assert.match(page, /rawInboundDetailRowsForSubmit\(task\)/)
  assert.match(page, /实际入库重量必须是大于等于 0 的数字/)
  assert.match(page, /function rawInboundActualWeightPlaceholder/)
  assert.match(page, /:placeholder="rawInboundActualWeightPlaceholder\(row\)"/)
})

test('原材料入库明细使用移动端分行布局，不依赖九列桌面的横向滚动', () => {
  for (const label of ['规格', '模具号', '理论重量', '实际入库重量(KG)', '公差范围', '重量判断']) {
    assert.ok(page.includes(label), `缺少移动端字段 ${label}`)
  }
  assert.match(page, /class="raw-inbound-mobile-list"/)
  assert.match(page, /\.raw-inbound-table-scroll \{ display:none;/)
  assert.match(page, /@media screen and \(min-width: 768px\)/)
})

test('原材料入库不能被采购供应商入库的通用条件隐藏', () => {
  assert.match(
    page,
    /v-if="!isPurchaseSupplierInboundTask\(activeWarehouseTask\) \|\| isRawMaterialInboundTask\(activeWarehouseTask\)" class="warehouse-dialog-section"/
  )
  assert.match(page, /v-if="isRawMaterialInboundTask\(activeWarehouseTask\)" class="raw-inbound-mobile-list"/)
})

test('实际入库重量通过主包和仓库分包 API 一并提交', () => {
  for (const api of [rootApi, packageApi]) {
    assert.match(api, /actualWeight: firstValue\(row, 'actualWeight', 'actual_weight'\)/)
    assert.match(api, /weightToleranceMinusPercent/)
  }
})
