import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const supplierUtilitySource = readFileSync(new URL('../utils/supplierException.js', import.meta.url), 'utf8')
const supplierUtilityUrl = `data:text/javascript;base64,${Buffer.from(supplierUtilitySource).toString('base64')}`
const managerUtilitySource = readFileSync(new URL('../utils/purchaseManagerException.js', import.meta.url), 'utf8')
  .replace("'./supplierException.js'", `'${supplierUtilityUrl}'`)
const utility = await import(`data:text/javascript;base64,${Buffer.from(managerUtilitySource).toString('base64')}`)

const actionableRow = {
  exceptionId: 9,
  exceptionNo: 'EXC-000009',
  orderId: 701,
  orderDetailId: 702,
  orderNo: 'PO20260815001',
  supplierId: 91,
  supplierName: '供应商名称',
  moldNo: 'M250238-P4',
  status: 'waiting_internal_approval',
  expectedVersion: 3,
  tenantId: 1,
  allowedActions: ['production_exception_internal_approval'],
  buyerConfirmedDecision: 'refund_return',
  buyerConfirmedAmount: '125.50',
  negotiation: { id: 15, status: 'waiting_internal_approval' }
}

test('主管异常适配器分组、去重并严格限制审批动作', () => {
  const active = utility.normalizePurchaseManagerExceptionCards([
    actionableRow,
    { ...actionableRow, exceptionNo: 'EXC-LATEST' },
    { exceptionId: 10, status: 'waiting_internal_approval', allowedActions: [] }
  ])
  assert.equal(active.length, 2)
  assert.equal(active[0].exceptionNo, 'EXC-LATEST')
  assert.equal(active[0].actionable, true)
  assert.equal(active[0].statusLabel, '审批中')
  assert.equal(active[0].handlingDecisionLabel, '退货')
  assert.equal(active[1].actionable, false)

  const archived = utility.normalizePurchaseManagerExceptionCards([
    { exceptionId: 11, archiveStatus: 'cancelled', status: 'processing' }
  ], 'archived')
  assert.equal(archived.length, 1)
  assert.equal(archived[0].statusLabel, '已归档')
  assert.equal(archived[0].actionable, false)
})

test('主管异常绑定候选去重并保留当前绑定兜底', () => {
  const launchOrders = [{
    supplierId: 92,
    supplierName: '新供应商',
    orderId: 801,
    orderNo: 'PO-801',
    moldNo: 'M-801',
    lines: [
      { orderDetailId: 802, materialNo: 'MAT-1' },
      { orderDetailId: 802, materialNo: 'MAT-1-duplicate' }
    ]
  }]
  const [card] = utility.normalizePurchaseManagerExceptionCards([actionableRow], 'active', launchOrders)
  assert.equal(card.bindingOptions.length, 2)
  assert.equal(card.bindingOptions[0].value, '91:701:702')
  assert.equal(card.bindingOptions[0].fallback, true)
  assert.equal(card.bindingOptions[1].value, '92:801:802')
})

test('主管异常审批表单校验金额、意见和绑定格式', () => {
  const [card] = utility.normalizePurchaseManagerExceptionCards([actionableRow])
  const form = utility.createPurchaseManagerExceptionApprovalForm(card)
  assert.equal(utility.validatePurchaseManagerExceptionApproval(card, form), '请填写审批意见')
  form.approvalReason = '同意扣款'
  form.approvedAmount = ''
  assert.equal(utility.validatePurchaseManagerExceptionApproval(card, form), '')
  form.approvedAmount = '-1'
  assert.match(utility.validatePurchaseManagerExceptionApproval(card, form), /金额/)
  form.approvedAmount = 'abc'
  assert.match(utility.validatePurchaseManagerExceptionApproval(card, form), /金额/)
  form.approvedAmount = '125.5'
  form.approvalBindingKey = '91:701'
  assert.match(utility.validatePurchaseManagerExceptionApproval(card, form), /绑定/)
})

test('批准和驳回 payload 对齐 Web 的版本、绑定和幂等契约', () => {
  const [card] = utility.normalizePurchaseManagerExceptionCards([actionableRow])
  const approveForm = {
    ...utility.createPurchaseManagerExceptionApprovalForm(card),
    approvedAmount: '',
    approvalReason: '同意本次扣款方案'
  }
  const approved = utility.buildPurchaseManagerExceptionApprovalPayload(card, approveForm)
  assert.equal(approved.approvalDecision, 'approve')
  assert.equal(approved.exceptionId, 9)
  assert.equal(approved.negotiationId, 15)
  assert.equal(approved.supplierId, 91)
  assert.equal(approved.orderId, 701)
  assert.equal(approved.orderDetailId, 702)
  assert.equal(approved.expectedVersion, 3)
  assert.equal(approved.approvalBindingKey, '91:701:702')
  assert.equal(approved.idempotencyKey, 'erp-exception:9:approval:3')
  assert.equal(Object.hasOwn(approved, 'approvedAmount'), false)

  const rejected = utility.buildPurchaseManagerExceptionApprovalPayload(card, {
    ...approveForm,
    approvalDecision: 'reject',
    approvalReason: '扣款依据不足'
  })
  assert.equal(rejected.approvalReason, '扣款依据不足')
  assert.equal(rejected.rejectReason, '扣款依据不足')
})

test('主管页面、组件与两份运行时 API 保持静态契约', () => {
  const page = readFileSync(new URL('../pages/purchase/managerAiConversation/index.vue', import.meta.url), 'utf8')
  const component = readFileSync(new URL('../components/purchase-manager-exception-workbench/purchase-manager-exception-workbench.vue', import.meta.url), 'utf8')
  const purchasePage = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')
  const apiFiles = [
    readFileSync(new URL('../api/purchase/aiWorkbench.js', import.meta.url), 'utf8'),
    readFileSync(new URL('../pages/purchase/api/purchase/aiWorkbench.js', import.meta.url), 'utf8')
  ]
  for (const api of apiFiles) {
    assert.match(api, /production-exception-todos/)
    assert.match(api, /production-exception-negotiation\/launch-options/)
    assert.match(api, /production-exception-negotiation\/approval-decision/)
    assert.match(api, /'Idempotency-Key'/)
  }
  for (const contract of [
    'purchase-manager-exception-workbench',
    'loadManagerExceptionTodos',
    'submitManagerExceptionApproval',
    'MANAGER_EXCEPTION_REFRESH_INTERVAL',
    'startManagerExceptionPolling',
    'stopManagerExceptionPolling'
  ]) assert.match(page, new RegExp(contract))
  assert.ok(page.indexOf('<purchase-manager-exception-workbench') < page.indexOf('审批工具'))
  assert.doesNotMatch(component, /production-exception-negotiation\/(buyer-confirm|archive|supplier-reply)/)
  assert.doesNotMatch(component, /确认并发起协商|确认并归档|提交处理方案/)
  assert.match(component, /尺寸\/重量证据/)
  assert.match(component, /以服务端判定为准/)
  assert.match(component, /sourceEvidenceRows/)
  assert.match(component, /function quantityDisplay\(value\)/)
  assert.match(component, /quantityDisplay\(card\.affectedQty\)/)
  assert.match(component, /quantityDisplay\(line\.orderQuantity\)/)
  assert.match(component, /quantityDisplay\(line\.quantity\)/)
  assert.match(purchasePage, /function quantityDisplay\(value\)/)
  assert.match(purchasePage, /quantityDisplay\(firstText\(item\.affectedQty, item\.affected_qty\)\)/)
  assert.match(purchasePage, /if \(field === 'affectedQty'\) return displayValue\(quantityDisplay\(value\)\)/)
  assert.doesNotMatch(component, /\b(?:window|document|localStorage)\b/)
})
