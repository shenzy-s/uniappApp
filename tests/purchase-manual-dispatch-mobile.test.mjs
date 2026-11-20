import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('采购人员待办提供无人接单重采继续填写入口', () => {
  const page = read('pages/purchase/aiConversation/index.vue')

  assert.match(page, /PurchaseManualDispatchSheet/)
  assert.match(page, /class="manual-dispatch-banner"/)
  assert.match(page, /当前订单有 \{\{ manualDispatchDetailCount\(purchaseOrder\) \}\} 个零件无人接单/)
  assert.match(page, /function isManualDispatchSourceRow\(row = \{\}\)/)
  assert.match(page, /candidate_exhausted_source/)
  assert.match(page, /function manualDispatchOrderId\(row = \{\}\)/)
  assert.match(page, /function manualDispatchActionLabel\(row = \{\}\)/)
  assert.match(page, /draft: '继续填写'/)
  assert.match(page, /manualDispatchOpenRequest\.value \+= 1/)
  assert.match(page, /@updated="handleManualDispatchUpdated"/)
})

test('移动端重采工作表同步网页端完整处理流程', () => {
  const component = read('pages/purchase/components/purchase-manual-dispatch-sheet/purchase-manual-dispatch-sheet.vue')
  const api = read('api/purchase/manualDispatch.js')

  assert.match(api, /\/purchase\/manual-dispatch\/by-order\//)
  assert.match(api, /\/system-price\?\$\{query\}/)
  assert.match(api, /\/purchase\/manual-dispatch\/suppliers/)
  assert.match(api, /\/purchase\/manual-dispatch\/launch-config/)
  assert.match(api, /\/claim`/)
  assert.match(api, /\/draft`/)
  assert.match(api, /\/submit`/)

  assert.match(component, /无人接单重采源单/)
  assert.match(component, /重采零件信息/)
  assert.match(component, /最终供应商/)
  assert.match(component, /系统含税单价/)
  assert.match(component, /采购含税单价/)
  assert.match(component, /本次审批人员/)
  assert.match(component, /审批进度/)
  assert.match(component, /已生成执行订单/)
  assert.match(component, /领取处理/)
  assert.match(component, /保存草稿/)
  assert.match(component, /提交采购主管审批/)
  assert.match(component, /async function matchSystemPrice/)
  assert.match(component, /async function submitApproval/)
})
