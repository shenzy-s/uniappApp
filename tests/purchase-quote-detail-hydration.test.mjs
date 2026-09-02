import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../pages/purchase/utils/purchaseQuoteDetailHydration.js', import.meta.url), 'utf8')
const model = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

test('详情报价优先覆盖列表中的空价格并保留待报价供应商', () => {
  const snapshot = {
    itemKey: 'group:1021',
    candidateSuppliers: [
      { supplierId: 1, supplierName: '供应商甲', status: 'quote_pending' },
      { supplierId: 2, supplierName: '供应商乙', status: 'quote_pending' }
    ]
  }
  const detail = {
    itemKey: 'group:1021',
    dispatches: [{
      id: 9001,
      supplierId: 1,
      status: 'quote_replied',
      reply: { totalPrice: 2182, linePrices: [{ requestDetailId: 11, quotedPrice: 198 }] }
    }]
  }

  const hydrated = model.mergePurchaseQuoteDetailSnapshot(snapshot, detail)
  assert.equal(hydrated.payload.quoteResults.length, 2)
  const quoted = hydrated.payload.quoteResults.find((item) => String(item.supplierId) === '1')
  assert.equal(quoted.totalPrice, '2182')
  assert.equal(quoted.linePrices[0].quotedPrice, 198)
  assert.equal(hydrated.payload.quoteResults.some((item) => String(item.supplierId) === '2'), true)
})

test('详情候选供应商、派单回复和旧报价按供应商稳定去重', () => {
  const rows = model.mergePurchaseQuoteCandidates([
    { supplierId: 7, supplierName: '供应商', status: 'quote_pending' },
    { id: 99, supplierId: 7, supplierName: '供应商', reply: { totalPrice: 1675 } }
  ])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].totalPrice, '1675')
})

test('详情合并支持 request、group、order 业务键快照', () => {
  for (const itemKey of ['request:11', 'group:22', 'order:33']) {
    const hydrated = model.mergePurchaseQuoteDetailSnapshot({ itemKey }, {
      itemKey,
      dispatches: [{ supplierId: 3, reply: { totalPrice: 10 } }]
    })
    assert.equal(hydrated.payload.order.itemKey, itemKey)
    assert.equal(hydrated.payload.quoteResults[0].totalPrice, '10')
  }
})
