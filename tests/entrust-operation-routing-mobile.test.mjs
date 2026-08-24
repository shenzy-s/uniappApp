import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './helpers/entrust-source.mjs'

test('单工序委外不进入询价，零件和模具进入采购填价组件', () => {
  const page = read('pages/entrust/project/index.vue')
  assert.match(page, /v-if="isOperationOutsource"/)
  assert.match(page, /单工序委外由系统按匹配顺序逐家发送/)
  assert.match(page, /if \(isOperationOutsource\.value\)[\s\S]*?return/)
  assert.match(page, /projectBuyerQuote/)
  assert.match(page, /OutsourceBuyerQuoteSheet/)
})
