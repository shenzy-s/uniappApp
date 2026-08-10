import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')

test('production AI page removes duplicated native-nav spacing on Android app', () => {
  assert.match(source, /\/\* #ifdef APP-PLUS \*\//)
  assert.match(source, /\/\* #ifdef APP-PLUS \*\/[\s\S]*?\.chat-head \{ top:0; \}/)
  assert.match(source, /\/\* #ifdef APP-PLUS \*\/[\s\S]*?\.mode-tabs \{ top:108rpx; \}/)
  assert.match(source, /\/\* #ifdef APP-PLUS \*\/[\s\S]*?\.content-scroll \{ top:220rpx; \}/)
})
