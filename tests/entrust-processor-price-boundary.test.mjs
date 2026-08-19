import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './helpers/entrust-source.mjs'

test('加工商不显示内部核算字段，单工序不提供原料收货', () => {
  const inquiry = read('pages/processor/inquiry/index.vue')
  const order = read('pages/processor/order/index.vue')
  assert.doesNotMatch(inquiry, /参考价|核算价|referenceTotalAmount|reference_total_amount|autoAccept|unit_price_ref|processing_fee|heat_treatment_fee/)
  assert.match(order, /function canReceiveMaterial/)
  assert.match(order, /outsourceType !== 'operation'/)
  assert.match(order, /我方备料完成，请安排取货/)
})
