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

test('supplier exception evidence preserves structured dimensions, weights and server verdicts', () => {
  const evidence = utility.normalizeSupplierExceptionSourceEvidence({
    source_evidence: {
      specification: 'Q235B 20mm',
      dimensions: { length: 1200, width: 800, height: 20 },
      weight: { expected_weight: 150.5, actualWeight: 149.2, weight_difference: -1.3 },
      tolerance: { weight_tolerance_minus_kg: 1, weightTolerancePlusKg: 0.8 },
      weight_mismatch: true
    }
  })
  assert.deepEqual(evidence, {
    specification: 'Q235B 20mm',
    length: 1200,
    width: 800,
    height: 20,
    expectedWeight: 150.5,
    actualWeight: 149.2,
    weightDifference: -1.3,
    toleranceMinusKg: 1,
    tolerancePlusKg: 0.8,
    weightMismatch: true,
    decisionLabel: '超出公差'
  })

  const [card] = utility.normalizeSupplierExceptionCards([{
    exceptionId: 18,
    orderDetailId: 31,
    status: 'pending_supplier',
    allowedActions: ['production_exception_supplier_reply'],
    description: '文本中的原重量 999 KG 不得作为证据',
    sourceEvidence: {
      weightToleranceMinusPercentSnapshot: 0,
      weight_tolerance_plus_percent_snapshot: 0.5,
      within_tolerance: true
    },
    orderLineOptions: [
      {
        orderDetailId: 31,
        materialNo: 'STEEL-31',
        specification: '45#',
        length: 100,
        width: 50,
        height: 8,
        expectedWeight: 10,
        actual_weight: 10.05,
        weightDifference: 0.05,
        quantity: 1,
        isExceptionMainDetail: true
      },
      { orderDetailId: 32, materialNo: 'STEEL-32', quantity: 1 }
    ]
  }])
  assert.equal(card.sourceEvidence.toleranceMinusPercent, 0)
  assert.equal(card.sourceEvidence.tolerancePlusPercent, 0.5)
  assert.equal(card.sourceEvidence.decisionLabel, '公差内')
  assert.equal(card.lineOptions[0].sourceEvidence.specification, '45#')
  assert.equal(card.lineOptions[0].sourceEvidence.actualWeight, 10.05)
  assert.equal(card.lineOptions[0].sourceEvidence.toleranceMinusPercent, 0)
  assert.equal(card.lineOptions[1].sourceEvidence, undefined)
  const [evidenceRow] = utility.supplierExceptionEvidenceRows(card)
  assert.equal(evidenceRow.dimension, '长 100 × 宽 50 × 高 8')
  assert.equal(evidenceRow.tolerance, '少重 0% · 多重 0.5%')
  assert.equal(evidenceRow.decision, '公差内')
  assert.equal(utility.supplierExceptionEvidenceValue(evidenceRow.weightDifference, ' KG', true), '+0.05 KG')

  const form = utility.createSupplierExceptionReplyForm(card)
  form.deliveryDate = '2026-08-20'
  form.remark = '按服务端证据确认补料'
  const payload = utility.buildSupplierExceptionReplyPayload(card, form)
  assert.equal(Object.hasOwn(payload, 'sourceEvidence'), false)
  assert.equal(Object.hasOwn(payload.lineItems[0], 'sourceEvidence'), false)
})

test('supplier exception evidence never parses dimensions or weights from description', () => {
  const [card] = utility.normalizeSupplierExceptionCards([{
    exceptionId: 19,
    status: 'pending_supplier',
    description: '规格 Q235B，长 1200，原重量 150 KG，入库重量 148 KG，超出公差',
    affectedQty: 1
  }])
  assert.equal(card.sourceEvidence, undefined)
  assert.equal(card.lineOptions[0].sourceEvidence, undefined)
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
  assert.match(component, /尺寸\/重量证据/)
  assert.match(component, /理论\/原重量/)
  assert.match(component, /实收\/入库重量/)
  assert.match(component, /sourceEvidenceRows/)
  assert.doesNotMatch(component, /replaceAll\(/)
  assert.doesNotMatch(component, /\b(?:window|document|localStorage)\b/)
  assert.match(api, /async submitSupplierExceptionReply\(payload = \{\}\)/)
  assert.match(api, /production-exception-negotiation\/supplier-reply/)
})
