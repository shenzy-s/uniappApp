import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')
const pages = readFileSync(new URL('../pages.json', import.meta.url), 'utf8')

test('production AI conversation uses the production planning workbench title', () => {
  assert.match(page, /<text class="chat-title">生产计划工作台<\/text>/)
  assert.match(page, /const PAGE_NAV_TITLE = '生产计划工作台'/)
  assert.match(pages, /"path": "aiConversation\/index",[\s\S]*?"navigationBarTitleText": "生产计划工作台"/)
})
