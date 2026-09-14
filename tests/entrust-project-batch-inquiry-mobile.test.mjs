import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('移动端仅零件和模具委外提供采购填价询价入口', () => {
  const page = read('pages/entrust/project/index.vue')

  assert.match(page, /v-if="isOperationOutsource"/)
  assert.match(page, /v-if="!isOperationOutsource && noPriceSuppliers\.length"/)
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
  assert.doesNotMatch(sheet, /form\.autoAcceptMinAmount/)
  assert.doesNotMatch(sheet, /直接接单区间下限/)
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
  assert.match(page, /label\.startsWith\('已发送待接单'\)/)
  assert.match(page, /全部拒单，待人工处理/)
})

test('移动端工序委外展示当前派单加工商并使用派单状态', () => {
  const page = read('pages/entrust/project/index.vue')

  assert.match(page, /当前已发送给「\{\{ dispatchSupplierName \}\}」待接单/)
  assert.match(page, /dispatch_supplier_name \?\? matchResult\.value\?\.dispatchSupplierName/)
  assert.match(page, /dispatch_progress_label \?\? matchResult\.value\?\.dispatchProgressLabel/)
  assert.match(page, /isCurrentDispatch: Boolean\(row\.is_current_dispatch \?\? row\.isCurrentDispatch\)/)
  assert.match(page, /dispatchStatus: row\.dispatch_status \?\? row\.dispatchStatus/)
  assert.match(page, /dispatchStatusLabel: row\.dispatch_status_label \?\? row\.dispatchStatusLabel/)
  assert.match(page, /supplierStatusText\(item\)/)
  assert.match(page, /isOperationOutsource\.value \? dispatchStatusText\(item\) : inquiryStatusText/)
  for (const label of ['当前待接单', '已拒单', '超时未响应', '已接单', '已过号', '未发送']) {
    assert.match(page, new RegExp(label))
  }
})
