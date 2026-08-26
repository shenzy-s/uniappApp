import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './helpers/entrust-source.mjs'

test('供料详情展示进度、任务和记录，单工序使用备料取货语义', () => {
  const page = read('pages/entrust/myOrder/index.vue')
  assert.match(page, /normalizeSupplyTasks/)
  assert.match(page, /normalizeShipments/)
  for (const label of ['供料总体状态', '备料任务', '发货记录', '备料完成并通知取货', '备料完成，已通知加工商取货']) assert.match(page, new RegExp(label))
  assert.match(page, /allowed_sources/)
  assert.match(page, /v-model="queryForm\.moldNo"/)
})

test('供料任务和发货记录归一化兼容 Web 字段', async () => {
  const source = read('pages/entrust/utils/entrustSupply.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const tasks = adapter.normalizeSupplyTasks([{ part_no: 'A', source_type: 'factory', qty: 2 }])
  const shipments = adapter.normalizeShipments([{ shipment_no: 'S1', delivery_status: 'shipped', lines: [{ part_no: 'A', received_qty: 2 }] }])
  assert.deepEqual(tasks.map((item) => [item.partNo, item.sourceType, item.qty]), [['A', 'factory', 2]])
  assert.equal(shipments[0].shipmentNo, 'S1')
  assert.equal(shipments[0].lines[0].receivedQty, 2)
})
