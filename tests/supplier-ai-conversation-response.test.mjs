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
    /firstText\(res\.data\?\.assistant_message, res\.data\?\.assistantMessage, res\.data\?\.message\)/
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
