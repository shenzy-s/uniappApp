import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const page = readFileSync(resolve(root, 'pages/entrust/quotation/index.vue'), 'utf8')
const api = readFileSync(resolve(root, 'api/supplier/quote.js'), 'utf8')
const home = readFileSync(resolve(root, 'pages/index/index.vue'), 'utf8')
const bell = readFileSync(resolve(root, 'components/agent-notification-bell/agent-notification-bell.vue'), 'utf8')
const notificationRouter = readFileSync(resolve(root, 'services/aiNotificationRouter.js'), 'utf8')
const actionRouter = readFileSync(resolve(root, 'services/aiActionRouter.js'), 'utf8')
const supplierConversation = readFileSync(resolve(root, 'pages/supplier/residentAiConversation/index.vue'), 'utf8')

test('供应商报价管理读取 ERP 权威报价任务并保留旧委外邀请兼容', () => {
  assert.match(api, /\/supplier\/quote-task\/list/)
  assert.match(api, /\/supplier\/quote-task\/\$\{encodeURIComponent\(taskId\)\}\/submit/)
  assert.match(api, /downloadTaskDetail\(taskId\)[\s\S]*?\/supplier\/quote-task\/\$\{encodeURIComponent\(id\)\}\/export\?_t=\$\{Date\.now\(\)\}/)
  assert.match(page, /Promise\.all\(\[\s*supplierQuoteApi\.listAllTasks/)
  assert.match(api, /Math\.min\(Math\.max\(Number\(query\.pageSize\) \|\| 10, 1\), 100\)/)
  assert.match(api, /async listAllTasks\(query = \{\}\)/)
  assert.match(page, /entrustQuotationApi\.listInvitations\(\)/)
  assert.doesNotMatch(page, /listSupplierBusinessTasks/)
  assert.match(page, /rows\.value = \[\.\.\.erpRows, \.\.\.legacyRows\]/)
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
  assert.match(page, /class="sheet quote-sheet"/)
  assert.match(page, /class="quote-form-scroll"/)
  assert.match(page, /\{\{ submitting \? '提交中\.\.\.' : '提交报价' \}\}/)
  assert.match(page, /请填写所有明细单价/)
  assert.doesNotMatch(page, /整单总价/)
  assert.doesNotMatch(page, /quoteMode/)
})

test('supplier quote 菜单路由进入报价管理页而不是加工商询价页', () => {
  assert.match(home, /\['supplier\/quote', '\/pages\/entrust\/quotation\/index'\]/)
  assert.doesNotMatch(home, /\['supplier\/quote', '\/pages\/processor\/inquiry\/index'\]/)
})

test('采购待报价通知显示中文并跳转对应供应商报价任务', () => {
  assert.match(bell, /purchase_quote_pending: '采购待报价'/)
  assert.match(notificationRouter, /purchase_quote_pending: \{ actionType: 'supplier\.quote\.open' \}/)
  assert.match(notificationRouter, /if \(type === 'purchase_quote_pending'\)/)
  assert.match(notificationRouter, /navigateAiRoute\('\/supplier\/quote', supplierQuoteQuery\(notification, payload\)\)/)
  assert.match(notificationRouter, /action: 'quote'/)
  assert.match(notificationRouter, /JSON\.parse\(value\)/)
  assert.match(actionRouter, /'\/supplier\/quote': '\/pages\/entrust\/quotation\/index'/)
  assert.match(actionRouter, /'supplier\.quote\.open': '\/pages\/entrust\/quotation\/index'/)
  assert.match(actionRouter, /supplierQuoteRoute \? 'quote'/)
  assert.match(actionRouter, /groupNo: firstText\(payload\.groupNo, payload\.group_no\)/)
  assert.match(supplierConversation, /role-resident="supplier" @open="handleNotificationOpen"/)
  assert.match(supplierConversation, /openAiNotification\(notification, \{ roleKey: 'supplier' \}\)/)
})
