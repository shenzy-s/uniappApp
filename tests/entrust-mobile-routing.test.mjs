import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const source = (path) => readFileSync(resolve(root, path), 'utf8')
const entrustWorkbench = source('pages/entrust/workbench/index.vue')
const processorWorkbench = source('pages/processor/workbench/index.vue')
const chatPage = source('pages/entrust/chat/index.vue')
const inquiryPage = source('pages/entrust/inquiry/index.vue')
const exceptionPage = source('pages/entrust/exception/index.vue')

test('entrust workbench opens implemented mobile pages instead of placeholder toasts', () => {
  assert.doesNotMatch(entrustWorkbench, /移动端委外(?:报价列表|询价列表|会话)待接入/)
  assert.match(entrustWorkbench, /go\(`\/pages\/entrust\/inquiry\/index\$\{query\}`\)/)
  assert.match(entrustWorkbench, /go\(`\/pages\/entrust\/chat\/index\$\{query\}`\)/)
  assert.match(entrustWorkbench, /`\/pages\/entrust\/exception\/index\$\{query\}`/)
})

test('processor workbench opens mobile chat and exception pages', () => {
  assert.doesNotMatch(processorWorkbench, /移动端(?:会话中心|委外异常中心)待接入/)
  assert.match(processorWorkbench, /go\(`\/pages\/entrust\/chat\/index\$\{query\}`\)/)
  assert.match(processorWorkbench, /go\(`\/pages\/entrust\/exception\/index\$\{query\}`\)/)
})

test('chat page targets a requested session and creates the requested supplier conversation', () => {
  assert.match(chatPage, /options\.sessionId \|\| options\.session_id/)
  assert.match(chatPage, /options\.supplierId \|\| options\.supplier_id/)
  assert.match(chatPage, /entrustChatApi\.createSession\(requestedSupplierId\)/)
  assert.match(chatPage, /if \(targetSession\) await openSession\(targetSession\)/)
  assert.match(inquiryPage, /\/pages\/entrust\/chat\/index\?supplierId=/)
})

test('inquiry and exception deep links apply their requested filters and record', () => {
  assert.match(inquiryPage, /options\.orderState \|\| options\.order_state/)
  assert.match(inquiryPage, /options\.outsourceType \|\| options\.outsource_type/)
  assert.match(exceptionPage, /options\.exceptionId \|\| options\.exception_id/)
  assert.match(exceptionPage, /list\.find\(\(item\) => String\(item\.id\) === String\(pendingExceptionId\.value\)\)/)
})

test('processor workbench skips the duplicate initial onShow refresh', () => {
  assert.match(processorWorkbench, /const firstShowHandled = ref\(false\)/)
  assert.match(processorWorkbench, /if \(!firstShowHandled\.value\) \{\s+firstShowHandled\.value = true\s+return/)
})

test('entrust inquiry exports real mobile files instead of desktop-only placeholder messages', () => {
  const csvExport = source('utils/csvExport.js')
  assert.doesNotMatch(inquiryPage, /移动端暂不支持导出 Excel/)
  assert.match(inquiryPage, /await exportCsvFile\(/)
  assert.match(csvExport, /getFileSystemManager/)
  assert.match(csvExport, /shareFileMessage/)
  assert.match(csvExport, /text\/csv;charset=utf-8/)
})
