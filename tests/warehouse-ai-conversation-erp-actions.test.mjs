import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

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
