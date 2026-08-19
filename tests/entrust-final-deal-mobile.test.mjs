import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './helpers/entrust-source.mjs'

test('区间内自动处理，超区间只能按成交价提交审批', () => {
  const page = read('pages/entrust/inquiry/index.vue')
  const sheet = read('components/entrust/OutsourceFinalPriceSheet.vue')
  assert.match(page, /quoteRangeResult\(supplier\) === 'in_range'/)
  assert.match(page, /quoteRangeResult\(supplier\) === 'over_range'/)
  assert.match(page, /quoteRangeResult\(supplier\) === 'range_unset'/)
  assert.match(sheet, /quote\.rangeResult === 'over_range'/)
  assert.match(sheet, /submitFinalDealPrice/)
  assert.match(sheet, /已按成交价提交下单审批/)
  for (const actionType of ['outsource.final_price.open', 'outsource.final_price.submit']) assert.match(read('pages/purchase/aiConversation/index.vue'), new RegExp(actionType.replaceAll('.', '\\.')))
})
