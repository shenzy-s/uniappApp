import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

const source = readFileSync(new URL('../utils/workOrderDashboard.js', import.meta.url), 'utf8')
const { buildWorkOrderCards, readWorkOrderSnapshot, formatWorkOrderPercent } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
const overview = {
  summary: { totalWorkOrders: 100, pendingScheduleWorkOrders: 10, scheduledWorkOrders: 90, inProgressWorkOrders: 30, completedWorkOrders: 20, completionRate: 20 },
  execution: { todayStartedWorkOrders: 8, todayCompletedWorkOrders: 5 },
  abnormal: { abnormalWorkOrders: 4, pendingRescheduleRequests: 2, reworkWorkOrders: 3, designImpactWorkOrders: 1 },
}
const bom = { shortageParts: 6, blockedParts: 0, blockedWorkOrders: 9, materialReadyParts: 14, completeRate: 70 }
const options = { overview, bom, status: 'ready', bomStatus: 'ready', periodLabel: '本月' }

test('使用管理端嵌套响应生成六张真实统计卡，不用待办数替代', () => {
  const cards = buildWorkOrderCards(options)
  assert.deepEqual(cards.map(c => c.value), ['100', '30', '20%', '5', '6', '4'])
  assert.equal(cards[4].sideValue, '70%')
  assert.equal(cards[4].foot, '受阻 0 个')
  assert.equal(cards[5].foot, '待重排 2 单')
  assert.match(cards[3].foot, /本月实际完工/)
})
test('后端返回百分数，0.5代表0.5%而非50%', () => {
  assert.equal(formatWorkOrderPercent(0.5), '0.50%')
  assert.equal(formatWorkOrderPercent(1), '1%')
  assert.equal(formatWorkOrderPercent(0), '0%')
})
test('成功的零数据与无权限、失败、加载中有区别', () => {
  const zero = { summary: { totalWorkOrders: 0, inProgressWorkOrders: 0, completedWorkOrders: 0, completionRate: 0 } }
  assert.equal(readWorkOrderSnapshot({ code: 200, data: zero }).status, 'ready')
  assert.equal(buildWorkOrderCards({ ...options, overview: zero })[0].value, '0')
  for (const status of ['forbidden', 'error', 'loading']) {
    const cards = buildWorkOrderCards({ ...options, status, bomStatus: status })
    assert.ok(cards.every(c => c.value === '--' && c.sideValue === '--'))
    assert.ok(cards.every(c => c.foot.includes({ forbidden: '无查看权限', error: '加载失败', loading: '正在加载' }[status])))
  }
})
test('接口业务失败、空结果、异常结构不当作零数据', () => {
  for (const response of [null, { code: 500, data: overview }, { code: 200, success: false, data: overview }, { code: 200, data: {} }]) {
    assert.equal(readWorkOrderSnapshot(response).status, 'error')
  }
  assert.equal(readWorkOrderSnapshot({ code: 403 }).status, 'forbidden')
  assert.equal(readWorkOrderSnapshot({ code: 200, data: overview }).data, overview)
})
test('缺料接口单独失败不影响工单统计，缺料不受时间筛选影响', () => {
  const cards = buildWorkOrderCards({ ...options, bomStatus: 'error', periodLabel: '昨天' })
  assert.equal(cards[0].value, '100')
  assert.equal(cards[4].value, '--')
  assert.equal(readWorkOrderSnapshot({ data: bom }, 'bom').status, 'ready')
  assert.match(buildWorkOrderCards({ ...options, periodLabel: '昨天' })[4].sideBottom, /当前清单/)
})
test('缺失的可选指标显示未知而非虚构的0', () => {
  const cards = buildWorkOrderCards({ ...options, overview: { summary: overview.summary } })
  assert.equal(cards[3].value, '--')
  assert.equal(cards[5].value, '--')
})
test('API将周期传给工单概览，缺料使用独立无周期接口', async () => {
  const calls = []
  const component = readFileSync(new URL('../components/dashboard-workbench/dashboard-workbench.vue', import.meta.url), 'utf8')
  const apiImport = component.match(/import \{ dashboardWorkbenchApi \} from '([^']+)'/)[1]
  const apiSource = readFileSync(new URL(`../components/dashboard-workbench/${apiImport}.js`, import.meta.url), 'utf8')
    .replace(/^import[^\n]*\n/gm, '').replace('export const dashboardWorkbenchApi', 'globalThis.api')
  const context = { API_CODE_SUCCESS: 200, http: { get: async (...args) => { calls.push(args); return { code: 200, data: overview } } }, schedulingHttp: {} }
  vm.runInNewContext(apiSource, context)
  await context.api.workOrderOverview({ period_type: 'month' })
  await context.api.workOrderBomOverview()
  assert.equal(calls[0][0], '/production/workOrder/overview')
  assert.equal(calls[0][1].period_type, 'month')
  assert.deepEqual(calls[1], ['/production/workOrder/bom-overview'])
})
test('首页实际computed使用新统计映射，保留设计工作台', () => {
  const component = readFileSync(new URL('../components/dashboard-workbench/dashboard-workbench.vue', import.meta.url), 'utf8')
  const context = { computed: f => f(), buildWorkOrderCards, showDesignWorkbench: { value: false }, canViewWorkOrderOverview: { value: true }, workOrderOverview: { value: overview }, workOrderBomOverview: { value: bom }, workOrderStatus: { value: 'ready' }, workOrderBomStatus: { value: 'ready' }, periodLabel: { value: '本月' }, designKpiCards: { value: ['design'] } }
  const code = component.slice(component.indexOf('const kpiCards = computed('), component.indexOf('const periodLabel = computed(')).replace('const kpiCards', 'globalThis.cards')
  vm.runInNewContext(code, context)
  assert.equal(context.cards[0].value, '100')
  context.canViewWorkOrderOverview.value = false
  vm.runInNewContext(code, context)
  assert.ok(context.cards.every(c => c.foot === '无查看权限'))
  context.showDesignWorkbench.value = true
  vm.runInNewContext(code, context)
  assert.deepEqual(context.cards, ['design'])
})

test('首页统计只请求公网ERP，网络失败不回退本地地址', async () => {
  const config = readFileSync(new URL('../constants/app.js', import.meta.url), 'utf8')
  const configUrl = `data:text/javascript;base64,${Buffer.from(config).toString('base64')}`
  const env = await import(configUrl)
  const endpointSource = readFileSync(new URL('../utils/serviceEndpoint.js', import.meta.url), 'utf8').replace("'../constants/app'", JSON.stringify(configUrl))
  const endpoint = await import(`data:text/javascript;base64,${Buffer.from(endpointSource).toString('base64')}`)
  assert.equal(env.ACTIVE_ENV, 'production')
  assert.deepEqual(endpoint.getServiceEndpointCandidates('erp'), ['https://www.2007rlj.com:8815/prod-api'])
  for (const route of ['/production/workOrder/overview', '/production/workOrder/bom-overview']) {
    assert.equal(endpoint.resolveServiceUrl('erp', route), `https://www.2007rlj.com:8815/prod-api${route}`)
  }
  assert.equal(endpoint.markServiceNetworkFailure('erp', env.BASE_URL), '')
  assert.equal(endpoint.getCurrentServiceBaseUrl('erp'), env.BASE_URL)
})

test('工单统计按公网权限码开放，不额外要求生产角色', () => {
  const component = readFileSync(new URL('../components/dashboard-workbench/dashboard-workbench.vue', import.meta.url), 'utf8')
  const code = component.slice(component.indexOf('const canViewWorkOrderOverview = computed('), component.indexOf('const showDesignWorkbench')).replace('const canViewWorkOrderOverview', 'globalThis.allowed')
  const context = { computed: f => f(), permissionKeys: { value: ['production:workOrder:list'] } }
  vm.runInNewContext(code, context)
  assert.equal(context.allowed, true)
  context.permissionKeys.value = []
  vm.runInNewContext(code, context)
  assert.equal(context.allowed, false)
  context.permissionKeys.value = ['*:*:*']
  vm.runInNewContext(code, context)
  assert.equal(context.allowed, true)
})
