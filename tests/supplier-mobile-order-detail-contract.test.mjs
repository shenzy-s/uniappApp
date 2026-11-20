import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const orderDetail = readFileSync(new URL('../pages/supplier/order/detail.vue', import.meta.url), 'utf8')
const acceptanceSheet = readFileSync(new URL('../pages/supplier/components/supplier-order-acceptance-sheet/supplier-order-acceptance-sheet.vue', import.meta.url), 'utf8')
const supplierAi = readFileSync(new URL('../pages/supplier/residentAiConversation/index.vue', import.meta.url), 'utf8')

test('供应商移动端订单详情同步网页端报价和接单价字段', () => {
  assert.match(orderDetail, /priceDisplayMode\(detailForm\.value\) === 'quote_and_order_price'/)
  assert.match(orderDetail, /supplierQuotedUnitPrice:\s*item\.supplierQuotedUnitPrice \?\? item\.supplier_quoted_unit_price/)
  assert.match(orderDetail, /unitPrice:\s*item\.unitPrice \?\? item\.unit_price \?\? item\.price/)
  assert.match(orderDetail, /v-if="showQuoteAndOrderPrices"[\s\S]*?报价[\s\S]*?showQuoteAndOrderPrices \? '接单价' : '单价'/)
  assert.match(orderDetail, /已入库数量[\s\S]*?单位[\s\S]*?小计[\s\S]*?预览[\s\S]*?下载/)
  assert.match(orderDetail, /采购方[\s\S]*?来源申请[\s\S]*?回复截止[\s\S]*?订单交期[\s\S]*?报价口径[\s\S]*?税率/)
})

test('查看订单明细弹窗展示完整料单并按价格模式切换列', () => {
  assert.match(supplierAi, /:readonly="activeSupplierOrderReadonly"/)
  assert.match(acceptanceSheet, /readonly \? '订单明细' : '确认接单'/)
  assert.match(acceptanceSheet, /const showQuoteAndOrderPrices = computed\(\(\) => priceDisplayMode\(props\.order\) === 'quote_and_order_price'\)/)
  assert.match(acceptanceSheet, /<text v-if="showQuoteAndOrderPrices">报价<\/text>[\s\S]*?showQuoteAndOrderPrices \? '接单价' : '单价'/)
  assert.match(acceptanceSheet, /物料号[\s\S]*?物料名称[\s\S]*?规格\/型号[\s\S]*?材质[\s\S]*?已入库数量[\s\S]*?单位[\s\S]*?数量[\s\S]*?小计[\s\S]*?图纸/)
  assert.match(acceptanceSheet, /readonlyTableRowStyle[\s\S]*?gridTemplateColumns[\s\S]*?showQuoteAndOrderPrices\.value/)
  assert.match(acceptanceSheet, /receiveAddress:\s*receiveAddress\.value/)
})

test('供应商移动端接单和发货默认回填收货地址', () => {
  assert.match(acceptanceSheet, /const DEFAULT_RECEIVE_ADDRESS = '青岛城阳区政府'/)
  assert.match(acceptanceSheet, /function orderReceiveAddress\(order = \{\}\)[\s\S]*?payload\.receiveAddress[\s\S]*?nestedOrder\.receiveAddress[\s\S]*?nestedPayload\.receiveAddress[\s\S]*?DEFAULT_RECEIVE_ADDRESS/)
  assert.match(acceptanceSheet, /receiveAddress\.value = orderReceiveAddress\(props\.order\)/)
  assert.match(supplierAi, /const DEFAULT_RECEIVE_ADDRESS = '青岛城阳区政府'/)
  assert.match(supplierAi, /const processForm = ref\(\{ logisticsNo: '', expectedArrivalTime: '', remark: '', receiverAddress: '' \}\)/)
  assert.match(supplierAi, /<text>本次收货地址<\/text>[\s\S]*?v-model="processForm\.receiverAddress"/)
  assert.match(supplierAi, /function processOrderReceiveAddress\(order = \{\}\)[\s\S]*?payload\.receiveAddress[\s\S]*?nestedOrder\.receiveAddress[\s\S]*?nestedPayload\.receiveAddress/)
  assert.match(supplierAi, /function syncProcessReceiverAddress\(\)[\s\S]*?processSelectedDestination\.value\?\.receiverAddress[\s\S]*?processAvailableDetails\.value\[0\]\?\.receiverAddress[\s\S]*?processOrderReceiveAddress\(processOrder\.value\)[\s\S]*?DEFAULT_RECEIVE_ADDRESS/)
  assert.match(supplierAi, /listAvailableDeliveryDestinations\(\{ orderId: erpOrderId, limit: 500 \}\)/)
  assert.match(supplierAi, /receiverAddress:\s*trimText\(processForm\.value\.receiverAddress\) \|\| destination\.receiverAddress/)
})

test('供应商AI订单中心和订单处理弹窗同步订单明细价格列', () => {
  assert.match(supplierAi, /orderPricingModeIsQuoteAndOrder\(order\)[\s\S]*?报价[\s\S]*?orderPricingModeIsQuoteAndOrder\(order\) \? '接单价' : '单价'/)
  assert.match(supplierAi, /processShowQuoteAndOrderPrices[\s\S]*?报价[\s\S]*?processShowQuoteAndOrderPrices \? '接单价' : '单价'/)
  assert.match(supplierAi, /function detailSupplierQuotedUnitPrice\(detail = \{\}\)[\s\S]*?supplierQuotedUnitPrice[\s\S]*?supplier_quoted_unit_price/)
  assert.match(supplierAi, /function detailUnitPrice\(detail = \{\}\)[\s\S]*?unitPrice[\s\S]*?unit_price[\s\S]*?price/)
  assert.match(supplierAi, /function orderDetailRowStyle\(order = \{\}\)[\s\S]*?orderPricingModeIsQuoteAndOrder\(order\)/)
  assert.match(supplierAi, /receiveAddress:\s*payload\.receiveAddress/)
})
