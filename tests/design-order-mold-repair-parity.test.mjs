import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const orderApi = readFileSync(resolve('api/design/order.js'), 'utf8')
const orderPage = readFileSync(resolve('pages/design/order/index.vue'), 'utf8')
const uploadApi = readFileSync(resolve('api/design/upload.js'), 'utf8')
const uploadPage = readFileSync(resolve('pages/design/upload/index.vue'), 'utf8')

test('设计订单接口补齐删除与重新提交', () => {
  assert.match(orderApi, /resubmit\(requestId\)[\s\S]*?\/resubmit`\)/)
  assert.match(orderApi, /remove\(requestId\)[\s\S]*?http\.delete\(`\/design\/order\/\$\{encodeURIComponent\(requestId\)\}`\)/)
})

test('订单列表提供删除入口且带二次确认', () => {
  assert.match(orderPage, /v-if="canRemoveOrder"[\s\S]*?confirmRemoveOrder\(item\)/)
  assert.match(orderPage, /title: '删除设计订单'/)
  assert.match(orderPage, /确认删除该设计订单？删除后会释放已占用的闲置料/)
})

test('重新提交仅在被驳回的订单上出现，与网页端一致', () => {
  assert.match(
    orderPage,
    /canShowResubmitButton = computed\(\(\) => \{[\s\S]*?approvalStatus\)\.toLowerCase\(\) === 'rejected'[\s\S]*?design:order:edit/,
  )
  assert.match(orderPage, /v-if="!detailLoading && !detailLoadError && canShowResubmitButton"[\s\S]*?confirmResubmit/)
})

test('删除当前详情对应的订单后会关闭详情弹窗', () => {
  assert.match(
    orderPage,
    /String\(detail\.requestId \|\| ''\) === String\(requestId\)\)\s*\{\s*closeDetail\(\)/,
  )
})

test('修图改图新图数量确认接口对齐后端路径', () => {
  assert.match(
    uploadApi,
    /\/design\/upload\/mold-repair\/\$\{encodeURIComponent\(exceptionId\)\}\/quantity\/confirm/,
  )
})

test('修图改图明细展示网页端的数量与判定字段', () => {
  for (const label of ['旧图数量', '新图数量', '已下单', '缺少', '业务来源', '接收方']) {
    assert.match(uploadPage, new RegExp(label), `缺少字段：${label}`)
  }
})

test('仅在待确认且可操作的异常行开放数量确认', () => {
  assert.match(
    uploadPage,
    /needsQuantityConfirm\(item = \{\}\) \{[\s\S]*?item\.actionable \?\? item\.is_actionable[\s\S]*?status === 'needs_confirmation'/,
  )
  assert.match(uploadPage, /v-if="needsQuantityConfirm\(item\)"/)
})

test('数量确认拒绝小于 1 的输入并在成功后就地更新该行', () => {
  assert.match(uploadPage, /newQty < 1[\s\S]*?请输入不小于 1 的新图数量/)
  assert.match(uploadPage, /applyRepairQuantityResult\(item, response\.data\)/)
})

test('处理方式判定顺序与网页端一致', () => {
  assert.match(
    uploadPage,
    /repairHandlingLabel[\s\S]*?'仅展示'[\s\S]*?'待驳回'[\s\S]*?'待确认数量'[\s\S]*?'可审批'[\s\S]*?'待选择类型'/,
  )
})

test('解析结果为异常行预置建议数量', () => {
  assert.match(uploadPage, /function normalizeRepairExceptions/)
  assert.match(uploadPage, /const payload = resolveMoldRepairPayload\(source\)[\s\S]*?const exceptions = normalizeRepairExceptions\(payload\.exceptions\)/)
  assert.match(uploadPage, /exceptions,/)
})
