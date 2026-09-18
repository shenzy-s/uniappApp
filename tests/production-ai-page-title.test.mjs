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

test('排产目录监测卡片优先展示核算清单业务标题', () => {
  assert.match(page, /function uiActionDisplayLabel\(action = \{\}\)/)
  assert.match(page, /firstText\(action\.title, action\.label, '选择新模和修模\/改模核算清单'\)/)
  assert.match(page, /uiActionDisplayLabel\(message\.uiActions\[0\]\)/)
  assert.match(page, /uiActionDisplaySubtitle\(message\.uiActions\[0\]\)/)
  assert.match(page, /is-directory-action/)
  assert.match(page, /agent-primary-icon/)
})
