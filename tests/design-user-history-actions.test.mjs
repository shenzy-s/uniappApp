import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const page = read('pages/design/aiConversation/index.vue')
const api = read('pages/design/api/design/aiConversation.js')

test('design user history menu provides pin, archive and delete actions', () => {
  assert.match(page, /class="design-history-more"[^>]*@click\.stop="toggleHistorySessionActions\(item\)"/)
  assert.match(page, /@click\.stop="toggleHistorySessionPinned\(item\)"/)
  assert.match(page, /@click\.stop="archiveHistorySession\(item\)"/)
  assert.match(page, /@click\.stop="deleteHistorySession\(item\)"/)
  assert.match(page, /item\.pinnedAt \? '取消置顶' : '置顶'/)
  assert.match(page, /<uni-icons type="star" size="15" color="#334155"/)
  assert.match(page, /<uni-icons type="folder-add" size="15" color="#334155"/)
  assert.match(page, /\.design-history-menu \{ position:absolute; top:52rpx; right:0;/)
  assert.match(page, /'has-open-actions': historySessionActionId === item\.sessionId/)
  assert.match(page, /\.session-item\.has-open-actions \{ z-index:50; \}/)
})

test('design user history keeps pinned sessions first and hides archived sessions', () => {
  assert.match(page, /\.filter\(\(item\) => !item\.archived\)/)
  assert.match(page, /Boolean\(left\.pinnedAt\) !== Boolean\(right\.pinnedAt\)/)
  assert.match(page, /left\.pinnedAt \? -1 : 1/)
  assert.match(page, /localBySessionId\.get\(item\.sessionId\)\?\.pinnedAt/)
})

test('design user archive action uses the session archive endpoint', () => {
  assert.match(api, /async archiveSession\(sessionId, archived = true\)/)
  assert.match(api, /url: `\/api\/sessions\/\$\{encodeURIComponent\(sessionId\)\}\/archive`/)
  assert.match(api, /method: 'PATCH'/)
  assert.match(api, /data: \{ archived: Boolean\(archived\) \}/)
})
