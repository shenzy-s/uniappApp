import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const moduleFrom = source => import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
const helpers = await moduleFrom(read('../pages/scheduling/utils/operationPlanning.js'))
const apiSource = read('../pages/scheduling/api/scheduling/operationPlanning.js').replace(/^import .*$/gm, '')
const { unwrapPlanningResponse, operationPlanningApi } = await moduleFrom(`
const API_CODE_SUCCESS = 200;
const schedulingHttp = {
 get: async (url, data) => ({ success: true, url, payload: data, method: 'GET' }),
 post: async (url, data) => ({ code: 200, data: { success: true, url, payload: data, method: 'POST' } })
};
${apiSource}`)
const pending = { reference: 'OP1', gongdan_id: 'WO2', part_code: 'P1', db_status: 'approved', reserve_hours: 0, route_reserve_hours: 8 }

test('reserve adjustment keeps zero override and concurrency expectation', () => {
  assert.deepEqual(helpers.buildReservePayload(pending, '1.25', ' 备料 '), {
    order: 'WO2', part: 'P1', operation_reference: 'OP1', reserve_hours: 1.25, expected_reserve_hours: 0, reason: '备料',
  })
  assert.equal(helpers.buildReservePayload(pending, '0').reserve_hours, 0)
  for (const value of ['', ' ', -1, 169, NaN, Infinity, 'abc']) assert.throws(() => helpers.buildReservePayload(pending, value))
  assert.throws(() => helpers.buildReservePayload({ ...pending, gongdan_id: '' }, 1))
})

test('running, historical, outsourced and completed operations cannot be mutated', () => {
  for (const patch of [{ business_status: 'running' }, { db_status: 'closed' }, { actual_start: '2026-11-13' },
    { actual_end: '2026-11-13' }, { is_history: true }, { read_only: true }, { is_outsourced: 'true' },
    { requires_outsource: 1 }, { quantity_completed: 1 }]) {
    assert.equal(helpers.canAdjustOperation({ ...pending, ...patch }), false)
    assert.throws(() => helpers.buildReservePayload({ ...pending, ...patch }, 1))
    assert.throws(() => helpers.buildAlternatePayload({ ...pending, alternate_resource_id: 'MC2', ...patch }))
  }
  assert.equal(helpers.canAdjustOperation({ ...pending, is_outsourced: 'false' }), true)
})

test('alternate adoption preserves machine identity, APS and explicit oversize acknowledgement', () => {
  const row = { ...pending, resource_id: 'MC1', alternate_resource_id: 'MC2', alternate_travel_fit: 'false', alternate_resource_start: '2026-11-14T08:00:00' }
  assert.deepEqual(helpers.buildAlternatePayload(row), {
    apsRequested: true, allowOversizeTravel: true,
    moves: [{ taskReference: 'OP1', targetMachine: 'MC2', sourceMachine: 'MC1', newStart: row.alternate_resource_start }],
  })
  assert.equal(helpers.buildAlternatePayload({ ...row, alternate_travel_fit: 'true' }).allowOversizeTravel, false)
  assert.throws(() => helpers.buildAlternatePayload(pending))
})

test('outsource delay prioritizes arrival and clears only after completed inbound', () => {
  const row = { outsource_arrival_delay_hours: 25, outsource_ship_delay_hours: 48, outsource_inbound_complete: 'false' }
  assert.equal(helpers.outsourceDelayText(row), '委外到货延期 1天1时')
  assert.equal(helpers.outsourceDelayText({ ...row, outsource_arrival_delay_hours: 0 }), '委外发货延期 2天')
  assert.equal(helpers.outsourceDelayText({ ...row, outsource_inbound_complete: true }), '')
  assert.equal(helpers.outsourceDelayText({}), '')
})

test('countdown compensates server clock skew and handles missing next run', () => {
  const received = Date.parse('2026-11-13T10:00:00+08:00')
  const state = { server_now: '2026-11-13T10:05:00+08:00', next_run_at: '2026-11-13T10:35:00+08:00' }
  assert.equal(helpers.scanRemainingSeconds(state, received + 60000, received), 1740)
  assert.equal(helpers.scanRemainingSeconds(state, received + 3600000, received), 0)
  assert.equal(helpers.scanRemainingSeconds({}, received, received), null)
})

test('API distinguishes bare success messages, envelopes and business failures', () => {
  const bare = { success: true, message: '完成', ncMigration: { warnings: ['撤回失败'] } }
  assert.equal(unwrapPlanningResponse(bare), bare)
  assert.equal(unwrapPlanningResponse({ code: 200, data: bare }), bare)
  for (const response of [{ success: false, message: '冲突' }, { code: 409, msg: '冲突' },
    { code: 200, data: { success: false, message: '冲突' } }, null]) assert.throws(() => unwrapPlanningResponse(response))
})

test('mobile mutations use compatible POST endpoints and history is scoped to a reference', async () => {
  const payload = helpers.buildReservePayload(pending, 2)
  const result = await operationPlanningApi.saveReserve(payload)
  assert.equal(result.method, 'POST')
  assert.equal(result.url, '/scheduling/api/order-scheduling/operation-reserve/')
  assert.deepEqual(result.payload, payload)
  const history = await operationPlanningApi.history('OP1')
  assert.deepEqual(history.payload, { reference: 'OP1', limit: 50 })
  assert.equal((await operationPlanningApi.runScan()).method, 'POST')
  assert.equal((await operationPlanningApi.scanStatus()).method, 'GET')
})

function planningComponent(api, confirmResult = true) {
  const source = read('../pages/scheduling/components/OperationPlanning.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
  const events = []
  const props = { operation: { ...pending } }
  let reset
  const dependencies = {
    ...helpers, moment: helpers.formatPlanningTime, operationPlanningApi: api,
    ref: value => ({ value }), computed: getter => ({ get value() { return getter() } }),
    watch: (_getter, callback) => { reset = callback; callback() },
    defineProps: () => props, defineEmits: () => (name, value) => events.push([name, value]),
    uni: { showModal: options => { options.success?.({ confirm: confirmResult }); options.complete?.() } },
  }
  const instance = Function(...Object.keys(dependencies), `${source};return {saveReserve,loadHistory,hours,saving,errorMessage,history,historyLoading}`)(...Object.values(dependencies))
  return { ...instance, events, props, reset: () => reset() }
}

test('cancelled confirmation does not submit or leave the operation locked', async () => {
  let calls = 0
  const component = planningComponent({ saveReserve: async () => { calls++ } }, false)
  await component.saveReserve()
  assert.equal(calls, 0)
  assert.equal(component.saving.value, false)
  assert.deepEqual(component.events, [['busy', true], ['busy', false]])
})

test('duplicate taps submit once and failed requests remain visible without emitting success', async () => {
  let reject
  let calls = 0
  const component = planningComponent({ saveReserve: () => { calls++; return new Promise((_resolve, fail) => { reject = fail }) } })
  const first = component.saveReserve()
  await Promise.resolve()
  await component.saveReserve()
  assert.equal(calls, 1)
  reject(new Error('预留时间已被其他人修改，请刷新'))
  await first
  assert.match(component.errorMessage.value, /其他人修改/)
  assert.equal(component.saving.value, false)
  assert.equal(component.events.some(([name]) => name === 'changed'), false)
})

test('history from a previous operation cannot overwrite the selected operation', async () => {
  let resolve
  const component = planningComponent({ history: () => new Promise(done => { resolve = done }) })
  const request = component.loadHistory()
  component.props.operation = { ...pending, reference: 'OP2' }
  component.reset()
  resolve({ rows: [{ id: 'OP1-history' }] })
  await request
  assert.deepEqual(component.history.value, [])
  assert.equal(component.historyLoading.value, false)
})
