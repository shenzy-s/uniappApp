import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

test('移动端入库确认提供与 Web 端一致的三个业务入口', () => {
  const source = read('pages/material-inbound/recent.vue')
  assert.match(source, /\/pages\/material-inbound\/index\?mode=supplier/)
  assert.match(source, /\/pages\/material-inbound\/index\?mode=processor/)
  assert.match(source, /\/pages\/material-inbound\/modify-delivery/)
  assert.match(source, /material:inbound:modifyDelivery/)
})

test('mobile purchase inbound selects purchase order before supplier and accepts order details', () => {
  const page = read('pages/material-inbound/index.vue')
  const orderFieldIndex = page.indexOf('请选择采购订单')
  const supplierFieldIndex = page.indexOf('请先选择采购订单')
  assert.ok(orderFieldIndex >= 0)
  assert.ok(supplierFieldIndex > orderFieldIndex)
  assert.match(page, /async function selectOrder\(order\)[\s\S]*inboundForm\.partnerId = order\?\.partnerId/)
  assert.match(page, /async function selectOrder\(order\)[\s\S]*await loadPurchaseInboundDetails\(true\)/)
  assert.match(page, /toast\.showToast\('供应商由采购订单自动带出'\)/)
  assert.match(page, /inboundForm\.deliveryId[\s\S]*item\.supplierDeliveryDetailId == null \|\| item\.orderDetailId == null[\s\S]*item\.orderDetailId == null/)
})

test('加工商入库使用委外待入库接口并提交完整来源字段', () => {
  const api = read('api/warehouse/materialIO.js')
  const page = read('pages/material-inbound/index.vue')
  const draftStore = read('store/materialInboundDraft.js')
  assert.match(api, /\/entrust\/arrival-confirm\/inbound-pending/)
  assert.match(api, /http\.post\('\/material\/inbound'/)
  assert.match(page, /processorInboundTarget/)
  assert.match(page, /processorDeliveryId/)
  assert.match(page, /processorDeliveryDetailId/)
  assert.match(page, /outsourceOrderId/)
  assert.match(draftStore, /processorDeliveryId/)
  assert.match(draftStore, /processorDeliveryDetailId/)
  assert.match(draftStore, /normalized\.processorDeliveryDetailId/)
})

test('修改发货单使用 Web 端同一修改申请契约', () => {
  const api = read('api/warehouse/materialIO.js')
  const page = read('pages/material-inbound/modify-delivery.vue')
  assert.match(api, /\/purchase\/supplier-delivery\/modifiable-list/)
  assert.match(api, /\/modify-preview/)
  assert.match(api, /\/modify-request/)
  assert.match(page, /changeReason/)
  assert.match(page, /deliveryQty/)
  assert.match(page, /material:inbound:modifyDelivery/)
})
