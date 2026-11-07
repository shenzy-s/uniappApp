import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const apiSource = readFileSync(new URL('../agent/api/agentback.js', import.meta.url), 'utf8')
const boardSource = readFileSync(new URL('../agent/components/ProductionScheduleBoard.vue', import.meta.url), 'utf8')
const pageSource = readFileSync(new URL('../agent/pages/production-plan-release/production-plan-release.vue', import.meta.url), 'utf8')

test('production schedule pages releasable orders and keeps the proven plan views', () => {
  assert.match(boardSource, /const \[pendingPageResult, issuedRows\] = await Promise\.all\(\[\s*getBackendSchedulePlansPage\('releasable', pendingPage\.value, pendingPageSize\.value, pendingKeyword\.value, pendingCreatedOrder\.value, pendingCreatedStart\.value, pendingCreatedEnd\.value\),\s*getBackendSchedulePlans\('issued'\)\s*\]\)/)
  assert.match(boardSource, /const pendingRows = pendingPageResult\.rows/)
  assert.match(boardSource, /applyCoreScheduleRows\(pendingRows, pendingPageResult\.total, issuedRows\)/)
  assert.doesNotMatch(boardSource, /const \[pendingRows, issuedRows, history\]/)
  assert.doesNotMatch(boardSource, /getBackendSchedulePlans\('all'\)/)
  assert.match(boardSource, /\['completed', 'stopped'\]\.includes/)
  assert.match(boardSource, /catch \(error\) \{\s*loadError\.value = error\.message \|\| '排产计划加载失败'/)
})

test('schedule list API uses the same management identity chain as the standalone mini-program', () => {
  assert.match(apiSource, /\.then\(extractBackendSchedulePlanRows\)/)
  assert.match(apiSource, /value\.items \|\| value\.plans \|\| value\.rows \|\| value\.records \|\| value\.results/)
  assert.match(apiSource, /value = value\.data/)
  assert.match(apiSource, /return managementRequest\('\/schedule\/plans\?' \+ query\.join\('&'\)/)
  assert.match(apiSource, /query\.push\('_t=' \+ Date\.now\(\)\)/)
  assert.match(apiSource, /'Cache-Control': 'no-cache'/)
  assert.match(apiSource, /export function getBackendSchedulePlansPage\(view = 'releasable'/)
  assert.match(apiSource, /includeResponse: true/)
  assert.match(apiSource, /headers\['X-Total-Count'\] \?\? headers\['x-total-count'\]/)
  assert.match(apiSource, /query\.push\('created_order=' \+ encodeURIComponent\(createdOrder\)\)/)
  assert.match(apiSource, /throw new Error\('排产计划接口返回格式异常'\)/)
})

test('embedded schedule board loads when mounted and the host page explicitly refreshes it', () => {
  assert.match(boardSource, /import \{ computed, onBeforeUnmount, onMounted, ref, watch \} from 'vue'/)
  assert.match(boardSource, /onMounted\(activateScheduleBoard\)/)
  assert.match(boardSource, /onShow\(activateScheduleBoard\)/)
  assert.match(boardSource, /onHide\(deactivateScheduleBoard\)/)
  assert.match(boardSource, /onBeforeUnmount\(deactivateScheduleBoard\)/)
  assert.match(boardSource, /defineExpose\(\{ refresh: refreshScheduleBoard \}\)/)
  assert.match(pageSource, /ref="scheduleBoard"/)
  assert.match(pageSource, /:refresh-sequence="refreshSequence"/)
  assert.match(pageSource, /onLoad\(\(\) => refreshScheduleBoard\(\)\)/)
  assert.match(pageSource, /onReady\(\(\) => refreshScheduleBoard\(\)\)/)
  assert.match(pageSource, /onShow\(\(\) => refreshScheduleBoard\(\)\)/)
  assert.match(pageSource, /scheduleBoard\.value\.refresh\(true\)/)
  assert.match(pageSource, /if \(attempt === 0\) refreshSequence\.value \+= 1/)
  assert.match(pageSource, /attempt < 10/)
  assert.match(pageSource, /setTimeout\(\(\) => refreshScheduleBoard\(attempt \+ 1\), 50\)/)
  assert.match(boardSource, /watch\(canAccess, \(allowed\) => \{/)
  assert.match(boardSource, /watch\(\(\) => props\.refreshSequence, \(\) => \{/)
  assert.match(boardSource, /\}, \{ immediate: true \}\)/)
})

test('schedule loader keeps a stable user reader across WeChat async transforms', () => {
  assert.match(boardSource, /const readCurrentAgentUser = getCurrentUser/)
  assert.match(boardSource, /const user = ref\(readCurrentAgentUser\(\)\)/)
  assert.match(boardSource, /function refreshScheduleBoard\(force = false\) \{\s*user\.value = readCurrentAgentUser\(\)/)
  assert.doesNotMatch(boardSource, /async function loadAll\(force = false\) \{\s*user\.value = readCurrentAgentUser\(\)/)
  assert.doesNotMatch(boardSource, /user\.value = getCurrentUser\(\)/)
})

test('production plan summary is one horizontal strip below the plan table', () => {
  assert.doesNotMatch(boardSource, /生产计划汇总/)
  assert.doesNotMatch(boardSource, /plan-summary-title/)
  assert.match(boardSource, /<scroll-view class="plan-summary-strip" scroll-x>/)
  assert.match(boardSource, /class="plan-summary-content"/)
  assert.match(boardSource, /class="plan-summary-line"/)
})

test('order creation time uses the immutable U9 source timestamp', () => {
  assert.match(boardSource, /formatDateTime\(plan\.source_created_at\)/)
  assert.doesNotMatch(boardSource, /formatDateTime\(plan\.source_created_at \|\| plan\.planned_time\)/)
})

test('pending orders default to descending creation time and toggle ascending', () => {
  assert.match(boardSource, /const pendingCreatedOrder = ref\('desc'\)/)
  assert.match(boardSource, /@tap="togglePendingCreatedOrder"/)
  assert.match(boardSource, /pendingCreatedOrder\.value === 'asc' \? 'desc' : 'asc'/)
  assert.match(boardSource, /pending-created-sort\.descending/)
})

test('schedule loading uses a cache but refreshes only on open or explicit action', () => {
  assert.match(boardSource, /const SCHEDULE_CACHE_TTL_MS = 30 \* 1000/)
  assert.match(boardSource, /return `agent_schedule_board_v3:\$\{identity\}`/)
  assert.match(boardSource, /if \(!force\) \{\s*const cached = readScheduleCache\(\)/)
  assert.match(boardSource, /async function loadHistoryRows\(force = false\)/)
  assert.match(boardSource, /function toggleHistory\(\) \{ historyVisible\.value = true; void loadHistoryRows\(\) \}/)
  assert.doesNotMatch(boardSource, /connectBackendProductionPlans/)
  assert.match(boardSource, /function activateScheduleBoard\(\) \{[\s\S]*void refreshScheduleBoard\(true\)/)
  assert.match(boardSource, /watch\(\(\) => props\.refreshSequence, \(\) => \{[\s\S]*?void refreshScheduleBoard\(true\)/)
  assert.doesNotMatch(boardSource, /Promise\.all\(\[[\s\S]{0,400}getBackendSchedulePlans\('history'\)/)
})

test('pending orders show order quantity before pick quantity', () => {
  assert.match(boardSource, /<text>订单数量<\/text><text>领料数量<\/text>/)
  assert.match(boardSource, /\{\{ sourcePlanQuantity\(plan\) \}\}<\/text><text>\{\{ plan\.pick_quantity \|\| 0 \}\}/)
})

test('pending order release defaults to order quantity minus inbound quantity', () => {
  assert.match(boardSource, /function inboundRemainingQuantity\(plan\)/)
  assert.match(boardSource, /sourcePlanQuantity\(plan\) - orderReceivedQuantity\(plan\)/)
  assert.match(boardSource, /function initialReleaseQuantity\(plan\) \{ return inboundRemainingQuantity\(plan\) \}/)
  assert.doesNotMatch(boardSource, /Number\(row\._orderQuantity\) > remainingQuantity\(row\)/)
})

test('new production plan does not inherit the source order receipt quantity', () => {
  const executionBuilder = boardSource.split('function buildExecutionRows', 2)[1]
    .split('function sourcePlanQuantity', 1)[0]
  assert.match(executionBuilder, /Number\(dispatch\.plan_received_quantity \|\| 0\)/)
  assert.doesNotMatch(executionBuilder, /row\.plan_received_quantity|row\.actual_receipt_quantity/)
})

test('pending order completion time defaults to exactly 24 hours from now', () => {
  assert.match(boardSource, /new Date\(new Date\(now\)\.getTime\(\) \+ 24 \* 60 \* 60 \* 1000\)/)
  assert.doesNotMatch(boardSource, /setDate\(value\.getDate\(\) \+ 1\)/)
})

test('merged production plan keeps completed order members in its actual total', () => {
  assert.match(boardSource, /executionRows\s*=\s*computed\(\(\)\s*=>\s*buildExecutionRows\(issued\.value\)\)/)
  assert.match(boardSource, /managerExecutionRows\s*=\s*computed\(\(\)\s*=>\s*executionRows\.value\.filter\(\(row\)\s*=>\s*isWithinDateRange\(row\.planned_time, planCompletionStart\.value, planCompletionEnd\.value\)\)\)/)
})
