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
