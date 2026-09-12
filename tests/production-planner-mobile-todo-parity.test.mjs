import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')
const rootApi = readFileSync(new URL('../api/production/plannerAiConversation.js', import.meta.url), 'utf8')
const packageApi = readFileSync(new URL('../pages/production/api/production/plannerAiConversation.js', import.meta.url), 'utf8')
const exceptionApi = readFileSync(new URL('../api/scheduling/exceptions.js', import.meta.url), 'utf8')
const exceptionPage = readFileSync(new URL('../pages/scheduling/planning/exception/index.vue', import.meta.url), 'utf8')

test('排产人员移动端待办以生产计划角色队列为唯一来源', () => {
  assert.match(page, /const todoDisplayItems = computed\(\(\) => roleQueueItems\.value\)/)
  assert.match(page, /const todoPanelTitle = computed\(\(\) => '生产计划待处理'\)/)
  const loader = page.slice(page.indexOf('async function loadRoleQueue'), page.indexOf('async function hydrateQualityTodoAttachments'))
  assert.match(loader, /getRoleQueueSummary\(undefined, \{ itemLimit: 100, forceRefresh: true, syncErpState: true \}\)/)
  assert.doesNotMatch(loader, /listPendingQualityDispatch/)
})

test('生产计划待办展示角色队列的设备调整信息和处理入口', () => {
  for (const text of ['高风险', '触发原因', '能力变更', '可共同覆盖', '共享时间窗', '影响工序', '影响工单', '预计延期']) {
    assert.ok(page.includes(text), `缺少待办字段 ${text}`)
  }
  assert.match(page, /if \(isProductionScheduleAdjustmentTask\(task\)\) return '排产设备调整'/)
  assert.match(page, /label: isAdjustment \? '处理设备调整' : label/)
  assert.match(page, /routePath: '\/scheduling\/planning\/exception'/)
  assert.match(page, /pending: '待处理'/)
  assert.match(page, /function productionTaskAction\(task = \{\}\)/)
  assert.match(page, /@click="openProductionTaskAction\(task\)"/)
})

test('设备调整待办打开案例确认并提交选定方案', () => {
  assert.match(page, /if \(isProductionScheduleAdjustmentTask\(task\)\) \{\s*await openScheduleAdjustmentDialog\(task\)/)
  assert.match(page, /scheduleAdjustments\(\{ include_resolved: true \}\)/)
  assert.match(page, /applyScheduleAdjustment\(record\.caseId, strategy\.id\)/)
  assert.match(page, /确认并更新排程/)
  assert.match(exceptionApi, /schedule-adjustments\//)
})

test('设备调整待办跳转排产异常管理并自动打开案例弹窗', () => {
  assert.match(page, /goPage\(routeWithQuery\('\/pages\/scheduling\/planning\/exception\/index', \{ adjustmentCase: caseId \}\)\)/)
  assert.match(exceptionPage, /onLoad\(\(options = \{\}\) => \{[\s\S]*adjustmentCase/)
  assert.match(exceptionPage, /pendingAdjustmentCaseId\.value = String\(caseId\)/)
  assert.match(exceptionPage, /loadScheduleAdjustmentCase\(String\(pendingAdjustmentCaseId\.value\)\)/)
  assert.match(exceptionPage, /<uni-popup ref="scheduleAdjustmentPopup"/)
  assert.match(exceptionPage, /applyScheduleAdjustment\(record\.caseId, strategy\.id\)/)
})

test('角色队列请求同步 ERP 状态并支持强制刷新', () => {
  for (const api of [rootApi, packageApi]) {
    assert.match(api, /async getRoleQueueSummary\(roleContext = ROLE_CONTEXT, options = \{\}\)/)
    assert.match(api, /syncErpState: options\.syncErpState === false \? 'false' : 'true'/)
    assert.match(api, /forceRefresh: options\.forceRefresh \? 'true' : undefined/)
  }
})
