import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

async function loadModule(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
}

const {
  normalPurchaseOrderStatusKey,
  resolveNormalPurchaseOrderAction
} = await loadModule('../pages/purchase/utils/normalPurchaseOrderStatus.js')

test('普通采购采购单状态分别路由到六种窗口类型', () => {
  const cases = [
    [{ manual: true }, 'manual'],
    [{ split: true }, 'split'],
    [{ quote: true }, 'quote'],
    [{ priceApproval: true }, 'priceApproval'],
    [{ acceptance: true }, 'acceptance'],
    [{ fulfillment: true }, 'fulfillment'],
    [{}, 'readonly']
  ]

  for (const [context, expected] of cases) {
    assert.equal(normalPurchaseOrderStatusKey({}, context), expected)
    assert.equal(resolveNormalPurchaseOrderAction({}, context).kind, expected)
  }
})

test('采购单状态冲突时遵循人工、拆单、报价、审批、接单、履约的优先级', () => {
  assert.equal(normalPurchaseOrderStatusKey({}, {
    manual: true,
    split: true,
    quote: true,
    priceApproval: true,
    acceptance: true,
    fulfillment: true
  }), 'manual')
  assert.equal(normalPurchaseOrderStatusKey({}, {
    split: true,
    quote: true,
    priceApproval: true,
    acceptance: true,
    fulfillment: true
  }), 'split')
  assert.equal(normalPurchaseOrderStatusKey({}, {
    quote: true,
    priceApproval: true,
    acceptance: true,
    fulfillment: true
  }), 'quote')
  assert.equal(normalPurchaseOrderStatusKey({}, {
    priceApproval: true,
    acceptance: true,
    fulfillment: true
  }), 'priceApproval')
  assert.equal(normalPurchaseOrderStatusKey({}, {
    acceptance: true,
    fulfillment: true
  }), 'acceptance')
})

test('状态路由只返回窗口描述，不修改采购单对象', () => {
  const row = { status: 'quote_pending', purchaseOrderNo: 'PO-1' }
  const snapshot = JSON.stringify(row)
  const action = resolveNormalPurchaseOrderAction(row, { quote: true })
  assert.equal(action.kind, 'quote')
  assert.equal(JSON.stringify(row), snapshot)
  assert.equal(typeof action.title, 'string')
  assert.equal(typeof action.description, 'string')
})
