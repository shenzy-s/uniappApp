import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const adapterSource = read('api/purchase/orderCenterAdapter.js')
const adapter = await import(`data:text/javascript;base64,${Buffer.from(adapterSource).toString('base64')}`)
const normalizeNewlines = (value) => value.replace(/\r\n/g, '\n')

function functionBlock(source, name, nextName) {
  const start = source.indexOf(`async function ${name}`)
  const end = source.indexOf(`function ${nextName}`, start)
  assert.notEqual(start, -1, `${name} should exist`)
  assert.notEqual(end, -1, `${nextName} should exist after ${name}`)
  return source.slice(start, end)
}

test('采购订单异常影响兼容驼峰和蛇形契约', () => {
  const camel = adapter.purchaseOrderExceptionImpact({
    status: 1,
    hasOpenException: true,
    openExceptionCount: 2,
    openExceptionDetailIds: [562, 563],
    openExceptionQuantity: 1.5,
    exceptionHistoryCount: 2,
    archivedExceptionCount: 1,
    resolvedExceptionCount: 1,
    exceptionHistoryStatus: 'active',
    exceptionHistoryStatusLabel: '当前有 2 条异常待处理',
    exceptionHistory: [
      {
        exceptionId: 40,
        exceptionNo: 'EX-40',
        recordSource: 'production_exception',
        exceptionTypeLabel: '到货异常',
        statusLabel: '处理中'
      },
      {
        exceptionId: 90,
        exceptionNo: '采购异常 #90',
        recordSource: 'purchase_supplier_delivery_exception',
        isArchived: true
      }
    ],
    delayFlag: true
  })

  assert.equal(camel.hasOpenException, true)
  assert.equal(camel.isProgressBlocked, true)
  assert.equal(camel.openExceptionCount, 2)
  assert.deepEqual(camel.openExceptionDetailIds, [562, 563])
  assert.equal(camel.openExceptionQuantity, 1.5)
  assert.equal(camel.isDelayed, true)
  assert.equal(camel.exceptionHistory[0].routeExceptionId, '40')
  assert.equal(camel.exceptionHistory[1].routeExceptionId, '')

  const snake = adapter.purchaseOrderExceptionImpact({
    status: 1,
    has_open_exception: '1',
    open_exception_count: '1',
    open_exception_detail_ids: ['701', 701, 0, 'bad'],
    open_exception_quantity: '0.75',
    exception_history_count: 1,
    exception_history_status: 'active',
    exception_history: [{
      exception_id: 51,
      record_source: 'production_exception',
      exception_type_label: '入库异常',
      occurred_at: '2026-08-24T08:10:00'
    }]
  })

  assert.equal(snake.hasOpenException, true)
  assert.deepEqual(snake.openExceptionDetailIds, [701])
  assert.equal(snake.openExceptionQuantity, 0.75)
  assert.equal(snake.exceptionHistory[0].exceptionTypeLabel, '入库异常')
  assert.equal(snake.exceptionHistory[0].routeExceptionId, '51')
})

test('归档异常历史不会把已完成订单重新标记为阻断', () => {
  const completed = {
    id: 42,
    orderNo: 'PO-42',
    status: 3,
    has_exception_history: true,
    open_exception_count: 0,
    exception_history_count: 2,
    archived_exception_count: 2,
    resolved_exception_count: 2,
    exception_history_status: 'archived',
    exception_history_status_label: '曾发生 2 条异常，已归档',
    exception_history: [
      { exception_id: 41, record_source: 'production_exception', is_archived: true },
      { exception_id: 42, record_source: 'production_exception', is_archived: true }
    ]
  }
  const impact = adapter.purchaseOrderExceptionImpact(completed)

  assert.equal(impact.hasOpenException, false)
  assert.equal(impact.isProgressBlocked, false)
  assert.equal(impact.hasExceptionHistory, true)
  assert.equal(impact.exceptionHistoryStatus, 'archived')
  assert.equal(adapter.purchaseOrderGroupKey({ ...completed, exception: true }), 'completed')
})

test('订单异常合并按订单身份匹配且不把采购明细 ID 当异常 ID', () => {
  const merged = adapter.mergePurchaseOrderExceptionRows(
    [
      { id: 7, orderNo: 'PO-7', currentStageLabel: '执行中' },
      { id: 8, orderNo: 'PO-8', currentStageLabel: '已完成' }
    ],
    [
      {
        orderId: 7,
        openExceptionCount: 1,
        openExceptionDetailIds: [562],
        exceptionHistory: [{ exceptionId: 61, recordSource: 'production_exception' }]
      },
      {
        orderNo: 'PO-8',
        openExceptionCount: 0,
        exceptionHistoryCount: 1,
        archivedExceptionCount: 1,
        exceptionHistoryStatus: 'archived'
      }
    ]
  )

  assert.equal(merged[0].currentStageLabel, '执行中')
  assert.equal(merged[0].exceptionContextAvailable, true)
  assert.equal(merged[0].isProgressBlocked, true)
  assert.equal(adapter.purchaseOrderDetailHasOpenException(merged[0], { id: 562 }), true)
  assert.equal(adapter.purchaseOrderExceptionRouteId({
    exceptionId: merged[0].openExceptionDetailIds[0],
    recordSource: 'purchase_order_detail'
  }), '')
  assert.equal(adapter.purchaseOrderExceptionRouteId(merged[0].exceptionHistory[0]), '61')
  assert.equal(merged[1].exceptionHistoryStatus, 'archived')
})

test('采购订单页面通过只读查询展示异常影响并使用跨端导航', () => {
  const page = read('pages/purchase/order/index.vue')
  const api = read('pages/purchase/api/purchase/order.js')
  const rootApi = read('api/purchase/order.js')
  const runtimeAdapter = read('pages/purchase/api/purchase/orderCenterAdapter.js')

  for (const label of ['异常与进度影响', '待处理异常', '影响数量', '是否延期', '异常历史']) {
    assert.match(page, new RegExp(label))
  }
  assert.match(page, /purchaseOrderApi\.exceptionContextList\(query\)/)
  assert.match(page, /purchaseOrderApi\.exceptionContextDetail\(row\)/)
  assert.match(page, /\/pages\/exception\/detail\?id=/)
  assert.match(page, /purchaseOrderExceptionRouteId\(item\)/)
  assert.doesNotMatch(page, /document\.|window\.|querySelector|createElement/)

  assert.match(api, /\/api\/ai\/procurement\/query/)
  assert.match(api, /exceptionQueryBody\([\s\S]*?'order_detail'\)/)
  assert.match(api, /readOnly: true/)
  assert.match(api, /summaryOnly: false/)
  assert.match(api, /intent = 'list_orders'/)
  assert.match(api, /'order_detail'/)
  assert.match(api, /scope: 'current_user'/)
  assert.equal(normalizeNewlines(rootApi), normalizeNewlines(api))
  assert.equal(runtimeAdapter, adapterSource)
})

test('订单列表和详情的并发加载始终在 finally 中复位 loading 状态', () => {
  const page = read('pages/purchase/order/index.vue')
  const queryRows = functionBlock(page, 'queryRows', 'completePaging')
  const openDetail = functionBlock(page, 'openDetail', 'closeDetail')

  assert.match(queryRows, /try \{[\s\S]*Promise\.all\(/)
  assert.match(queryRows, /catch \(error\)/)
  assert.match(queryRows, /finally \{\s*loading\.value = false\s*\}/)
  assert.doesNotMatch(queryRows.replace(/finally \{\s*loading\.value = false\s*\}/, ''), /loading\.value = false/)

  assert.match(openDetail, /try \{[\s\S]*Promise\.all\(/)
  assert.match(openDetail, /catch \(error\)/)
  assert.match(openDetail, /finally \{\s*detailLoading\.value = false\s*\}/)
  assert.doesNotMatch(openDetail.replace(/finally \{\s*detailLoading\.value = false\s*\}/, ''), /detailLoading\.value = false/)
})
