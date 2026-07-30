import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const utilitySource = readFileSync(new URL('../utils/reconcileDispute.js', import.meta.url), 'utf8')
const utility = await import(`data:text/javascript;base64,${Buffer.from(utilitySource).toString('base64')}`)
const supplierPage = readFileSync(new URL('../pages/supplier/residentAiConversation/index.vue', import.meta.url), 'utf8')
const purchasePage = readFileSync(new URL('../pages/purchase/managerAiConversation/index.vue', import.meta.url), 'utf8')
const financePage = readFileSync(new URL('../pages/finance/aiConversation/index.vue', import.meta.url), 'utf8')
const generalManagerPage = readFileSync(new URL('../pages/generalManager/aiConversation/index.vue', import.meta.url), 'utf8')

function lineDispute(status, finalAmount = 850) {
  return {
    id: 9,
    status,
    reason: '单价需要复核',
    detailItems: [{
      detailId: 1,
      originalAmountWithTax: '1000.00',
      requestedAdjustmentAmount: String(finalAmount),
      reason: '单价需要复核'
    }]
  }
}

function detailContext({ status = 'submitted', adjustmentAmount = 200, invoiceAmount = 9800, adjustments = [], finalAmount = 850 } = {}) {
  return {
    statement: {
      amountWithTax: 10000,
      adjustmentAmount,
      invoiceAmount
    },
    details: [{ id: 1, ledgerId: 11, amountWithTax: 1000 }],
    disputes: [lineDispute(status, finalAmount)],
    adjustmentBreakdown: adjustments
  }
}

test('pending supplier line dispute keeps the current amount and calculates the ERP-rounded proposal', () => {
  const comparison = utility.reconcileDisputeStatementComparison(detailContext())
  assert.equal(comparison.beforeAmount, 9800)
  assert.equal(comparison.proposedAmount, 9650)
  assert.equal(comparison.effectiveAmount, 9800)
  assert.equal(comparison.differenceAmount, -150)
  assert.equal(comparison.pending, true)
})

test('accepted supplier line dispute exposes before, after and the effective amount', () => {
  const comparison = utility.reconcileDisputeStatementComparison(detailContext({
    status: 'accepted',
    adjustmentAmount: 350,
    invoiceAmount: 9650,
    adjustments: [
      { kind: 'exception_deduction', amount: 200, ledgerId: 22 },
      {
        kind: 'supplier_dispute_adjustment',
        amount: 150,
        detailId: 1,
        ledgerId: 11,
        originalAmount: 1000,
        finalAmount: 850
      }
    ]
  }))
  assert.equal(comparison.beforeAmount, 9800)
  assert.equal(comparison.proposedAmount, 9650)
  assert.equal(comparison.effectiveAmount, 9650)
  assert.equal(comparison.accepted, true)
})

test('rejected supplier dispute leaves the effective amount unchanged while retaining the proposed amount', () => {
  const comparison = utility.reconcileDisputeStatementComparison(detailContext({ status: 'rejected' }))
  assert.equal(comparison.beforeAmount, 9800)
  assert.equal(comparison.proposedAmount, 9650)
  assert.equal(comparison.effectiveAmount, 9800)
  assert.equal(comparison.rejected, true)
  assert.match(comparison.decisionText, /金额保持不变/)
})

test('a later line dispute replaces the accepted amount for that line instead of accumulating twice', () => {
  const comparison = utility.reconcileDisputeStatementComparison(detailContext({
    adjustmentAmount: 300,
    invoiceAmount: 9700,
    adjustments: [
      { kind: 'exception_deduction', amount: 200, ledgerId: 22 },
      {
        kind: 'supplier_dispute_adjustment',
        amount: 100,
        detailId: 1,
        ledgerId: 11,
        originalAmount: 1000,
        finalAmount: 900
      }
    ]
  }))
  assert.equal(comparison.beforeAmount, 9700)
  assert.equal(comparison.proposedAmount, 9650)
  assert.equal(comparison.differenceAmount, -50)
})

test('an accepted replacement line shows the actual previous and current ERP totals', () => {
  const context = {
    statement: {
      amountWithTax: 10000,
      adjustmentAmount: 350,
      invoiceAmount: 9650
    },
    disputes: [
      lineDispute('accepted', 900),
      { ...lineDispute('accepted', 850), id: 10 }
    ],
    adjustmentBreakdown: [
      { kind: 'exception_deduction', amount: 200, ledgerId: 22 },
      {
        kind: 'supplier_dispute_adjustment',
        amount: 150,
        detailId: 1,
        ledgerId: 11,
        originalAmount: 1000,
        finalAmount: 850
      }
    ]
  }
  const comparison = utility.reconcileDisputeStatementComparison(context)
  assert.equal(comparison.beforeAmount, 9700)
  assert.equal(comparison.proposedAmount, 9650)
  assert.equal(comparison.effectiveAmount, 9650)
  assert.equal(comparison.differenceAmount, -50)
  const line = utility.reconcileDisputeLineComparison(context, {
    id: 1,
    ledgerId: 11,
    amountWithTax: 1000
  })
  assert.equal(line.originalAmount, 900)
  assert.equal(line.proposedAmount, 850)
  assert.equal(line.effectiveAmount, 850)
  assert.equal(line.differenceAmount, -50)
})

test('a pending replacement line compares against the currently accepted line amount', () => {
  const context = {
    statement: {
      amountWithTax: 10000,
      adjustmentAmount: 300,
      invoiceAmount: 9700
    },
    disputes: [
      lineDispute('accepted', 900),
      { ...lineDispute('submitted', 850), id: 10 }
    ],
    adjustmentBreakdown: [
      { kind: 'exception_deduction', amount: 200, ledgerId: 22 },
      {
        kind: 'supplier_dispute_adjustment',
        amount: 100,
        detailId: 1,
        ledgerId: 11,
        originalAmount: 1000,
        finalAmount: 900
      }
    ]
  }
  const line = utility.reconcileDisputeLineComparison(context, {
    id: 1,
    ledgerId: 11,
    amountWithTax: 1000
  })
  assert.equal(line.originalAmount, 900)
  assert.equal(line.proposedAmount, 850)
  assert.equal(line.effectiveAmount, 900)
  assert.equal(line.differenceAmount, -50)
})

test('an accepted whole-statement adjustment shows the prior accepted line total as its before amount', () => {
  const comparison = utility.reconcileDisputeStatementComparison({
    statement: {
      amountWithTax: 10000,
      adjustmentAmount: 400,
      invoiceAmount: 9600
    },
    disputes: [
      lineDispute('accepted', 900),
      {
        id: 10,
        disputeScope: 'statement',
        status: 'accepted',
        reason: '整单调整',
        requestedAdjustmentAmount: 400,
        detailItems: []
      }
    ],
    adjustmentBreakdown: [
      { kind: 'exception_deduction', amount: 200, ledgerId: 22 },
      {
        kind: 'supplier_dispute_adjustment',
        amount: 100,
        detailId: 1,
        ledgerId: 11,
        originalAmount: 1000,
        finalAmount: 900
      }
    ]
  })
  assert.equal(comparison.beforeAmount, 9700)
  assert.equal(comparison.proposedAmount, 9600)
  assert.equal(comparison.effectiveAmount, 9600)
  assert.equal(comparison.differenceAmount, -100)
})

test('an accepted line amount remains visible after a later whole-statement dispute', () => {
  const context = {
    statement: {
      amountWithTax: 10000,
      adjustmentAmount: 300,
      invoiceAmount: 9700
    },
    disputes: [{
      id: 12,
      disputeScope: 'statement',
      status: 'submitted',
      reason: '继续复核整单',
      requestedAdjustmentAmount: 320,
      detailItems: []
    }],
    adjustmentBreakdown: [{
      kind: 'supplier_dispute_adjustment',
      amount: 100,
      detailId: 1,
      ledgerId: 11,
      originalAmount: 1000,
      finalAmount: 900
    }]
  }
  const line = utility.reconcileDisputeLineComparison(context, {
    id: 1,
    ledgerId: 11,
    amountWithTax: 1000
  })
  assert.equal(line.status, 'accepted')
  assert.equal(line.originalAmount, 1000)
  assert.equal(line.proposedAmount, 900)
  assert.equal(line.effectiveAmount, 900)
})

test('whole-statement disputes use the requested total adjustment and ERP ten-yuan rounding', () => {
  const context = {
    statement: {
      amountWithTax: 10003,
      adjustmentAmount: 201,
      invoiceAmount: 9800
    },
    disputes: [{
      id: 10,
      status: 'submitted',
      reason: '整单价格复核',
      requestedAdjustmentAmount: 354,
      detailItems: []
    }],
    adjustmentBreakdown: [{ kind: 'exception_deduction', amount: 201 }]
  }
  const comparison = utility.reconcileDisputeStatementComparison(context)
  assert.equal(comparison.beforeAmount, 9800)
  assert.equal(comparison.proposedAmount, 9640)
  assert.equal(comparison.requestedAdjustmentAmount, 354)

  assert.deepEqual(
    utility.reconcileWholeDraftComparison(context.statement, '354'),
    {
      beforeAmount: 9800,
      afterAmount: 9640,
      differenceAmount: -160,
      requestedAdjustmentAmount: 354
    }
  )
})

test('reason-only disputes do not fabricate a zero-yuan amount change', () => {
  const comparison = utility.reconcileDisputeStatementComparison({
    statement: {
      amountWithTax: 10003,
      adjustmentAmount: 201,
      invoiceAmount: 9800
    },
    disputes: [{
      id: 11,
      disputeScope: 'statement',
      status: 'submitted',
      reason: '数量与附件需要复核',
      requestedAdjustmentAmount: null,
      detailItems: []
    }]
  })
  assert.equal(comparison.scopeLabel, '整单异议')
  assert.equal(comparison.hasAmount, false)
  assert.equal(comparison.beforeAmount, 9800)
  assert.equal(comparison.proposedAmount, 9800)
  assert.equal(comparison.effectiveAmount, 9800)
})

test('submission verification rejects an old dispute and accepts only the new persisted record', () => {
  const oldDisputes = [{ id: 8, status: 'accepted' }]
  assert.equal(utility.isSubmittedReconcileDisputePersisted(oldDisputes, 9, 8), false)
  assert.equal(utility.isSubmittedReconcileDisputePersisted(oldDisputes, 0, 8), false)
  assert.equal(utility.isSubmittedReconcileDisputePersisted([...oldDisputes, { id: 9, status: 'submitted' }], 9, 8), true)
  assert.equal(utility.isSubmittedReconcileDisputePersisted([...oldDisputes, { id: 9, status: 'submitted' }], 0, 8), true)
})

test('all supplier dispute stages render the same before-after evidence and red warning', () => {
  assert.match(supplierPage, /整单期望扣款\/调整总额[\s\S]*?异议后对账金额[\s\S]*?ERP 十元取整规则/)
  assert.match(supplierPage, /异议前对账金额[\s\S]*?当前生效金额[\s\S]*?处理结果/)
  assert.match(purchasePage, /reconcilePreviewDisputeComparison[\s\S]*?异议前[\s\S]*?当前生效/)
  assert.match(purchasePage, /reconcile-preview-row--disputed[\s\S]*?调整前[\s\S]*?异议后/)
  assert.match(financePage, /最终对账金额[\s\S]*?activeFinanceReconcileDisputeComparison[\s\S]*?异议前[\s\S]*?异议后/)
  assert.match(generalManagerPage, /最终对账金额[\s\S]*?activeGeneralManagerReconcileDisputeComparison[\s\S]*?异议前[\s\S]*?异议后/)
  for (const page of [supplierPage, purchasePage, financePage, generalManagerPage]) {
    assert.match(page, /本次异议只包含说明，未提出金额调整。/)
  }
  assert.match(financePage, /\.finance-reconcile-preview-row\.disputed[\s\S]{0,80}border:2rpx solid #ef4444/)
  assert.match(generalManagerPage, /\.gm-reconcile-preview-row\.disputed\{border:2rpx solid #ef4444/)
})
