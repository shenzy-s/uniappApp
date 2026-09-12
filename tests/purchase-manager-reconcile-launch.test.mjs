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

test('截止日期必须大于起始日期', () => {
  assert.equal(launch.isReconcileEndAfterStart('2026-08-01', '2026-08-31'), true)
  assert.equal(launch.isReconcileEndAfterStart('2026-08-10', '2026-08-10'), false)
  assert.equal(launch.isReconcileEndAfterStart('2026-08-11', '2026-08-10'), false)
  assert.equal(launch.isReconcileEndAfterStart('2026-08-01', ''), true)
  assert.equal(launch.isReconcileEndAfterStart('', ''), true)
  assert.equal(launch.shiftReconcileDate('2026-08-01', 1), '2026-08-02')
  assert.equal(launch.shiftReconcileDate('2026-08-01', -1), '2026-07-31')
})

test('发起对账默认账期自动补齐当月起止日期', () => {
  assert.deepEqual(launch.reconcileMonthDateRange('2026-08'), {
    from: '2026-08-01',
    to: '2026-08-31'
  })
  assert.deepEqual(launch.reconcileMonthDateRange('invalid'), { from: '', to: '' })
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
  assert.match(page, /v-if="selectedReconcileStatus\.value === 'launchable'" class="reconcile-candidate-section"/)
  assert.doesNotMatch(page, /selectedReconcileStatus\.value === 'launchable' && reconcileHasQueried"/)
  assert.match(page, /visibleReconcileCandidateGroups/)
  assert.doesNotMatch(page, /reconcileExpanded|reconcileMonthOptions|reconcileCompanyOptions|reconcileMonthIndex|reconcileCompanyIndex/)
  assert.match(page, /quality_reconcile_confirmation_required: '尚未经过品质对账确认'/)
  assert.match(page, /isReconcileDateInRange\(/)
  assert.match(page, /item\.occurredAt/)
  assert.match(page, /managerDateFrom/)
  assert.match(page, /managerDateTo/)
  assert.doesNotMatch(page, /reconcileDateFrom|reconcileDateTo/)
})

test('发起对账初始加载复用 Web 的 launch bootstrap 默认账期和候选', () => {
  assert.match(page, /getReconcileLaunchBootstrap\(forceRefresh\)/)
  assert.match(page, /const months = normalizeList\(result\.months \|\| payload\.months\)/)
  assert.match(page, /result\.initialMonth[\s\S]*?payload\.initialMonth[\s\S]*?months\[0\]/)
  assert.match(page, /reconcileOverviewDateRange\.value = range/)
  assert.match(page, /reconcileCandidates\.value = normalizeList\(result\.candidates \|\| payload\.candidates\)/)
  assert.match(page, /if \(reconcileUsesBootstrapOverview\.value\) \{\s*await loadReconcileBootstrap\(\)\s*\} else \{\s*await fetchReconcileCandidates/)
  assert.match(page, /async function refreshReconcilePanel\(\) \{[\s\S]*?const loaded = await loadReconcileBootstrap\(true\)[\s\S]*?if \(loaded\) resetReconcileSelection\(\)/)
})

test('发起对账切回可发起会重新拉候选，响应结构异常不再静默空卡', () => {
  assert.match(page, /async function loadReconcileBootstrap\(forceRefresh = false\) \{\s*reconcileError\.value = ''/)
  assert.match(page, /reconcileError\.value = Object\.keys\(payload\)\.length/)
  assert.match(page, /响应缺少账期与候选字段/)
  assert.match(page, /async function changeReconcileStatus\(event\) \{[\s\S]*?await refreshReconcilePanel\(\)[\s\S]*?await loadReconcileStatusRecords\(\)/)
})

test('发起对账挂载链路必须真的拉候选，不得再有 reconcileHasQueried 早退', () => {
  // 83acc10 用 `if (!reconcileHasQueried.value) return` 挡掉了挂载加载，导致卡片长期静默为空。
  assert.doesNotMatch(page, /if \(!reconcileHasQueried\.value\) return/)
  assert.match(page, /async function refreshTodoPage\(\) \{[\s\S]*?refreshReconcilePanel\(\)/)
  assert.match(page, /async function refreshReconcilePanel\(\) \{\s*if \(selectedReconcileStatus\.value\.value === 'launchable'\) \{[\s\S]*?await loadReconcileBootstrap\(true\)/)
  assert.match(page, /onLoad\(\(\) => \{ initialize\(\) \}\)/)
  assert.match(page, /function initialize\(\)[\s\S]*?refreshTodoPage\(\)/)
})

test('模板里不得出现裸 <template>，否则 H5 整块内容不渲染', () => {
  // 不带 v-if/v-for/v-slot 的 <template> 会被编译成真实的 DOM <template> 元素，
  // 子节点进 .content 后浏览器永不渲染（且不报错）：83acc10 曾因此让整个
  // 「发起对账」面板只剩一个「刷新」按钮，176e022 让预览弹窗的操作按钮消失。
  assert.doesNotMatch(page, /^[ \t]+<template>[ \t]*\r?$/m)
  assert.match(page, /<view class="reconcile-filter-grid">/)
  assert.doesNotMatch(page, /class="reconcile-query-btn"/)
  assert.doesNotMatch(page, /@click="queryReconcilePanel"/)
  assert.match(page, /watch\(\[managerDateFrom, managerDateTo\][\s\S]*?queryReconcilePanel\(\)/)
  assert.match(page, /class="manager-date-range"/)
  assert.doesNotMatch(page, /class="reconcile-date-range"/)
  assert.match(page, /<view v-if="!activeReconcileWorkflowTask" class="reconcile-preview-actions">/)
  assert.match(page, /class="reconcile-preview-actions reconcile-workflow-preview-actions"/)
})
