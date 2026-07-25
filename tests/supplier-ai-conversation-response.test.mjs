import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const page = readFileSync(
  resolve(root, 'pages/supplier/residentAiConversation/index.vue'),
  'utf8'
)

test('供应商 AI 对话发送成功后刷新服务端消息，并兼容顶层 assistant_message 响应', () => {
  assert.match(page, /refreshCurrentSessionMessages\(targetSessionId, assistantCountBefore\)/)
  assert.match(
    page,
    /const payload = getObject\(res\.data\?\.data \|\| res\.data \|\| res\)/
  )
  assert.match(
    page,
    /firstText\(payload\.assistant_message, payload\.assistantMessage, payload\.reply, payload\.answer, payload\.message\)/
  )
  assert.match(
    page,
    /if \(messageHasDisplayContent\(assistantMessage\)\) messages\.value = \[\.\.\.messages\.value, assistantMessage\]/
  )
})

test('供应商 AI 回复刷新必须确认新增 assistant 消息，避免只有用户消息时误判成功', () => {
  assert.match(
    page,
    /nextMessages\.filter\(\(message\) => !isUserMessage\(message\)\)\.length > minAssistantCount/
  )
})

test('供应商待办卡片显示模具号、订单号、物料数和状态', () => {
  assert.match(page, /<text class="task-field-label">模具号<\/text>/)
  assert.match(page, /<text class="task-field-label">订单号<\/text>/)
  assert.match(page, /<text class="task-field-label">物料数<\/text>/)
  assert.match(page, /<text class="task-field-label">状态<\/text>/)
  assert.match(page, /\{\{ taskMoldNumber\(task\) \}\}/)
  assert.match(page, /\{\{ taskOrderNumber\(task\) \}\}/)
  assert.match(page, /\{\{ taskMaterialCount\(task\) \}\}/)
  assert.match(page, /\{\{ taskCompactStatus\(task\) \}\}/)
  assert.doesNotMatch(page, /class="task-title"/)
})

test('供应商对话待办只保留待报价和待接单，已接单由订单中心承接', () => {
  const queueLoader = page.slice(
    page.indexOf('async function loadRoleQueue'),
    page.indexOf('async function loadSupplierOrders')
  )

  assert.match(queueLoader, /\.filter\(isSupplierTodoOrder\)/)
  assert.match(page, /'quote_pending',[\s\S]*?'pending_acceptance'/)
  assert.match(page, /if \(isSupplierTodoOrder\(row\)\) return false/)
})

test('供应商待报价卡片打开报价管理弹窗而不是订单对话', () => {
  assert.match(page, /function openSupplierQuoteTask\(task\)/)
  assert.match(page, /ref="quotePopup"/)
  assert.match(page, /supplierQuoteApi\.listTasks\(/)
  assert.match(page, /quotePopup\.value\?\.open\?\.\(\)/)
  assert.match(page, /supplierQuoteApi\.submitTask\(activeQuoteTask\.value\.id/)
  assert.doesNotMatch(page, /uni\.navigateTo\(\{ url: `\/pages\/entrust\/quotation\/index/)
  assert.match(
    page,
    /if \(taskRequiresPrice\(task\)\) \{\s*return openSupplierQuoteTask\(task\)\s*\}/
  )
})

test('供应商报价只按物料明细填单价，总价自动计算且输入框不接受科学计数法', () => {
  const quoteSubmit = page.slice(
    page.indexOf('async function submitSupplierQuote'),
    page.indexOf('function openAiRejectDialog')
  )

  assert.match(page, /按明细报价：请为每项物料填写含税单价/)
  assert.match(page, /type="text"\s+inputmode="decimal"/)
  assert.match(page, /@input="onQuoteUnitPriceInput\(\$event, index\)"/)
  assert.match(page, /function sanitizeQuotePriceInput\(value\)/)
  assert.match(page, /rawText\.search\(\/\[eE\+\-\]\//)
  assert.match(page, /const quoteTotalAmount = computed\(\(\) => Number\(/)
  assert.match(page, /const linePrices = quoteLineRows\.value\.map/)
  assert.doesNotMatch(page, /整单含税总价/)
  assert.doesNotMatch(page, /quoteMode/)
  assert.doesNotMatch(page, /quoteTotalText/)
  assert.doesNotMatch(page, /v-model="line\.unitPriceText"/)
  assert.doesNotMatch(quoteSubmit, /totalPrice:/)
})

test('供应商 Agent 待报价状态以 ERP 报价任务为准，提交后不会被旧队列重新带回', () => {
  assert.match(page, /supplierQuoteApi\.listTasks\(\{ pageNum: 1, pageSize: 200, status: 'quote_pending' \}\)/)
  assert.match(page, /function matchesPendingErpQuoteTask\(task, quoteRows = \[\]\)/)
  assert.match(page, /\.filter\(\(task\) => pendingQuoteRows === null \|\| matchesPendingErpQuoteTask\(task, pendingQuoteRows\)\)/)
  assert.match(page, /roleQueueItems\.value = roleQueueItems\.value\.filter/)
})
