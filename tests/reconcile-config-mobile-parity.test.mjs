import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/master/reconcilePrice/index.vue', import.meta.url), 'utf8')
const rootApi = readFileSync(new URL('../api/master/reconcilePrice.js', import.meta.url), 'utf8')
const packageApi = readFileSync(new URL('../pages/master/api/master/reconcilePrice.js', import.meta.url), 'utf8')

test('root and master-package reconcile price wrappers expose the same backend contract', () => {
  assert.equal(packageApi, rootApi)
  for (const endpoint of [
    '/purchase/price-approval/list',
    '/master/reconcile-config/list',
    '/master/reconcile-config/options',
    '/master/reconcile-config/${id}',
    '/master/reconcile-config/${id}/toggle/${status}',
    '/master/outsource-price/list',
    '/master/supplier/list',
  ]) {
    assert.ok(rootApi.includes(endpoint), `missing endpoint: ${endpoint}`)
  }
  assert.match(rootApi, /addConfig\(data\)[\s\S]*?http\.post\('\/master\/reconcile-config', data\)/)
  assert.match(rootApi, /updateConfig\(data\)[\s\S]*?http\.put\('\/master\/reconcile-config', data\)/)
  assert.match(rootApi, /async function executeRequest[\s\S]*?catch \(error\)[\s\S]*?code: 500/)
})

test('config mode keeps list access separate from add and edit permissions', () => {
  assert.match(page, /permission: 'master:supplierReconciliationConfig:list'/)
  assert.match(page, /hasAnyPermission\(\['master:supplierReconciliationConfig:add'\]\)/)
  assert.match(page, /hasAnyPermission\(\['master:supplierReconciliationConfig:edit'\]\)/)
  assert.match(page, /v-if="isConfigMode && canAdd"/)
  assert.match(page, /v-if="canEdit && formalConfig\(item\)"/)
  assert.match(page, /formalConfig\(row\)[\s\S]*?FORMAL_BIZ_TYPES/)
})

test('mobile config cards and form expose partner schedule and rounding policy', () => {
  for (const label of [
    '供应商/加工方',
    '自动生成对账单',
    '每月执行日',
    '执行时间',
    '时区',
    '对账范围',
    '触发方式',
    '允许抹零',
    '10 元整数倍',
  ]) {
    assert.ok(page.includes(label), `missing config field: ${label}`)
  }
  assert.match(page, /<picker mode="selector"/)
  assert.match(page, /<picker mode="time"/)
  assert.match(page, /<switch :checked="enabledFlag\(form\.autoGenerateEnabled\)"/)
  assert.match(page, /<switch :checked="enabledFlag\(form\.roundingEnabled\)"/)
})

test('mobile validation mirrors monthly and assembly-event backend rules', () => {
  assert.match(page, /FORMAL_BIZ_TYPES = \['material', 'hardware', 'part_outsource', 'process_outsource'\]/)
  assert.match(page, /partner_month[\s\S]*?monthly_manual/)
  assert.match(page, /mold_batch[\s\S]*?assembly_in_progress[\s\S]*?assembly_completed/)
  assert.match(page, /enabledFlag\(form\.autoGenerateEnabled\) && !Number\(form\.partnerId\)/)
  assert.match(page, /Number\.isInteger\(day\)[\s\S]*?day < 1[\s\S]*?day > 31/)
  assert.match(page, /Asia\/Shanghai/)
  assert.match(page, /payload\.executeDay = dateScheduleEnabled\.value[\s\S]*?payload\.executeTime = dateScheduleEnabled\.value[\s\S]*?payload\.timezone = dateScheduleEnabled\.value/)
})

test('save and toggle failures remain visible and use uni-app cross-platform APIs', () => {
  assert.match(page, /response\.code !== API_CODE_SUCCESS[\s\S]*?formError\.value = response\.message[\s\S]*?return/)
  assert.match(page, /api\.toggleConfig\(row\.id, nextStatus\)[\s\S]*?response\.code !== API_CODE_SUCCESS[\s\S]*?showErrorToast/)
  assert.match(page, /uni\.showModal\(/)
  assert.doesNotMatch(page, /\b(?:document|localStorage|sessionStorage)\b/)
  assert.doesNotMatch(page, /from ['"](?:element-plus|vue-router)['"]/)
})

test('approval and outsource modes retain their original list endpoints and fields', () => {
  assert.match(page, /approval:[\s\S]*?purchase:priceApproval:list[\s\S]*?价格类型[\s\S]*?调整后/)
  assert.match(page, /outsource:[\s\S]*?master:outsourcePrice:list[\s\S]*?模具[\s\S]*?单价/)
  assert.match(page, /type\.value === 'approval' \? 'approvals' : type\.value === 'config' \? 'configs' : 'outsource'/)
})
