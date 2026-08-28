import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../pages/design/utils/drawingAnomaly.js', import.meta.url), 'utf8')
const drawingAnomaly = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

test('图纸异常通知按订单号去重且 role notification 优先', () => {
  const roleNotification = {
    id: 'role-1',
    topic: 'processor_drawing_anomaly_reported',
    content: '角色来源的图纸异常说明',
    createdAt: '2026-08-02T09:00:00+08:00',
    payload: {
      order_no: 'PO-001',
      projectNo: 'P-001'
    }
  }
  const duplicateErpNotification = {
    id: 'erp-1',
    notificationType: 'processor_drawing_anomaly_reported',
    title: 'ERP 重复提醒',
    created_at: '2026-08-03T09:00:00+08:00',
    payload: { orderNo: 'PO-001' }
  }
  const erpNotification = {
    id: 'erp-2',
    notification_type: 'processor_drawing_anomaly_reported',
    title: '另一张图纸异常',
    created_at: '2026-08-03T08:00:00+08:00',
    payload: { orderNo: 'PO-002' }
  }

  const rows = drawingAnomaly.normalizeDrawingAnomalyNotifications(
    [roleNotification],
    [duplicateErpNotification, erpNotification]
  )

  assert.deepEqual(rows.map((row) => drawingAnomaly.drawingAnomalyOrderNo(row)), ['PO-002', 'PO-001'])
  assert.equal(rows.find((row) => drawingAnomaly.drawingAnomalyOrderNo(row) === 'PO-001').__notificationSource, 'role')
})

test('图纸异常支持业务关键字和创建日期范围筛选', () => {
  const rows = [
    {
      id: 1,
      topic: 'processor_drawing_anomaly_reported',
      title: '图纸型号异常',
      message: '请确认图纸版本',
      created_at: '2026-08-10T10:00:00+08:00',
      payload: {
        order_no: 'PO-100',
        project_no: 'PROJECT-100',
        mold_no: 'MOLD-100',
        part_no: 'PART-100',
        processor_name: '加工方甲'
      }
    },
    {
      id: 2,
      topic: 'processor_drawing_anomaly_reported',
      title: '历史异常',
      created_at: '2026-08-01T10:00:00+08:00',
      payload: { orderNo: 'PO-101' }
    },
    {
      id: 3,
      topic: 'processor_drawing_anomaly_reported',
      title: '无日期异常',
      payload: { orderNo: 'PO-102' }
    }
  ]

  assert.deepEqual(
    drawingAnomaly.filterDrawingAnomalyNotifications(rows, { keyword: ' part-100 ' }).map((row) => row.id),
    [1]
  )
  assert.deepEqual(
    drawingAnomaly.filterDrawingAnomalyNotifications(rows, { keyword: '加工方甲', dateFrom: '2026-08-10', dateTo: '2026-08-10' }).map((row) => row.id),
    [1]
  )
  assert.deepEqual(
    drawingAnomaly.filterDrawingAnomalyNotifications(rows, { dateFrom: '2026-08-01', dateTo: '2026-08-10' }).map((row) => row.id),
    [1, 2]
  )
})

test('图纸异常加载期间保留上次计数且不发布临时零值', () => {
  const summary = drawingAnomaly.drawingAnomalyPanelSummary({
    rows: [],
    visibleRows: [],
    loaded: false,
    loading: true,
    previousTotalCount: 6,
    previousVisibleCount: 2,
    expanded: true
  })

  assert.deepEqual(summary, {
    totalCount: 6,
    visibleCount: 2,
    countReady: false,
    loaded: false,
    loading: true,
    expanded: true,
    panelVisible: true
  })
})

test('图纸异常区分筛选可见数和未筛选总数', () => {
  const rows = [{ id: 1 }, { id: 2 }, { id: 3 }]
  const summary = drawingAnomaly.drawingAnomalyPanelSummary({
    rows,
    visibleRows: [rows[1]],
    loaded: true,
    expanded: true
  })

  assert.equal(summary.totalCount, 3)
  assert.equal(summary.visibleCount, 1)
  assert.equal(summary.countReady, true)
  assert.equal(summary.expanded, true)
})

test('图纸异常权威空结果仍保持面板可见', () => {
  const summary = drawingAnomaly.drawingAnomalyPanelSummary({
    rows: [],
    loaded: true
  })

  assert.equal(summary.totalCount, 0)
  assert.equal(summary.visibleCount, 0)
  assert.equal(summary.countReady, true)
  assert.equal(summary.panelVisible, true)
})
