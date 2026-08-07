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

test('mobile supplier inbound matches Web supplier delivery selection', () => {
  const api = read('pages/material-inbound/api/warehouse/materialIO.js')
  const sharedApi = read('api/warehouse/materialIO.js')
  const page = read('pages/material-inbound/index.vue')
  const purchaseSection = page.slice(page.indexOf('<template v-else>'), page.indexOf('<view class="field-row">'))
  const supplierFieldIndex = purchaseSection.indexOf('{{ partnerLabel }}')
  const deliveryFieldIndex = purchaseSection.lastIndexOf('{{ deliveryLabel }}')
  assert.ok(supplierFieldIndex >= 0)
  assert.ok(deliveryFieldIndex > supplierFieldIndex)
  assert.match(api, /http\.get\('\/material\/mobile\/supplier-deliveries', params\)/)
  assert.match(api, /http\.get\(`\/material\/mobile\/supplier-deliveries\/\$\{deliveryId\}`\)/)
  assert.doesNotMatch(api, /purchase-inbound-orders|purchase-inbound-details/)
  assert.doesNotMatch(sharedApi, /purchase-inbound-orders|purchase-inbound-details/)
  assert.doesNotMatch(page, /orderPopup|loadPurchaseInboundOrders|loadPurchaseInboundDetails/)
  assert.match(page, /async function selectSupplier\(partner\)[\s\S]*await loadSupplierDeliveries\(true\)/)
  assert.match(page, /if \(!inboundForm\.deliveryId\)[\s\S]*请选择\$\{deliveryLabel\.value\}/)
  assert.match(page, /item\.supplierDeliveryDetailId == null \|\| item\.orderDetailId == null/)
  assert.match(page, /supplier_delivery_detail_id \?\? item\.id \?\? null/)
  assert.match(page, /const missingSourceDetail = inboundDetails\.value\.find/)
  assert.match(page, /missingSourceDetail\.materialName[\s\S]*缺少发货明细来源/)
  assert.match(page, /const invalidQuantityDetail = inboundDetails\.value\.find/)
  assert.match(page, /invalidQuantityDetail\.materialName[\s\S]*入库数量/)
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
