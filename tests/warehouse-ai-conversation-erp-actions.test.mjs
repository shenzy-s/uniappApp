import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

test('仓库待办汇总在移动端保持一行三列', () => {
  const api = read('api/warehouse/aiConversation.js')
  const page = read('pages/warehouse/aiConversation/index.vue')
  const mobileStyles = page.slice(page.indexOf('@media screen and (max-width: 480px)'))

  assert.match(api, /role-queue\/\$\{encodeURIComponent\(role\.key\)\}\?itemLimit=200/)
  assert.match(page, /\.summary-card,\.order-stats \{[^}]*grid-template-columns: repeat\(3, 1fr\)/)
  assert.doesNotMatch(mobileStyles, /\.summary-card[^}]*grid-template-columns: 1fr/)
  assert.doesNotMatch(mobileStyles, /\.summary-card view[^}]*border-right: 0/)
})

test('仓库待办卡片默认折叠且摘要只展示模具、入库类型和业务方', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const summaryTemplate = page.slice(page.indexOf('<button class="task-summary"'), page.indexOf('<view v-if="warehouseTaskExpanded(task)"'))
  const metaFunction = page.slice(page.indexOf('function warehouseTaskMeta'), page.indexOf('function warehouseTaskExpanded'))

  assert.match(summaryTemplate, /warehouseTaskMeta\(task\)/)
  assert.doesNotMatch(summaryTemplate, /warehouseTaskTitle|warehouseTaskBadge|task-time|ERP 操作/)
  assert.match(page, /<view v-if="warehouseTaskExpanded\(task\)" class="task-expanded-body">/)
  assert.match(page, /toggleWarehouseTask\(task\)/)
  assert.match(metaFunction, /label: '模具号'/)
  assert.match(metaFunction, /label: '入库类型'/)
  assert.match(metaFunction, /label: isProcessor \? '加工商' : '供应商'/)
})

test('仓库 Agent 待办动作直接调用 ERP，不通过 Agent 写接口', () => {
  const api = read('api/warehouse/aiConversation.js')

  assert.doesNotMatch(api, /\/api\/warehouse\/actions\//)
  assert.match(api, /http\.post\([\s\S]*\/purchase\/arrival-confirm\//)
  assert.match(api, /http\.put\([\s\S]*\/material\/inbound\//)
  assert.match(api, /confirmProcessorInbound[\s\S]*registerWarehouseInbound\(buildPendingInboundPayload\(input, true\)\)/)
  assert.match(api, /confirmSupplierInbound[\s\S]*registerWarehouseInbound\(buildPendingInboundPayload\(input, false\)\)/)
  assert.match(api, /\/entrust\/material-supply\/warehouse-tasks\/confirm-shipped/)
})

test('供应商和加工商待入库统一走 ERP 标准入库单并进入待检', () => {
  const api = read('api/warehouse/aiConversation.js')

  assert.match(api, /inboundType: processor \? 3 : 1/)
  assert.match(api, /processorDeliveryDetailId/)
  assert.match(api, /supplierDeliveryDetailId/)
  assert.match(api, /orderDetailId/)
  assert.doesNotMatch(api, /batchNo:\s*firstValue\([^\n]+\)\s*\|\|\s*deliveryNo/)
  const payloadBuilder = api.slice(
    api.indexOf('function buildPendingInboundPayload'),
    api.indexOf('\nfunction normalizeState')
  )
  const inboundHeader = payloadBuilder.slice(payloadBuilder.lastIndexOf('  return {'))
  assert.doesNotMatch(inboundHeader, /^\s+(moldNo|partNo):/m)
  assert.match(api, /http\.post\('\/material\/inbound'/)
  assert.doesNotMatch(api, /entrustArrivalConfirmApi/)
})

test('待办仓库选择来自 ERP 主数据且不再硬编码成品库简称', () => {
  const api = read('api/warehouse/aiConversation.js')
  const page = read('pages/warehouse/aiConversation/index.vue')

  const payloadBuilder = api.slice(
    api.indexOf('function buildPendingInboundPayload'),
    api.indexOf('\nfunction normalizeState')
  )
  assert.match(payloadBuilder, /warehouse:\s*firstValue\(input,[\s\S]*\)\s*\|\|\s*undefined/)
  assert.doesNotMatch(payloadBuilder, /processorTarget === 'semi_finished' \? '半成品库' : '成品库'/)
  assert.match(page, /warehouseApi\.list\(\{ pageNum: 1, pageSize: 1000, status: 1 \}\)/)
  assert.match(page, /row\.defaultInventoryType === target/)
  assert.match(page, /processorInboundTarget:\s*selectedProcessorTarget\(task\)/)
  assert.match(page, /warehouse:\s*inboundWarehouse/)
})

test('工序委外允许仓库人员切换半成品或成品入库目标', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /const processorTargetOptions = \[[\s\S]*semi_finished[\s\S]*finished/)
  assert.match(page, /canChooseProcessorTarget\(task = \{\}\)[\s\S]*!taskOutsourceScopes\(task\)\.has\('part'\)/)
  assert.match(page, /@change="changeProcessorTarget\(task, \$event\)"/)
})

test('供应商入库明细展示剩余可入库和状态并阻止零余额重复入库', () => {
  const api = read('api/warehouse/aiConversation.js')
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /<text>剩余可入库<\/text>/)
  assert.match(page, /<text>入库状态<\/text>/)
  assert.match(page, /detailRemainingInboundQuantity\(row\)/)
  assert.match(page, /detailInboundStatus\(row\)/)
  assert.match(page, /warehouseTaskHasNoAvailableInbound\(task\)/)
  assert.match(page, /采购明细已被其他入库单占用，剩余可入库数量为0/)
  assert.match(page, /if \(warehouseTaskHasNoAvailableInbound\(task\)\) return '不可入库'/)
  assert.match(page, /\.detail-table\.inbound-columns \.detail-row/)

  const quantityReader = api.slice(api.indexOf('function inboundQuantity'), api.indexOf('\nfunction buildPendingInboundPayload'))
  assert.ok(quantityReader.indexOf("'pendingInboundQty'") < quantityReader.indexOf("'quantity'"))
  assert.match(quantityReader, /'remainingQuantity'/)
})

test('加工商成品待入库使用 Web 待办的发货单、明细和数量口径', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /kind === 'processorInbound'[\s\S]*payload\.deliveryNo[\s\S]*payload\.shipmentNo/)
  assert.match(page, /加工商成品待入库/)
  assert.match(page, /processorInboundPrimaryMeta\(task\)/)
  assert.match(page, /processorInboundFacts\(task\)/)
  assert.match(page, /function warehouseTaskUsesInboundColumns[\s\S]*=== 'supplierInbound'/)
  assert.match(page, /function warehouseTaskUsesInboundColumns\(task = \{\}\) \{\s*return warehouseTaskActionKind\(task\) === 'supplierInbound'\s*\}/)
})

test('仓库对账确认不再误识别为原料入库', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /isWarehouseReconcileTask/)
  assert.equal(
    (page.match(/function isWarehouseReconcileTask\(/g) || []).length,
    1,
    '仓库对账任务判断函数只能声明一次，避免 Vue 编译失败'
  )
  assert.match(page, /reconcile_statement_warehouse_confirm/)
  assert.match(page, /仓库确认/)
  assert.match(page, /对账审批/)
  assert.match(page, /在 ERP 继续/)
  assert.match(page, /\/pages\/workflow\/todo\/index/)
})

test('仓库品质分发待办与设计人员页面一致默认折叠', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const qualityTemplate = page.slice(
    page.indexOf('<view class="quality-dispatch-panel">'),
    page.indexOf('<view class="summary-card">')
  )

  assert.match(page, /const expandedQualityDispatchItems = ref\(\{\}\)/)
  assert.match(qualityTemplate, /@click="toggleQualityDispatchItem\(item\)"/)
  assert.match(qualityTemplate, /v-if="qualityDispatchItemExpanded\(item\)" class="quality-dispatch-detail"/)
  assert.match(qualityTemplate, /\{\{ qualityDispatchMoldPart\(item\) \}\}/)
  assert.match(qualityTemplate, /\{\{ qualityDispatchReporter\(item\) \}\}/)
  assert.match(qualityTemplate, /qualityDispatchDetailMeta\(item\)/)
  assert.match(qualityTemplate, /class="quality-dispatch-action"[^>]*>进入处理<\/button>/)
  assert.doesNotMatch(qualityTemplate, /<button v-for="item in qualityDispatchRows"[^>]*class="quality-dispatch-card"/)
})
