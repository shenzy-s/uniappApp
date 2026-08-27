import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const launchSource = readFileSync(new URL('../pages/purchase/utils/reconcileLaunch.js', import.meta.url), 'utf8')
const launch = await import(`data:text/javascript;base64,${Buffer.from(launchSource).toString('base64')}`)
const adapterSource = readFileSync(new URL('../pages/purchase/api/purchase/managerAiConversationAdapter.js', import.meta.url), 'utf8')
const adapter = await import(`data:text/javascript;base64,${Buffer.from(adapterSource).toString('base64')}`)
const page = readFileSync(new URL('../pages/purchase/managerAiConversation/index.vue', import.meta.url), 'utf8')

test('对账日期到账期优先使用结束日期', () => {
  assert.equal(launch.reconcileMonthFromDateRange('2026-07-01', '2026-08-15'), '2026-08')
  assert.equal(launch.reconcileMonthFromDateRange('2026-07-01', ''), '2026-07')
  assert.equal(launch.reconcileMonthFromDateRange('', ''), '')
})

test('候选对账单位每页十条且状态记录按 occurredAt 筛选', () => {
  const groups = Array.from({ length: 21 }, (_, index) => ({ partnerId: index + 1 }))
  assert.equal(launch.reconcileCandidatePageCount(groups), 3)
  assert.deepEqual(launch.paginateReconcileCandidateGroups(groups, 2).map((row) => row.partnerId), Array.from({ length: 10 }, (_, index) => index + 11))
  assert.equal(launch.isReconcileDateInRange('2026-08-10T09:00:00+08:00', '2026-08-10', '2026-08-10'), true)
  assert.equal(launch.isReconcileDateInRange('2026-08-11T09:00:00+08:00', '2026-08-10', '2026-08-10'), false)
  assert.equal(launch.isReconcileDateInRange('', '2026-08-10', '2026-08-10'), false)
})

test('对账候选兼容品质蛇形字段和阻断原因', () => {
  const normalized = adapter.normalizeReconcileCandidate({
    biz_type: 'material',
    quality_reconcile_status: 'APPROVED',
    quality_reconcile_confirmed_at: '2026-08-10T09:00:00+08:00',
    blocked_reasons: '["quality_reconcile_confirmation_required"]'
  })

  assert.equal(normalized.qualityReconcileStatus, 'approved')
  assert.equal(normalized.qualityReconcileConfirmedAt, '2026-08-10T09:00:00+08:00')
  assert.deepEqual(normalized.blockedReasons, ['quality_reconcile_confirmation_required'])
  assert.deepEqual([...adapter.RECONCILE_QUALITY_GATED_BIZ_TYPES].sort(), ['hardware', 'material', 'part_outsource'])
})

test('对账候选查询后才展示，且移除重复月份和单位筛选', () => {
  assert.match(page, /reconcileHasQueried/)
  assert.match(page, /v-if="selectedReconcileStatus\.value === 'launchable' && reconcileHasQueried"/)
  assert.match(page, /visibleReconcileCandidateGroups/)
  assert.doesNotMatch(page, /reconcileExpanded|reconcileMonthOptions|reconcileCompanyOptions|reconcileMonthIndex|reconcileCompanyIndex/)
  assert.match(page, /quality_reconcile_confirmation_required: '尚未经过品质对账确认'/)
  assert.match(page, /isReconcileDateInRange\(/)
  assert.match(page, /item\.occurredAt/)
  assert.match(page, /reconcileDateFrom/)
  assert.match(page, /reconcileDateTo/)
})
