import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('移动端仅零件和模具委外提供采购填价询价入口', () => {
  const page = read('pages/entrust/project/index.vue')

  assert.match(page, /v-if="isOperationOutsource"/)
  assert.match(page, /v-else-if="noPriceSuppliers\.length"/)
  assert.match(page, /单工序委外由系统按匹配顺序逐家发送/)
  assert.match(page, /\['part', 'mold'\]\.includes/)
  assert.match(page, /entrustInquiryApi\.projectBuyerQuote/)
  assert.match(page, /OutsourceBuyerQuoteSheet/)
})

test('移动端单工序询价函数双重拦截且发送后刷新候选状态', () => {
  const page = read('pages/entrust/project/index.vue')

  assert.match(page, /async function openBatchInquiry\(\)[\s\S]*?if \(isOperationOutsource\.value\)[\s\S]*?return/)
  assert.match(page, /async function submitBatchInquiry\(\)[\s\S]*?if \(isOperationOutsource\.value\)[\s\S]*?return/)
  assert.match(page, /if \(event\.action !== 'inquiry_sent'\) return/)
  assert.match(page, /await loadMatch\(detail\.value\.id\)/)
})

test('零件和模具委外表单与 Web 使用相同采购报价字段', () => {
  const sheet = read('components/entrust/OutsourceBuyerQuoteSheet.vue')

  assert.match(sheet, /ourQuoteAmount/)
  assert.match(sheet, /autoAcceptMinAmount/)
  assert.match(sheet, /autoAcceptMaxAmount/)
  assert.match(sheet, /selectedSupplierIds/)
  assert.match(sheet, /entrustInquiryApi\.sendInquiry/)
})

test('移动端项目状态优先采用 Web 端使用的流程状态字段', () => {
  const page = read('pages/entrust/project/index.vue')

  assert.match(page, /flowStatusLabel: row\.flow_status_label \?\? row\.flowStatusLabel/)
  assert.match(page, /flowPhase: row\.flow_phase \?\? row\.flowPhase/)
  assert.match(page, /if \(row\.flowStatusLabel\) return row\.flowStatusLabel/)
  assert.match(page, /statusText\(item\)/)
  assert.match(page, /statusText\(detail\)/)
})
