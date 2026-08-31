import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const configPage = read('pages/master/reconcilePrice/index.vue')
const statementPage = read('pages/reconcile/statement/index.vue')
const designPage = read('pages/design/order/index.vue')

test('对账配置卡片保留后台有效期和时区字段', () => {
  assert.match(configPage, /effectivePeriodText\(item\)/)
  assert.match(configPage, /configTimezoneText\(item\)/)
  assert.match(configPage, /effectiveDate: 'effective_date'/)
  assert.match(configPage, /expireDate: 'expire_date'/)
  assert.match(configPage, /timezone: 'time_zone'/)
})

test('对账单详情展示生成时快照且不本地推断截止口径', () => {
  for (const label of ['生成时配置快照', '期间策略', '策略版本', '回溯月数', '配置生效月份', '业务时区', '入库截止']) {
    assert.ok(statementPage.includes(label), `缺少详情字段：${label}`)
  }
  assert.match(statementPage, /detailConfigSnapshotVisible/)
  assert.match(statementPage, /detailPeriodValue\(detailStatement, 'periodPolicyVersion'/)
  assert.match(statementPage, /function cutoffText\(source = \{\}\)/)
  assert.match(statementPage, /displayText\(value, '后台未返回'\)/)
})

test('设计订单无权关闭详情时清理活动行和旧详情', () => {
  assert.match(designPage, /function closeDetail\(\) \{[\s\S]*?activeRow\.value = null[\s\S]*?resetDetail\(\)/)
  assert.match(designPage, /function onDetailPopupChange\(event\) \{[\s\S]*?activeRow\.value = null\s*\n\s*resetDetail\(\)/)
  assert.match(designPage, /detailLoadError\.value = orderFailureMessage\(response, '加载设计订单详情失败'\)/)
  assert.match(designPage, /if \(isAccessDeniedResponse\(response\)\) closeDetail\(\)/)
})
