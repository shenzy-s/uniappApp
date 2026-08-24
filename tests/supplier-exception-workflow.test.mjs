import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/supplier/residentAiConversation/index.vue', import.meta.url), 'utf8')
const component = readFileSync(new URL('../components/supplier-exception-workbench/supplier-exception-workbench.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../api/supplier/residentAiConversation.js', import.meta.url), 'utf8')
const utilitySource = readFileSync(new URL('../utils/supplierException.js', import.meta.url), 'utf8')
const utility = await import(`data:text/javascript;base64,${Buffer.from(utilitySource).toString('base64')}`)

test('supplier exception utility mirrors the ERP supplier reply contract', () => {
  const rows = [{
    exceptionId: 12,
    exceptionNo: 'EXC-20260815-000012',
    orderNo: 'PO20260814061',
    supplierName: '青岛韩跃金属制品有限公司',
    affectedQty: 5,
    status: 'pending_supplier',
    allowedActions: ['production_exception_supplier_reply'],
    collaborationMode: 'supplier_choice',
    orderLineOptions: [{ orderDetailId: 3, materialNo: 'U2-13', partName: '上垫脚', quantity: 5, unit: '件', isExceptionMainDetail: true }],
    negotiation: { id: 88, status: 'pending_supplier', question: '请确认处理方案' }
  }]
  const [card] = utility.normalizeSupplierExceptionCards(rows)
  assert.equal(card.actionable, true)
  assert.equal(card.statusLabel, '待处理')
  assert.equal(card.lineOptions[0].lineKey, 'detail:3')

  const form = utility.createSupplierExceptionReplyForm(card)
  assert.equal(utility.validateSupplierExceptionReply(card, form), '请选择预计交期')
  form.deliveryDate = '2026-08-17'
  form.remark = '换货/补料处理'
  const payload = utility.buildSupplierExceptionReplyPayload(card, form)
  assert.equal(payload.exceptionId, 12)
  assert.equal(payload.negotiationId, 88)
  assert.equal(payload.decision, 'replacement')
  assert.equal(payload.supplierProposedDeliveryAt, '2026-08-17')
  assert.match(payload.idempotencyKey, /erp-exception:12:supplier-reply:1:0/)
  assert.equal(payload.lineItems[0].quantity, 5)
})

test('supplier exception utility preserves archived rows and monetary validation', () => {
  const [card] = utility.normalizeSupplierExceptionCards([{
    exceptionId: 15,
    archiveStatus: 'archived',
    status: 'archived',
    buyerConfirmedDecision: 'refund_return',
    lineItems: [{ orderDetailId: 1, materialNo: 'M1', quantity: 2, unit: '件', unitPrice: 10 }]
  }], 'archived')
  assert.equal(card.statusLabel, '已归档')
  assert.equal(card.actionable, false)

  const [active] = utility.normalizeSupplierExceptionCards([{
    exceptionId: 16,
    status: 'pending_supplier',
    collaborationMode: 'supplier_choice',
    lineItems: [{ orderDetailId: 1, materialNo: 'M1', quantity: 2, unit: '件' }]
  }])
  const form = utility.createSupplierExceptionReplyForm(active)
  form.decision = 'refund_return'
  form.deliveryDate = '2026-08-17'
  form.remark = '退款'
  assert.equal(utility.validateSupplierExceptionReply(active, form), '请至少保留一行物料/零件，并填写大于 0 的整数数量和不小于 0 的单价')
  form.lineItems[0].unitPrice = '10'
  const payload = utility.buildSupplierExceptionReplyPayload(active, form)
  assert.equal(payload.supplierProposedAmount, 20)
  assert.equal(payload.currency, 'CNY')
})

test('supplier page uses one structured exception workbench and the supplier reply endpoint', () => {
  assert.match(page, /<supplier-exception-workbench/)
  assert.doesNotMatch(page, /v-model:expanded/)
  assert.match(page, /@expanded="keepSupplierExceptionVisible"/)
  assert.match(page, /scrollIntoView\.value = 'supplier-exception-workbench-anchor'/)
  assert.match(page, /@submit="submitSupplierExceptionReply"/)
  assert.doesNotMatch(page, /supplier-abnormal-strip/)
  assert.match(component, /已归档/)
  assert.match(component, /提交处理方案/)
  assert.match(component, /supplierExceptionDecisionOptions/)
  assert.match(component, /const expanded = ref\(false\)/)
  assert.match(page, /id="supplier-exception-workbench-anchor"/)
  assert.match(component, /v-if="expanded" class="exception-panel-body"/)
  assert.doesNotMatch(component, /replaceAll\(/)
  assert.match(api, /async submitSupplierExceptionReply\(payload = \{\}\)/)
  assert.match(api, /production-exception-negotiation\/supplier-reply/)
})
