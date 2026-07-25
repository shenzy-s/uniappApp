import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const page = readFileSync(resolve(root, 'pages/entrust/quotation/index.vue'), 'utf8')
const api = readFileSync(resolve(root, 'api/supplier/quote.js'), 'utf8')
const home = readFileSync(resolve(root, 'pages/index/index.vue'), 'utf8')

test('供应商报价管理读取 ERP 权威报价任务并保留旧委外邀请兼容', () => {
  assert.match(api, /\/supplier\/quote-task\/list/)
  assert.match(api, /\/supplier\/quote-task\/\$\{encodeURIComponent\(taskId\)\}\/submit/)
  assert.match(page, /Promise\.all\(\[\s*supplierQuoteApi\.listTasks/)
  assert.match(page, /entrustQuotationApi\.listInvitations\(\)/)
  assert.match(page, /normalizeErpQuoteTask/)
  assert.match(page, /sourceNo/)
})

test('ERP 报价任务支持路由自动打开报价弹窗并提交结构化明细', () => {
  assert.match(page, /options\.taskId \|\| options\.task_id \|\| options\.dispatchId/)
  assert.match(page, /options\.groupNo \|\| options\.group_no/)
  assert.match(page, /if \(target && canQuote\(target\)\) openQuote\(target\)/)
  assert.match(page, /supplierQuoteApi\.submitTask\(currentItem\.value\.quote_task_id/)
  assert.match(page, /linePrices/)
  assert.match(page, /taxIncluded: true/)
  assert.match(page, /taxRate: 13/)
})

test('supplier quote 菜单路由进入报价管理页而不是加工商询价页', () => {
  assert.match(home, /\['supplier\/quote', '\/pages\/entrust\/quotation\/index'\]/)
  assert.doesNotMatch(home, /\['supplier\/quote', '\/pages\/processor\/inquiry\/index'\]/)
})
