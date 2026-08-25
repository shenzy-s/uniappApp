import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './helpers/entrust-source.mjs'

test('单工序工单展示逐家发送轨迹及四种响应状态', () => {
  const orders = read('pages/entrust/myOrder/index.vue')
  const timeline = read('components/entrust/OperationDispatchTimeline.vue')
  assert.match(orders, /OperationDispatchTimeline/)
  assert.match(orders, /isOperationOrder/)
  assert.match(timeline, /dispatchAttempts/)
  assert.match(timeline, /queueIndex/)
  for (const status of ['pending', 'accepted', 'declined', 'timeout']) assert.match(read('utils/entrustDispatch.js'), new RegExp(status))
})

test('逐家发送轨迹按后端 queueIndex 排序', async () => {
  const source = read('utils/entrustDispatch.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const result = adapter.normalizeDispatchTrace({ data: { attempts: [{ queue_index: 2 }, { queueIndex: 0 }, { queue_index: 1 }] } })
  assert.deepEqual(result.attempts.map((item) => item.queueIndex), [0, 1, 2])
})
