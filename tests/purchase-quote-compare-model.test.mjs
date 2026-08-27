import assert from 'node:assert/strict'
import test from 'node:test'
import { read } from './helpers/entrust-source.mjs'

const source = read('pages/purchase/utils/purchaseQuoteCompare.js')
const model = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

function details(count = 2) {
  return Array.from({ length: count }, (_, index) => ({ requestDetailId: index + 1 }))
}

function lines(prices = [10, 20]) {
  return prices.map((price, index) => ({ requestDetailId: index + 1, quotedPrice: price }))
}

function dispatch({ id = 1, priceLines = lines(), reply = {}, status = 'quote_replied', supplierId = 101 } = {}) {
  return {
    id,
    supplierId,
    status,
    reply: {
      linePrices: priceLines,
      ...reply
    }
  }
}

test('待报价、零金额、时间戳和旧报价投影均不是正式报价', () => {
  const order = {
    payload: {
      quoteResults: [{ supplierId: 101, totalPrice: 99, linePrices: lines() }],
      dispatches: [
        dispatch({ status: 'quote_pending' }),
        dispatch({ id: 2, priceLines: [{ requestDetailId: 1, quotedPrice: 0 }], reply: { totalPrice: 0 } }),
        dispatch({ id: 3, priceLines: [], reply: { repliedAt: '2026-08-27 10:00' } })
      ]
    }
  }

  assert.deepEqual(model.formalQuoteDispatches(order.payload.dispatches), [])
  assert.equal(model.hasCompleteFormalQuoteCandidate(order.payload.dispatches, details()), false)
  assert.equal(model.buildQuoteCompareButtonState({ inCompareStage: true }).visible, false)
})

test('一家或多家 ERP 正式回复都可以形成完整比价候选', () => {
  const one = [dispatch()]
  const many = [dispatch(), dispatch({ id: 2, supplierId: 102, priceLines: lines([12, 18]) })]

  assert.equal(model.formalQuoteDispatches(one).length, 1)
  assert.equal(model.hasCompleteFormalQuoteCandidate(one, details()), true)
  assert.equal(model.hasCompleteFormalQuoteCandidate(many, details()), true)
  assert.deepEqual(model.buildQuoteCompareButtonState({
    hasCandidate: true,
    hasEvidence: true,
    inCompareStage: true
  }), {
    visible: true,
    enabled: true,
    label: '比价',
    title: '按最低总价供应商比价',
    requiresDetail: false
  })
})

test('正式回复不完整时显示但禁用比价', () => {
  const incomplete = [dispatch({ priceLines: [], reply: { totalPrice: 88 } })]
  const hasEvidence = model.formalQuoteDispatches(incomplete).length > 0
  const hasCandidate = model.hasCompleteFormalQuoteCandidate(incomplete, details())
  const state = model.buildQuoteCompareButtonState({ hasCandidate, hasEvidence, inCompareStage: true })

  assert.equal(hasEvidence, true)
  assert.equal(hasCandidate, false)
  assert.equal(state.visible, true)
  assert.equal(state.enabled, false)
  assert.equal(state.requiresDetail, false)
  assert.equal(model.formalQuoteReplyHasEvidence({ finalConfirmedPrice: 0, totalPrice: 88 }), true)
})

test('报价汇总允许先显示比价并在点击后读取完整详情', () => {
  assert.equal(model.quoteReplySummaryCount([{ quotedCount: 9 }, { quoteRepliedCount: 1 }]), 1)
  assert.equal(model.quoteReplySummaryCount([{ quote_replied_count: 2 }]), 2)
  assert.equal(model.quoteReplySummaryCount([{ quotedCount: 9 }, { replyCount: 8 }]), 0)

  const state = model.buildQuoteCompareButtonState({ inCompareStage: true, replySummaryCount: 1 })
  assert.equal(state.visible, true)
  assert.equal(state.enabled, true)
  assert.equal(state.requiresDetail, true)
})

test('离开询价阶段后隐藏比价，价格审批操作保持独立', () => {
  const outsideInquiry = model.buildQuoteCompareButtonState({
    hasCandidate: true,
    hasEvidence: true,
    inCompareStage: false
  })
  assert.equal(outsideInquiry.visible, false)

  const pendingApproval = model.buildQuoteCompareButtonState({
    approvalPending: true,
    hasCandidate: true,
    inCompareStage: true
  })
  assert.equal(pendingApproval.visible, false)

  const submitApproval = model.buildQuoteCompareButtonState({
    approvalRequired: true,
    groupId: 952
  })
  assert.equal(submitApproval.visible, true)
  assert.equal(submitApproval.enabled, true)
  assert.equal(submitApproval.label, '提交审批')
})

test('供应商状态只关联同一正式派发回复', () => {
  const dispatches = [dispatch({ id: 701, supplierId: 9001 })]
  assert.equal(model.formalQuoteDispatchForCandidate(dispatches, { supplierId: 9001 })?.id, 701)
  assert.equal(model.formalQuoteDispatchForCandidate(dispatches, { supplierId: 9002 }), null)
  assert.equal(model.formalQuoteDispatchForCandidate(dispatches, { id: 701, supplierId: 9002 }), null)
})
