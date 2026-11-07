import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

const fusionBoard = readFileSync(new URL('../agent/components/ProductionScheduleBoard.vue', import.meta.url), 'utf8')
const standaloneRoot = existsSync(new URL('../../组装线微信小程序', import.meta.url))
  ? '../../组装线微信小程序'
  : '../../../组装线微信小程序'
const standaloneBoard = readFileSync(new URL(`${standaloneRoot}/components/ProductionScheduleBoard.vue`, import.meta.url), 'utf8')
const fusionTable = readFileSync(new URL('../agent/components/ScheduleTable.vue', import.meta.url), 'utf8')
const standaloneTable = readFileSync(new URL(`${standaloneRoot}/components/ScheduleTable.vue`, import.meta.url), 'utf8')
const fusionApi = readFileSync(new URL('../agent/api/agentback.js', import.meta.url), 'utf8')
const standaloneApi = readFileSync(new URL(`${standaloneRoot}/api/agentback.js`, import.meta.url), 'utf8')

for (const [name, board] of [['fusion', fusionBoard], ['standalone', standaloneBoard]]) {
  test(`${name} schedule board has the same date filters, refresh, loading and release rules`, () => {
    assert.match(board, /<text>正在查询，请稍后。<\/text>/)
    assert.match(board, /const pendingCreatedStart = ref\(localDateOffset\(-3\)\)/)
    assert.match(board, /const pendingCreatedEnd = ref\(localDateOffset\(0\)\)/)
    assert.match(board, /const planCompletionStart = ref\(localDateOffset\(0\)\)/)
    assert.match(board, /const planCompletionEnd = ref\(localDateOffset\(0\)\)/)
    assert.match(board, /manualRefresh\(\)/)
    assert.match(board, /createdStart: pendingCreatedStart\.value/)
    assert.match(board, /createdEnd: pendingCreatedEnd\.value/)
    assert.match(board, /function initialReleaseQuantity\(plan\) \{ return inboundRemainingQuantity\(plan\) \}/)
    assert.doesNotMatch(board, /Number\(row\._orderQuantity\) > remainingQuantity\(row\)/)
    assert.doesNotMatch(board, /:max="remainingQuantity\(plan\)"/)
    assert.match(board, /function cancelOne\(plan\) \{ if \(Number\(plan && plan\.actual_quantity \|\| 0\) !== 0\)/)
    assert.match(board, /function stopOne\(plan\) \{ if \(planReceivedQuantity\(plan\) <= 0\)/)
    assert.match(board, /String\(right\.plan_number \|\| ''\)\.localeCompare\(String\(left\.plan_number \|\| ''\)/)
    assert.doesNotMatch(board, /生产计划汇总/)
    assert.match(board, /<scroll-view class="plan-summary-strip" scroll-x>/)
    assert.doesNotMatch(board, /async function loadAll\([^)]*\) \{\s*user\.value = readCurrentAgentUser\(\)/)
  })
}

for (const [name, table] of [['fusion', fusionTable], ['standalone', standaloneTable]]) {
  test(`${name} issued plan table omits pick quantity and shows issuer and issue time`, () => {
    const issuedLayouts = [...table.matchAll(/<template v-else-if="managerLayout && issuedPlanLayout">([\s\S]*?)<\/template>/g)].map((match) => match[1])
    assert.equal(issuedLayouts.length, 2)
    const [headerLayout, rowLayout] = issuedLayouts
    assert.doesNotMatch(headerLayout, /领料数量/)
    assert.doesNotMatch(rowLayout, /row\.pick_quantity/)
    assert.match(headerLayout, /下达人员/)
    assert.match(headerLayout, /下达时间/)
    assert.match(rowLayout, /formatDateOnly\(row\.planned_time\)/)
    assert.match(rowLayout, /requestCancel\(row\)/)
    assert.match(rowLayout, /requestStop\(row\)/)
  })
}

test('both mini-program APIs send inclusive created-date filters to the schedule endpoint', () => {
  for (const api of [fusionApi, standaloneApi]) {
    assert.match(api, /created_start=' \+ encodeURIComponent\(createdStart\)/)
    assert.match(api, /created_end=' \+ encodeURIComponent\(createdEnd\)/)
  }
})
